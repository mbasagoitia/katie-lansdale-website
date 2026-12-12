import {createContext, useContext, useEffect, useState} from "react"
import {Button, Card, Dialog, Flex, Stack, Text} from "@sanity/ui"
import {useClient, useFormValue, type ArrayOfObjectsInputProps, type ObjectItemProps} from "sanity"
import {IntentLink} from "sanity/router"
import {apiVersion} from "../env"
import {Field, MediaFields} from "./AddMusicTool/components"
import {createRecording} from "./AddMusicTool/services/music"
import type {RecordingDraft} from "./AddMusicTool/types"

type MovementValue = {_key: string; number?: number; title?: string}
type MovementRecording = {_id: string; title: string; movementNumber?: number}
const MovementActions = createContext<{recordings: MovementRecording[]; loading: boolean; openUpload: (key: string) => void} | null>(null)

export function WorkMovementItem(props: ObjectItemProps) {
  const actions = useContext(MovementActions)
  const movement = props.value as MovementValue
  const recordings = actions?.recordings.filter((recording) => movement.number != null && recording.movementNumber === movement.number) || []
  return <div style={{display: "flex", alignItems: "center", flexWrap: "wrap", paddingRight: 12}}>
    <div style={{flex: "1 1 220px", minWidth: 0}}>{props.renderDefault(props)}</div>
    {actions && <Flex gap={2} wrap="wrap">{recordings.length ? recordings.map((recording) => <Button key={recording._id} as={IntentLink} intent="edit" params={{id: recording._id, type: "recording"}} text={recordings.length === 1 ? "Edit recording" : `Edit recording: ${recording.title}`} mode="ghost" />) : <Button text="Upload recording" mode="ghost" disabled={props.readOnly || actions.loading || !movement.title?.trim() || !Number.isFinite(movement.number)} onClick={() => actions.openUpload(movement._key)} />}</Flex>}
  </div>
}

export default function WorkMovementsInput(props: ArrayOfObjectsInputProps) {
  const client = useClient({apiVersion})
  const documentId = useFormValue(["_id"]) as string | undefined
  const workId = documentId?.replace(/^drafts\./, "")
  const movements = (props.value || []) as MovementValue[]
  const available = movements.filter((movement) => movement.title?.trim() && Number.isFinite(movement.number))
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState("")
  const [draft, setDraft] = useState<RecordingDraft>({title: "", artist: "Katie Lansdale", mediaType: "audio"})
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [recordings, setRecordings] = useState<MovementRecording[]>([])
  const [loading, setLoading] = useState(true)
  const movement = available.find((item) => item._key === selected)
  const fullPath = draft.mediaType === "video" ? draft.fullVideo : draft.fullAudio

  useEffect(() => {
    if (!workId) return
    let active = true
    void client.withConfig({useCdn: false, perspective: "published"}).fetch<MovementRecording[]>('*[_type == "recording" && work._ref == $workId]{_id,title,movementNumber}', {workId}).then((items) => {
      if (active) {setRecordings(items); setLoading(false)}
    }).catch(() => {if (active) setError("Recordings could not be loaded. Reload the page to try again.")})
    return () => {active = false}
  }, [client, workId])

  async function save() {
    if (!workId || !movement || !draft.artist.trim() || !fullPath) return
    setSaving(true); setError(null)
    try {
      const published = await client.withConfig({useCdn: false}).fetch<boolean>('defined(*[_id == $id && _type == "work"][0]._id)', {id: workId})
      if (!published) throw new Error("Publish the piece before adding a recording.")
      const stored = {...draft, title: movement.title!.trim(), movementNumber: movement.number, artist: draft.artist.trim()}
      delete stored.fullFile; delete stored.previewFile; delete stored.previewSource; delete stored.movementKey
      const created = await createRecording(client, workId, stored)
      setRecordings((current) => [...current, {_id: created._id, title: stored.title, movementNumber: stored.movementNumber}])
      setOpen(false); setSelected(""); setDraft({title: "", artist: "Katie Lansdale", mediaType: "audio"})
      setMessage("Recording added. Publish the piece to save any movement changes.")
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The recording could not be saved.") }
    finally { setSaving(false) }
  }

  return <Stack space={3}>
    <MovementActions.Provider value={{recordings, loading, openUpload: (key) => {setSelected(key); setError(null); setMessage(null); setOpen(true)}}}>{props.renderDefault(props)}</MovementActions.Provider>
    {message && <Text size={1} role="status">{message}</Text>}
    {error && !open && <Card padding={3} tone="critical"><Text size={1}>{error}</Text></Card>}
    {open && <Dialog id="upload-movement-recording" header="Upload a movement recording" onClose={() => {if (!saving && !uploading) setOpen(false)}} width={2}>
      <Stack space={4} padding={4}>
        <Text size={1} weight="medium">{movement ? `${movement.number}. ${movement.title}` : "Movement unavailable"}</Text>
        <Field label="Artist" required value={draft.artist} onChange={(artist) => setDraft({...draft, artist})} />
        <Field label="Release year" type="number" value={draft.yearReleased} onChange={(value) => setDraft({...draft, yearReleased: value ? Number(value) : undefined})} />
        <MediaFields draft={draft} onChange={setDraft} sanityToken={client.config().token} onBusyChange={setUploading} />
        <Text size={1} muted>The recording will be added to the full-piece listing. Add it to an album separately if needed.</Text>
        {error && <Card padding={3} tone="critical"><Text size={1}>{error}</Text></Card>}
        <Flex gap={2}><Button text="Save recording" tone="primary" loading={saving} disabled={saving || uploading || !movement || !draft.artist.trim() || !fullPath} onClick={() => void save()} /><Button text="Cancel" mode="ghost" disabled={saving || uploading} onClick={() => setOpen(false)} /></Flex>
      </Stack>
    </Dialog>}
  </Stack>
}
