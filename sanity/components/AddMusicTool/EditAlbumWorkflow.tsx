import {useEffect, useState} from "react"
import {Button, Card, Flex, Stack, Text, TextInput} from "@sanity/ui"
import {useClient} from "sanity"
import {apiVersion} from "../../env"
import {AlbumForm} from "./components"
import {listAlbumPieces, saveAlbumChanges} from "./services/music"
import type {AlbumDraft, Work} from "./types"

type AlbumDocument = {_id: string; _rev: string; title: string; artist: string; yearReleased?: number; coverArt?: unknown; recordings?: {_type: "reference"; _ref: string; _key?: string}[]}
type CatalogWork = Work & {recordings: {_id: string; title: string; artist?: string; yearReleased?: number}[]}

export default function EditAlbumWorkflow({albumId, onBack, onSaved}: {albumId: string; onBack: () => void; onSaved: () => void}) {
  const client = useClient({apiVersion})
  const [original, setOriginal] = useState<AlbumDocument | null>(null)
  const [draft, setDraft] = useState<AlbumDraft>({title: "", artist: ""})
  const [selected, setSelected] = useState<string[]>([])
  const [works, setWorks] = useState<CatalogWork[]>([])
  const [term, setTerm] = useState("")
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    void Promise.all([client.fetch<{album: AlbumDocument | null; listed: number}>(`{"album": *[_id == $id][0]{_id,_rev,title,artist,yearReleased,coverArt,recordings}, "listed": count(*[_type == "product" && album._ref == $id && availableForPurchase == true])}`, {id: albumId}), listAlbumPieces(client)]).then(([result, catalog]) => {
      if (!active) return
      if (!result.album) {setError("This album could not be found."); setLoading(false); return}
      setOriginal(result.album); setDraft({title: result.album.title, artist: result.album.artist, yearReleased: result.album.yearReleased, coverArt: result.album.coverArt}); setSelected((result.album.recordings || []).map((item) => item._ref)); setWorks(catalog); setLoading(false)
    }).catch(() => {if (active) {setError("The album could not be loaded."); setLoading(false)}})
    return () => {active = false}
  }, [client, albumId])
  const changed = Boolean(original && (draft.title !== original.title || draft.artist !== original.artist || draft.yearReleased !== original.yearReleased || JSON.stringify(draft.coverArt) !== JSON.stringify(original.coverArt) || JSON.stringify(selected) !== JSON.stringify((original.recordings || []).map((item) => item._ref))))
  const back = () => {if (!changed || window.confirm("Leave the album editor? Unsaved changes will be lost.")) onBack()}
  const uploadCover = async (file: File) => {setBusy(true); setError(null); try {const asset = await client.assets.upload("image", file); setDraft((current) => ({...current, coverArt: {_type: "image", asset: {_type: "reference", _ref: asset._id}}}))} catch {setError("Cover art could not be uploaded."); throw new Error("Cover upload failed")} finally {setBusy(false)}}
  const save = async () => {
    if (!original || !draft.title.trim() || !draft.artist.trim() || !selected.length) return
    setBusy(true); setError(null)
    try {
      const previous = original.recordings || []
      const recordings = selected.map((id) => {const existing = previous.find((ref) => ref._ref === id); return {_type: "reference", _ref: id, _key: existing?._key || crypto.randomUUID()}})
      await saveAlbumChanges(client, original, {title: draft.title.trim(), artist: draft.artist.trim(), ...(draft.yearReleased ? {yearReleased: draft.yearReleased} : {}), ...(draft.coverArt ? {coverArt: draft.coverArt} : {})}, [...(draft.yearReleased ? [] : ["yearReleased"]), ...(draft.coverArt ? [] : ["coverArt"])], recordings)
      onSaved()
    } catch (cause) {setError(cause instanceof Error && cause.message.startsWith("Unlist") ? cause.message : "The album could not be saved. It may have changed; return and reopen it.")} finally {setBusy(false)}
  }
  const filtered = works.filter((work) => [work.title, work.composer?.name, ...work.recordings.map((recording) => recording.title)].some((value) => value?.toLocaleLowerCase().includes(term.trim().toLocaleLowerCase())))
  return <Card padding={5} radius={2} shadow={1}><Stack space={5}><Flex justify="space-between" align="center"><Text size={3} weight="semibold">Edit album</Text><Button text="Back to Manage music" mode="ghost" disabled={busy} onClick={back} /></Flex>{error && <Card padding={3} tone="critical"><Text>{error}</Text></Card>}{loading ? <Text muted>Loading album…</Text> : original && <><AlbumForm draft={draft} onChange={setDraft} onCoverArtSelected={uploadCover} artUploading={busy} /><Text size={2} weight="semibold">Album recordings</Text>{selected.length > 0 && <Stack space={3}><Text size={1} weight="semibold">Recording order</Text>{selected.map((id, index) => {const recording = works.flatMap((work) => work.recordings).find((item) => item._id === id); const move = (direction: number) => setSelected((current) => {const next = [...current]; const destination = index + direction; if (destination < 0 || destination >= next.length) return current; [next[index], next[destination]] = [next[destination], next[index]]; return next}); return <Flex key={id} gap={2} align="center" wrap="wrap"><Text size={1}>{index + 1}. {recording?.title || "Unavailable recording"}</Text><Button text="Move up" mode="bleed" disabled={busy || index === 0} onClick={() => move(-1)} /><Button text="Move down" mode="bleed" disabled={busy || index === selected.length - 1} onClick={() => move(1)} /></Flex>})}</Stack>}<TextInput aria-label="Search recordings" placeholder="Search pieces, movements, or composers" value={term} onChange={(event) => setTerm(event.currentTarget.value)} />{filtered.filter((work) => work.recordings.length).map((work) => <Card key={work._id} padding={3} border radius={2}><Stack space={3}><Text weight="semibold">{work.title} · {work.composer?.name || "Unknown composer"}</Text>{work.recordings.map((recording) => <label key={recording._id}><input type="checkbox" disabled={busy} checked={selected.includes(recording._id)} onChange={() => setSelected((current) => current.includes(recording._id) ? current.filter((id) => id !== recording._id) : [...current, recording._id])} /> {[recording.title, recording.artist, recording.yearReleased].filter(Boolean).join(" · ")}</label>)}</Stack></Card>)}<Flex gap={3}><Button text="Save changes" tone="primary" loading={busy} disabled={busy || !changed || !draft.title.trim() || !draft.artist.trim() || !selected.length} onClick={() => void save()} /><Button text="Cancel" mode="ghost" disabled={busy} onClick={back} /></Flex></>}</Stack></Card>
}
