import {useRef, useState} from "react"
import type {ChangeEvent} from "react"
import {Button, Stack, Text} from "@sanity/ui"
import {set, type StringInputProps, useClient} from "sanity"
import {apiVersion} from "../env"
import {uploadRecordingMedia} from "@/lib/supabase/storage"
import {generateBrowserPreview} from "@/lib/generate-browser-preview"

type MediaType = "audio" | "video"
type MediaKind = "full" | "preview"

function RecordingMediaInput({kind, mediaType, ...props}: StringInputProps & {kind: MediaKind; mediaType: MediaType}) {
  const input = useRef<HTMLInputElement>(null)
  const sourceInput = useRef<HTMLInputElement>(null)
  const client = useClient({apiVersion})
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

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file) return

    setUploading(true)
    setError(null)
    try {
      const result = await uploadRecordingMedia(file, kind, client.config().token)
      if (result.mediaType !== mediaType) throw new Error(`Choose a ${mediaType} file for this recording.`)
      props.onChange(set(result.path))
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The file could not be uploaded.")
    } finally {
      setUploading(false)
      event.currentTarget.value = ""
    }
  }

  async function generate(event: ChangeEvent<HTMLInputElement>) {
    const inputElement = event.currentTarget
    const file = inputElement.files?.[0]
    inputElement.value = ""
    if (!file) return
    setUploading(true); setError(null)
    try {
      if (!file.type.startsWith(`${mediaType}/`)) throw new Error(`Choose a ${mediaType} recording.`)
      const clip = await generateBrowserPreview(file, mediaType, setStatus)
      setStatus("Uploading the preview…")
      const result = await uploadRecordingMedia(clip, "preview", client.config().token)
      props.onChange(set(result.path))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The preview could not be generated. Upload a custom preview instead.")
    } finally { setUploading(false); setStatus("") }
  }

  return <Stack space={3}>
    <Text size={1} muted>{isPreview ? "Optional. Upload a custom preview from your computer. It is saved to Supabase automatically." : "Choose a file from your computer. It is saved to Supabase automatically."}</Text>
    <input ref={input} type="file" accept={`${mediaType}/*`} onChange={(event) => void upload(event)} style={{display: "none"}} />
    {isPreview && <><input ref={sourceInput} type="file" accept={`${mediaType}/*`} onChange={(event) => void generate(event)} style={{display: "none"}} /><Button text="Generate preview from original file" loading={uploading} disabled={props.readOnly || busy} onClick={() => sourceInput.current?.click()} /><Text size={1} muted>Select the original recording to generate a 30-second preview in your browser.</Text></>}
    <Button text={hasFile ? `Replace ${fileLabel} file` : `Upload ${fileLabel} file`} loading={uploading} disabled={props.readOnly || busy} onClick={() => input.current?.click()} />
    {hasFile && <Text size={1} muted>{isPreview ? "Preview ready." : "Full recording uploaded."}</Text>}
    {previewUrl && (mediaType === "audio" ? <audio controls src={previewUrl} /> : <video controls src={previewUrl} style={{maxWidth: "100%"}} />)}
    {status && <Text size={1}>{status}</Text>}
    {error && <Text size={1} style={{color: "var(--card-critical-fg-color)"}}>{error}</Text>}
  </Stack>
}

export function FullAudioInput(props: StringInputProps) { return <RecordingMediaInput {...props} kind="full" mediaType="audio" /> }
export function PreviewAudioInput(props: StringInputProps) { return <RecordingMediaInput {...props} kind="preview" mediaType="audio" /> }
export function FullVideoInput(props: StringInputProps) { return <RecordingMediaInput {...props} kind="full" mediaType="video" /> }
export function PreviewVideoInput(props: StringInputProps) { return <RecordingMediaInput {...props} kind="preview" mediaType="video" /> }
