import {validMusicPrice, musicPriceMessage} from "@/lib/music-price"
import {useEffect, useRef, useState} from "react"
import type {ChangeEvent} from "react"
import {Button, Card, Flex, Grid, Stack, Text, TextInput} from "@sanity/ui"
import {uploadRecordingMedia} from "@/lib/supabase/storage"
import {generateBrowserPreview} from "@/lib/generate-browser-preview"
import type {AlbumDraft, ComposerDraft, Movement, RecordingDraft, SaleDraft} from "./types"

export function Choice({title, description, onClick, disabled = false}: {title: string; description?: string; onClick: () => void; disabled?: boolean}) { return <Card as="button" type="button" padding={4} radius={2} shadow={1} tone="primary" disabled={disabled} onClick={onClick} style={{textAlign: "left", cursor: disabled ? "default" : "pointer"}}><Stack space={description ? 3 : 1}><Text size={3} weight="semibold">{title}</Text>{description && <Text size={2}>{description}</Text>}</Stack></Card> }
export function Field({label, value, onChange, type = "text", placeholder, required = false}: {label: string; value: string | number | undefined; onChange: (value: string) => void; type?: "text" | "number"; placeholder?: string; required?: boolean}) { return <Stack space={2}><Text size={1} weight="medium">{label}{required && " *"}</Text><TextInput type={type} value={value ?? ""} placeholder={placeholder} onChange={(event) => onChange(event.currentTarget.value)} /></Stack> }

export function NewComposerForm({onSave, onBack}: {onSave: (draft: ComposerDraft) => Promise<void>; onBack: () => void}) { const [draft, setDraft] = useState<ComposerDraft>({name: ""}); const [saving, setSaving] = useState(false); const valid = /^\s*[^,]+,\s*[^,\s].*$/.test(draft.name); const save = async () => { if (!valid) return; setSaving(true); try { await onSave({...draft, name: draft.name.trim()}) } finally { setSaving(false) } }; return <Card padding={4} radius={2} shadow={1} tone="transparent"><Stack space={4}><Text size={2} weight="semibold">Add a new composer</Text><Field label="Composer name (last, first)" placeholder="Bach, Johann Sebastian" required value={draft.name} onChange={(name) => setDraft({...draft, name})} />{draft.name && !valid && <Text size={1}>Enter the name as Last, First.</Text>}<Flex gap={3}><Button text="Back" mode="ghost" onClick={onBack} /><Button text="Add composer" tone="primary" loading={saving} disabled={!valid || saving} onClick={save} /></Flex></Stack></Card> }

export function MovementEditor({movements, onChange, firstPlaceholder = ""}: {movements: Movement[]; onChange: (movements: Movement[]) => void; firstPlaceholder?: string}) { return <Stack space={3}>{movements.map((movement, index) => <Flex key={movement.clientKey || movement.number} gap={3} align="center"><Text style={{minWidth: 82}}>Movement {index + 1}</Text><TextInput value={movement.title} placeholder={index === 0 ? firstPlaceholder : ""} onChange={(event) => onChange(movements.map((item, itemIndex) => itemIndex === index ? {...item, title: event.currentTarget.value} : item))} /><Button text="Remove" mode="bleed" tone="critical" onClick={() => onChange(movements.filter((_, itemIndex) => itemIndex !== index).map((item, itemIndex) => ({...item, number: itemIndex + 1})))} /></Flex>)}<Button text="+ Add another movement" mode="ghost" onClick={() => onChange([...movements, {number: movements.length + 1, title: "", clientKey: crypto.randomUUID()}])} /></Stack> }

function FilePlayer({file, mediaType, label}: {file: File; mediaType: "audio" | "video"; label: string}) {
  const audio = useRef<HTMLAudioElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const element = mediaType === "video" ? video.current : audio.current
    if (!element) return
    const url = URL.createObjectURL(file)
    element.src = url
    return () => { element.removeAttribute("src"); element.load(); URL.revokeObjectURL(url) }
  }, [file, mediaType])
  return mediaType === "video" ? <video ref={video} aria-label={label} controls style={{maxWidth: "100%", maxHeight: 300}} /> : <audio ref={audio} aria-label={label} controls style={{maxWidth: "100%"}} />
}

