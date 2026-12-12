import {useContext, useRef, useState} from "react"
import type {ChangeEvent} from "react"
import {Button, Stack, Text} from "@sanity/ui"
import {set, type StringInputProps, useClient, useFormValue} from "sanity"
import {apiVersion} from "../env"
import {uploadRecordingMedia} from "@/lib/supabase/storage"
import {generateBrowserPreview} from "@/lib/generate-browser-preview"
import {RecordingEditorContext} from "./RecordingEditorContext"

type MediaType = "audio" | "video"
type MediaKind = "full" | "preview"

function RecordingMediaInput({kind, mediaType, ...props}: StringInputProps & {kind: MediaKind; mediaType: MediaType}) {
  const input = useRef<HTMLInputElement>(null)
  const client = useClient({apiVersion})
  const updateRecording = useContext(RecordingEditorContext)
  const fullPath = useFormValue([mediaType === "audio" ? "fullAudio" : "fullVideo"]) as string | undefined
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState("")
  const hasFile = Boolean(props.value)
  const isPreview = kind === "preview"
  const busy = uploading
  const fileLabel = `${isPreview ? "preview" : "full"} ${mediaType}`
  const bucket = mediaType === "video" ? "video-previews" : "audio-previews"
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const previewUrl = isPreview && props.value && baseUrl ? `${baseUrl.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${props.value.split("/").map(encodeURIComponent).join("/")}` : null
  const storedName = props.value?.split("/").pop()
  const filename = storedName && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$/i.test(storedName) ? storedName : null

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const inputElement = event.currentTarget
    const file = inputElement.files?.[0]
    if (!file) return

    setUploading(true)
    setError(null)
    try {
      const result = await uploadRecordingMedia(file, kind, client.config().token)
      if (result.mediaType !== mediaType) throw new Error(`Choose a ${mediaType} file for this recording.`)
      props.onChange(set(result.path))
      if (!isPreview) updateRecording?.(result.duration, mediaType)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The file could not be uploaded.")
    } finally {
      setUploading(false)
      inputElement.value = ""
    }
  }

  async function generate() {
    if (!fullPath) { setError("Upload the full recording first."); return }
    setUploading(true); setError(null)
    try {
      const token = client.config().token
      if (!token) throw new Error("Your Studio session is unavailable. Reload Studio and sign in again.")
      setStatus("Opening the full recording…")
      const authorization = await fetch("/api/preview-source", {method: "POST", headers: {"Content-Type": "application/json", Authorization: `Bearer ${token}`}, body: JSON.stringify({path: fullPath, mediaType})})
      const source = await authorization.json() as {url?: string; error?: string}
      if (!authorization.ok || !source.url) throw new Error(source.error || "The full recording could not be opened.")
      const response = await fetch(source.url)
      if (!response.ok) throw new Error("The full recording could not be downloaded.")
      const size = Number(response.headers.get("content-length"))
      if (size > 250 * 1024 * 1024) throw new Error("This file is too large for browser preview generation (250 MB maximum). Upload a custom preview instead.")
      const blob = await response.blob()
      const file = new File([blob], fullPath.split("/").pop() || (mediaType === "audio" ? "recording.mp3" : "recording.mp4"), {type: blob.type || `${mediaType}/${mediaType === "audio" ? "mpeg" : "mp4"}`})
      const clip = await generateBrowserPreview(file, mediaType, setStatus)
      setStatus("Uploading the preview…")
      const result = await uploadRecordingMedia(clip, "preview", client.config().token)
      props.onChange(set(result.path))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The preview could not be generated. Upload a custom preview instead.")
    } finally { setUploading(false); setStatus("") }
  }

  return <Stack space={3}>
    <input ref={input} type="file" accept={`${mediaType}/*`} onChange={(event) => void upload(event)} style={{display: "none"}} />
    {isPreview ? <>
      <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: "16px"}}>
        <div style={{display: "flex", flexDirection: "column", gap: "12px"}}><Text size={1} muted style={{flex: 1}}>Generate a 30-second preview from the full recording.</Text><Button text="Generate preview automatically" loading={uploading} disabled={props.readOnly || busy || !fullPath} onClick={() => void generate()} /></div>
        <div style={{display: "flex", flexDirection: "column", gap: "12px"}}><Text size={1} muted style={{flex: 1}}>Upload a custom preview from your computer.</Text><Button text={hasFile ? `Replace ${fileLabel} file` : `Upload ${fileLabel} file`} loading={uploading} disabled={props.readOnly || busy} onClick={() => input.current?.click()} /></div>
      </div>
      {hasFile && <Text size={1} muted>Preview ready.</Text>}
    </> : <>
      {hasFile && <Text size={1} muted>{filename ? `Current file: ${filename}` : "Current file uploaded; original filename unavailable."}</Text>}
      <Button text={hasFile ? `Replace ${fileLabel} file` : `Upload ${fileLabel} file`} loading={uploading} disabled={props.readOnly || busy} onClick={() => input.current?.click()} />
    </>}
    {previewUrl && (mediaType === "audio" ? <audio controls src={previewUrl} /> : <video controls src={previewUrl} style={{maxWidth: "100%"}} />)}
    {status && <Text size={1}>{status}</Text>}
    {error && <Text size={1} style={{color: "var(--card-critical-fg-color)"}}>{error}</Text>}
  </Stack>
}

export function FullAudioInput(props: StringInputProps) { return <RecordingMediaInput {...props} kind="full" mediaType="audio" /> }
export function PreviewAudioInput(props: StringInputProps) { return <RecordingMediaInput {...props} kind="preview" mediaType="audio" /> }
export function FullVideoInput(props: StringInputProps) { return <RecordingMediaInput {...props} kind="full" mediaType="video" /> }
export function PreviewVideoInput(props: StringInputProps) { return <RecordingMediaInput {...props} kind="preview" mediaType="video" /> }
