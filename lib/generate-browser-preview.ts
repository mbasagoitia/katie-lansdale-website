import type {RecordingMediaType} from "@/lib/supabase/storage"

const MAX_BYTES = 250 * 1024 * 1024
const LOAD_TIMEOUT_MS = 60000
const CONVERSION_TIMEOUT_MS = 4 * 60 * 1000

async function withTimeout<T>(operation: Promise<T>, milliseconds: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(message)), milliseconds) })])
  } finally { if (timer) clearTimeout(timer) }
}

/** Generate an actual clip, never expose the original recording as its preview. */
export async function generateBrowserPreview(file: File, type: RecordingMediaType, status: (message: string) => void): Promise<File> {
  if (file.size > MAX_BYTES) throw new Error("This file is too large for browser preview generation (250 MB maximum). Upload a custom preview instead.")
  status("Loading the preview generator…")
  const engineUrl = new URL("/preview-engine/index.js", window.location.origin).href
  const {FFmpeg}: typeof import("@ffmpeg/ffmpeg") = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ engineUrl)
  const ffmpeg = new FFmpeg()
  try {
    await withTimeout(ffmpeg.load({classWorkerURL: new URL("/preview-engine/worker.js", window.location.origin).href, coreURL: new URL("/preview-engine/ffmpeg-core.js", window.location.origin).href, wasmURL: new URL("/preview-engine/ffmpeg-core.wasm", window.location.origin).href}), LOAD_TIMEOUT_MS, "The preview generator took too long to load. Check your connection and try again.")
    status("Preparing the recording…")
    const suffix = file.name.match(/\.([a-z0-9]{1,10})$/i)?.[1] || (type === "audio" ? "mp3" : "mp4")
    const input = `input.${suffix}`
    await ffmpeg.writeFile(input, new Uint8Array(await file.arrayBuffer()))
    const duration = await mediaDuration(file, type)
    const length = Math.min(duration || 30, 30)
    const fade = Math.min(1, length / 2)
    const fadeOut = Math.max(0, length - fade)
    const audioFade = `afade=t=in:st=0:d=${fade},afade=t=out:st=${fadeOut}:d=${fade}`
    const output = type === "audio" ? "preview.mp3" : "preview.mp4"
    const args = type === "audio"
      ? ["-i", input, "-t", String(length), "-map", "0:a:0", "-vn", "-af", audioFade, "-c:a", "libmp3lame", "-b:a", "192k", output]
      : ["-i", input, "-t", String(length), "-map", "0:v:0", "-map", "0:a:0?", "-vf", `scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fade=t=in:st=0:d=${fade},fade=t=out:st=${fadeOut}:d=${fade}`, "-af", audioFade, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "25", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", output]
    status("Creating the preview. This may take a while. Keep this page open…")
    ffmpeg.on("progress", ({time}) => {
      if (Number.isFinite(time) && time > 0) status(`Creating the preview: ${Math.min(99, Math.floor(time / (length * 1000000) * 100))}% complete. This may take a while. Keep this page open…`)
    })
    const code = await withTimeout(ffmpeg.exec(args), CONVERSION_TIMEOUT_MS, "The preview took too long to generate on this device. Try a smaller video or upload a custom preview.")
    if (code !== 0) throw new Error("This file could not be converted. Please upload a custom preview instead.")
    const result = await ffmpeg.readFile(output)
    if (!(result instanceof Uint8Array) || !result.length) throw new Error("The preview could not be created. Please upload a custom preview instead.")
    const bytes = new Uint8Array(result.byteLength)
    bytes.set(result)
    return new File([bytes.buffer], output, {type: type === "audio" ? "audio/mpeg" : "video/mp4"})
  } catch (error) {
    throw error instanceof Error ? error : new Error("The preview could not be generated. Please upload a custom preview instead.")
  } finally { ffmpeg.terminate() }
}

async function mediaDuration(file: File, type: RecordingMediaType): Promise<number | undefined> {
  const url = URL.createObjectURL(file)
  const media = document.createElement(type)
  try {
    return await new Promise((resolve) => {
      const timer = window.setTimeout(() => resolve(undefined), 15000)
      media.onloadedmetadata = () => { window.clearTimeout(timer); resolve(Number.isFinite(media.duration) && media.duration > 0 ? media.duration : undefined) }
      media.onerror = () => { window.clearTimeout(timer); resolve(undefined) }
      media.src = url
      media.load()
    })
  } finally { URL.revokeObjectURL(url) }
}