export function MediaFields({draft, onChange, sanityToken, onBusyChange}: {draft: RecordingDraft; onChange: (draft: RecordingDraft) => void; sanityToken?: string; onBusyChange?: (busy: boolean) => void}) {
  const previewInput = useRef<HTMLInputElement>(null)
  const fullInput = useRef<HTMLInputElement>(null)
  const sourceInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState<"preview" | "full" | "generate" | null>(null)
  const [status, setStatus] = useState("")
  const [error, setError] = useState<string | null>(null)
  const upload = async (kind: "preview" | "full", event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setUploading(kind); onBusyChange?.(true); setError(null)
    try {
      const selectedType = file.type.startsWith("audio/") ? "audio" : file.type.startsWith("video/") ? "video" : null
      if (!selectedType) throw new Error("Choose an audio or video file.")
      if (kind === "preview" && draft.mediaType !== selectedType) throw new Error("Preview and recording must both be audio or both be video.")
      const result = await uploadRecordingMedia(file, kind, sanityToken)
      const pathField = kind === "preview" ? result.mediaType === "audio" ? "previewAudio" : "previewVideo" : result.mediaType === "audio" ? "fullAudio" : "fullVideo"
      const base = kind === "full" ? {...draft, fullAudio: undefined, fullVideo: undefined, previewAudio: undefined, previewVideo: undefined, previewFile: undefined, previewSource: undefined} : draft
      onChange({...base, mediaType: result.mediaType, [pathField]: result.path, ...(kind === "full" ? {fullFile: file, duration: result.duration} : {previewFile: file, previewSource: "custom" as const})})
    } catch (uploadError) { setError(uploadError instanceof Error ? uploadError.message : "The file could not be uploaded.") }
    finally { setUploading(null); onBusyChange?.(false); input.value = "" }
  }
  const previewPath = draft.mediaType === "video" ? draft.previewVideo : draft.previewAudio
  const fullPath = draft.mediaType === "video" ? draft.fullVideo : draft.fullAudio
  const busy = Boolean(uploading)
  const generate = async (file: File) => {
    setUploading("generate"); onBusyChange?.(true); setError(null)
    try {
      if (!file.type.startsWith(`${draft.mediaType}/`)) throw new Error(`Choose the original ${draft.mediaType} recording.`)
      const clip = await generateBrowserPreview(file, draft.mediaType, setStatus)
      setStatus("Uploading the preview…")
      const result = await uploadRecordingMedia(clip, "preview", sanityToken)
      onChange({...draft, [draft.mediaType === "video" ? "previewVideo" : "previewAudio"]: result.path, previewFile: clip, previewSource: "generated"})
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The preview could not be generated. Upload a custom preview instead.") }
    finally { setUploading(null); setStatus(""); onBusyChange?.(false) }
  }
  return <Stack space={4}>
    <input ref={fullInput} type="file" accept="audio/*,video/*" onChange={(event) => void upload("full", event)} style={{display: "none"}} />
    <input ref={previewInput} type="file" accept="audio/*,video/*" onChange={(event) => void upload("preview", event)} style={{display: "none"}} />
    <input ref={sourceInput} type="file" accept={`${draft.mediaType}/*`} onChange={(event) => {const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void generate(file)}} style={{display: "none"}} />
    <Card padding={4} border radius={2}><Stack space={3}>
      <Text size={2} weight="semibold">Full recording</Text>
      <Text size={1} muted>This is the complete audio or video file customers receive when they purchase this recording.</Text>
      <Flex><Button text={fullPath ? "Replace recording" : "Upload recording"} loading={uploading === "full"} disabled={busy} onClick={() => fullInput.current?.click()} /></Flex>
      {fullPath && <Text size={1} weight="medium">✓ Recording uploaded{draft.fullFile ? `: ${draft.fullFile.name}` : ""}</Text>}
      {draft.duration && <Text size={1} muted>Duration: {draft.duration}</Text>}
      {draft.fullFile && <FilePlayer file={draft.fullFile} mediaType={draft.mediaType} label="Play full recording" />}
    </Stack></Card>
    <Card padding={4} border radius={2}><Stack space={3}>
      <Text size={2} weight="semibold">30-second preview</Text>
      <Text size={1} muted>A short sample visitors can play on the Watch / Listen page before buying.</Text>
      <Flex gap={3} wrap="wrap"><Button text="Generate 30-second preview" loading={uploading === "generate"} disabled={busy || !fullPath || draft.previewSource === "generated"} onClick={() => draft.fullFile ? void generate(draft.fullFile) : sourceInput.current?.click()} /><Button text={draft.previewSource === "custom" ? "Replace custom preview" : "Upload custom preview"} loading={uploading === "preview"} disabled={busy || !fullPath} onClick={() => previewInput.current?.click()} /></Flex>
      <Text size={1} muted>Automatically generate a 30-second preview (recommended) or upload your own.</Text>
      {!fullPath && <Text size={1} muted>Upload the full recording first.</Text>}
      {previewPath && <Card tone="positive" padding={3} radius={2}><Text size={1} weight="semibold">✓ Preview ready{draft.previewFile && uploading !== "generate" ? `: ${draft.previewFile.name}` : ""}</Text></Card>}
      {draft.previewFile && <FilePlayer file={draft.previewFile} mediaType={draft.mediaType} label="Play preview" />}
    </Stack></Card>
    {status && <Text size={1} role="status">{status}</Text>}
    {error && <Card tone="critical" padding={3} radius={2}><Text size={1}>{error}</Text></Card>}
  </Stack>
}

export function CoverArtField({label = "Cover art (optional)", onSelected, selected, disabled = false}: {label?: string; onSelected: (file: File) => Promise<void>; selected: boolean; disabled?: boolean}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const select = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    try {
      await onSelected(file)
      const next = URL.createObjectURL(file)
      setPreviewUrl((previous) => { if (previous) URL.revokeObjectURL(previous); return next })
    } catch { /* The enclosing workflow displays the error. */ }
    finally { input.value = "" }
  }
  return <Card padding={4} border radius={2}><Stack space={3}><Text size={1} weight="medium">{label}</Text><Text size={1} muted>Recommended: a square image with equal width and height.</Text><input ref={fileInput} type="file" accept="image/*" onChange={(event) => void select(event)} style={{display: "none"}} /><Flex><Button mode="ghost" text={disabled ? "Uploading cover art…" : `Choose ${label.replace(" (optional)", "").toLocaleLowerCase()}`} disabled={disabled} onClick={() => fileInput.current?.click()} /></Flex>{previewUrl ? <img src={previewUrl} alt="Selected cover art preview" style={{width: 72, height: 72, objectFit: "cover", borderRadius: 2}} /> : selected && <Text size={1} muted>Cover art is ready.</Text>}</Stack></Card>
}

export function AlbumForm({draft, onChange, onCoverArtSelected, artUploading}: {draft: AlbumDraft; onChange: (draft: AlbumDraft) => void; onCoverArtSelected: (file: File) => Promise<void>; artUploading: boolean}) { return <Stack space={4}><Field label="Album title" required value={draft.title} onChange={(title) => onChange({...draft, title})} /><Field label="Artist" required value={draft.artist} onChange={(artist) => onChange({...draft, artist})} /><Field label="Release year" type="number" value={draft.yearReleased} onChange={(value) => onChange({...draft, yearReleased: value ? Number(value) : undefined})} /><CoverArtField label="Album cover art (optional)" selected={Boolean(draft.coverArt)} disabled={artUploading} onSelected={onCoverArtSelected} /></Stack> }
export function PriceInput({value, onChange}: {value?: number; onChange: (value: number) => void}) {
  const [text, setText] = useState(value && Number.isFinite(value) ? String(value) : "")
  return <TextInput aria-label="Price in USD" type="number" min={0} step="0.01" value={text} placeholder="0.00" onChange={(event) => { const next = event.currentTarget.value; setText(next); onChange(next === "" ? Number.NaN : Number(next)) }} />
}
export function SaleForm({draft, onChange}: {draft: SaleDraft; onChange: (draft: SaleDraft) => void}) { return <Stack space={4}><Stack space={2}><Text size={1} weight="medium">Price (USD) *</Text><PriceInput value={draft.price} onChange={(price) => onChange({...draft, price})} /></Stack>{!validMusicPrice(draft.price) && <Text size={1} style={{color: "var(--card-critical-fg-color)"}}>{musicPriceMessage}</Text>}<Text size={1} muted>Products are delivered as digital downloads.</Text></Stack> }

export function SharedRecordingDetails({artist, yearReleased, coverArtSelected, artUploading, onArtistChange, onYearChange, onCoverArtSelected}: {artist: string; yearReleased?: number; coverArtSelected: boolean; artUploading: boolean; onArtistChange: (value: string) => void; onYearChange: (value: number | undefined) => void; onCoverArtSelected: (file: File) => Promise<void>}) { return <Stack space={4}><Text size={2} weight="semibold">Recording details</Text><Field label="Artist" required value={artist} onChange={onArtistChange} /><Grid columns={2} gap={3}><Field label="Release year" type="number" value={yearReleased} onChange={(value) => onYearChange(value ? Number(value) : undefined)} /></Grid><CoverArtField selected={coverArtSelected} disabled={artUploading} onSelected={onCoverArtSelected} /></Stack> }
