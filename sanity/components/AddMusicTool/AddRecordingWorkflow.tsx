import {validMusicPrice} from "@/lib/music-price"
import {useEffect, useRef, useState} from "react"
import {Button, Card, Flex, Grid, Stack, Text, TextInput} from "@sanity/ui"
import {useClient} from "sanity"
import {apiVersion} from "../../env"
import {Choice, CoverArtField, Field, MediaFields, MovementEditor, NewComposerForm, SaleForm} from "./components"
import {createUploadProducts, listComposers, saveUploadedMusic} from "./services/music"
import type {Composer, ComposerDraft, CreatedMusic, Movement, RecordingDraft, SaleDraft, WorkDraft} from "./types"
import {composerName} from "./composerName"

type Step = "composers" | "work" | "upload" | "cover" | "sale-question" | "sale" | "complete"
type Props = {onComplete: (music: CreatedMusic) => void; onCancel: () => void}
type SaleMap = Record<string, SaleDraft>
type SaveIds = {composerId: string; workId: string; recordingIds: string[]}
const steps: {step: Step; label: string}[] = [{step: "composers", label: "Choose composer"}, {step: "work", label: "Create a work"}, {step: "upload", label: "Upload files"}, {step: "cover", label: "Choose cover art"}, {step: "sale-question", label: "Set up for sale"}]
const emptyMedia = (): RecordingDraft => ({title: "", artist: "Katie Lansdale", mediaType: "audio"})

export default function AddRecordingWorkflow({onComplete, onCancel}: Props) {
  const client = useClient({apiVersion})
  const [step, setStep] = useState<Step>("composers")
  const [highestVisited, setHighestVisited] = useState(0)
  const [composer, setComposer] = useState<Composer | null>(null)
  const [movements, setMovements] = useState<Movement[]>([{number: 1, title: "", clientKey: "first"}])
  const [workDraft, setWorkDraft] = useState<Omit<WorkDraft, "composerId" | "movements">>({title: ""})
  const [composers, setComposers] = useState<Composer[]>([])
  const [term, setTerm] = useState("")
  const [addingComposer, setAddingComposer] = useState(false)
  const [uploadMode, setUploadMode] = useState<"individual" | "whole">("individual")
  const [individualMedia, setIndividualMedia] = useState<RecordingDraft[]>([])
  const [wholeMedia, setWholeMedia] = useState<RecordingDraft[]>([])
  const [artist, setArtist] = useState("Katie Lansdale")
  const [yearReleased, setYearReleased] = useState<number | undefined>()
  const [coverArt, setCoverArt] = useState<unknown>()
  const [createdMusic, setCreatedMusic] = useState<CreatedMusic | null>(null)
  const [listed, setListed] = useState(false)
  const [saleDrafts, setSaleDrafts] = useState<SaleMap>({})
  const [selectedSales, setSelectedSales] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [artUploading, setArtUploading] = useState(false)
  const [uploadStates, setUploadStates] = useState<Record<number, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const ids = useRef<SaveIds | null>(null)
  const saleIds = useRef<Record<string, string>>({})
  const savingRef = useRef(false)
  const fileCount = movements.filter((movement) => movement.title.trim()).length
  const multiple = fileCount > 1
  const effectiveMode = multiple ? uploadMode : "whole"
  const media = effectiveMode === "individual" ? individualMedia : wholeMedia
  const setMedia = effectiveMode === "individual" ? setIndividualMedia : setWholeMedia
  const uploadBusy = Object.values(uploadStates).some(Boolean)
  const busy = saving || uploadBusy || artUploading
  const mediaReady = media.length > 0 && media.every((item) => Boolean(item.mediaType === "video" ? item.fullVideo : item.fullAudio))
  const currentIndex = steps.findIndex((item) => item.step === step)
  function go(next: Step) {
    const index = steps.findIndex((item) => item.step === next)
    if (index >= 0) setHighestVisited((previous) => Math.max(previous, index))
    setStep(next)
  }

  useEffect(() => { if (step === "composers") void listComposers(client).then(setComposers).catch(() => setError("The composer catalog could not be loaded. Please try again.")) }, [client, step])
  const filter = term.trim().toLocaleLowerCase()
  const filteredComposers = composers.filter((item) => !filter || [item.name, item.sortName, composerName(item.name, item.sortName)].filter(Boolean).some((value) => value!.toLocaleLowerCase().includes(filter))).sort((a, b) => composerName(a.name, a.sortName).localeCompare(composerName(b.name, b.sortName)))

  function prepareUploads() {
    if (!workDraft.title.trim()) return
    const named = movements.filter((movement) => movement.title.trim())
    const targets = named.length > 1 ? named.map((movement) => ({title: movement.title, movementNumber: movement.number, movementKey: movement.clientKey})) : []
    setIndividualMedia((current) => targets.map((target) => ({...emptyMedia(), ...current.find((item) => item.movementKey === target.movementKey), ...target})))
    setWholeMedia((current) => {
      const existing = current[0]
      const remainingMovement = named.length === 1 && uploadMode === "individual" ? individualMedia.find((item) => item.movementKey === named[0].clientKey) : undefined
      const source = existing?.fullAudio || existing?.fullVideo ? existing : remainingMovement || existing
      return [{...emptyMedia(), ...source, title: named.length === 1 ? named[0].title : workDraft.title.trim(), movementNumber: undefined, movementKey: undefined}]
    })
    go("upload")
  }

  const saveComposer = async (draft: ComposerDraft) => { setComposer({_id: "", name: draft.name, sortName: draft.name}); setAddingComposer(false); go("work") }
  const uploadCoverArt = async (file: File) => { setArtUploading(true); setError(null); try { const asset = await client.assets.upload("image", file); setCoverArt({_type: "image", asset: {_type: "reference", _ref: asset._id}}) } catch { setError("The artwork could not be uploaded. Please try again."); throw new Error("Artwork upload failed") } finally { setArtUploading(false) } }
  const saleTargets = [{key: "work", label: `Entire work: ${workDraft.title.trim()}`, kind: "work" as const}, ...(multiple && effectiveMode === "individual" ? media.map((item, index) => ({key: `movement-${index}`, label: item.title, kind: "recording" as const, index})) : [])]
  function beginSale() {
    setSaleDrafts((current) => { const next = {...current}; saleTargets.forEach((target) => { next[target.key] = {...(next[target.key] || {price: 0, deliveryTypes: ["digitalDownload"]}), title: target.kind === "work" ? workDraft.title.trim() : target.label} }); return next })
    go("sale")
  }
  async function saveMusic() {
    if (!composer || !workDraft.title.trim() || !artist.trim() || !mediaReady) throw new Error("Please complete the recording details before saving.")
    if (createdMusic) return createdMusic
    if (!ids.current) ids.current = {composerId: composer._id || crypto.randomUUID(), workId: crypto.randomUUID(), recordingIds: media.map(() => crypto.randomUUID())}
    const result = await saveUploadedMusic(client, {...ids.current, composer, work: {...workDraft, title: workDraft.title.trim()}, movements: movements.filter((movement) => movement.title.trim()), recordings: media.map((item) => ({...item, artist: artist.trim(), yearReleased, coverArt}))})
    setCreatedMusic(result)
    return result
  }
  async function finish(saveForSale: boolean) {
    if (savingRef.current) return
    savingRef.current = true; setSaving(true); setError(null)
    try {
      const music = await saveMusic()
      if (saveForSale) {
        if (!selectedSales.includes("work")) throw new Error("List the full piece before listing its movements.")
        const products = selectedSales.map((key) => {
          const target = saleTargets.find((item) => item.key === key); const draft = saleDrafts[key]
          if (!target || !draft || !validMusicPrice(draft.price)) throw new Error("Please choose a valid price for each listing.")
          saleIds.current[key] ||= crypto.randomUUID()
          return {id: saleIds.current[key], kind: target.kind, draft, workId: music.workId, recordingIds: target.kind === "work" ? music.recordingIds : [music.recordingIds[target.index]]}
        })
        await createUploadProducts(client, products)
      }
      setListed(saveForSale)
      go("complete")
    } catch (cause) { setError(cause instanceof Error ? `${cause.message} Check Manage music before retrying if your connection was interrupted.` : "Could not save. Check Manage music before retrying.") }
    finally { savingRef.current = false; setSaving(false) }
  }
  const cancel = () => { if (step === "complete" || window.confirm("Cancel uploading music? Any unsaved progress will be lost.")) onCancel() }
  const back = () => { if (step === "composers") return cancel(); const previous: Partial<Record<Step, Step>> = {work: "composers", upload: "work", cover: "upload", "sale-question": "cover", sale: "sale-question"}; if (previous[step]) go(previous[step]!) }
  const canVisit = (index: number) => {
    if (busy || createdMusic || index === currentIndex || index > highestVisited || index > currentIndex + 1) return false
    if (index >= 1 && !composer) return false
    if (index >= 2 && !workDraft.title.trim()) return false
    if (index >= 3 && (!mediaReady || !artist.trim())) return false
    return true
  }
  const navigateStep = (index: number) => {
    if (!canVisit(index)) return
    if (index === 2 && step === "work") prepareUploads()
    else go(steps[index].step)
  }

  return <Card padding={5} radius={2} shadow={1}><Stack space={5}>
    <Flex justify="space-between" align="center"><Text size={3} weight="semibold">{step === "sale" ? "Set up for sale" : "Upload music"}</Text><Flex gap={2}>{step !== "complete" && <Button text="Back" mode="bleed" disabled={busy || Boolean(createdMusic)} onClick={back} />}<Button text="Cancel" mode="bleed" disabled={busy} onClick={cancel} /></Flex></Flex>
    {currentIndex >= 0 && <Stack space={3}><nav aria-label="Upload music progress"><Flex gap={2} wrap="wrap">{steps.map((item, index) => <Button key={item.step} text={`${index + 1}. ${item.label}`} mode={index === currentIndex ? "default" : "ghost"} tone={index === currentIndex ? "primary" : "default"} disabled={!canVisit(index)} aria-current={index === currentIndex ? "step" : undefined} onClick={() => navigateStep(index)} />)}</Flex></nav><div role="progressbar" aria-label="Upload music progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={currentIndex + 1} style={{height: 4, background: "var(--card-border-color)", borderRadius: 4}}><div style={{width: `${(currentIndex + 1) / steps.length * 100}%`, height: "100%", background: "var(--card-focus-ring-color, #5268ff)", borderRadius: 4}} /></div></Stack>}
    {error && <Card padding={3} tone="critical"><Text>{error}</Text></Card>}
    {step === "composers" && <Stack space={3}>{addingComposer ? <NewComposerForm onSave={saveComposer} onBack={() => setAddingComposer(false)} /> : <><Text>Choose a composer, or add a new one.</Text>{composer && <Text size={1} muted>Selected: {composerName(composer.name, composer.sortName)}</Text>}<TextInput placeholder="Filter by composer name" value={term} onChange={(event) => setTerm(event.currentTarget.value)} />{filteredComposers.map((item) => <Choice key={item._id} title={composerName(item.name, item.sortName)} onClick={() => {setComposer(item); go("work")}} />)}<Button text="+ Add a new composer" mode="ghost" onClick={() => setAddingComposer(true)} />{composer && <Button text="Continue with selected composer" tone="primary" onClick={() => go("work")} />}</>}</Stack>}
    {step === "work" && <Stack space={4}><Text size={2} weight="semibold">Create a new work by {composer?.name}</Text><Field label="Work title" required placeholder="Sonata no. 2 in A minor" value={workDraft.title} onChange={(title) => setWorkDraft({...workDraft, title})} /><Field label="Subtitle" value={workDraft.subtitle} onChange={(subtitle) => setWorkDraft({...workDraft, subtitle})} /><Text size={2} weight="semibold">Movements (optional)</Text><MovementEditor movements={movements} firstPlaceholder="Grave" onChange={setMovements} /><Field label="Catalog number" placeholder="BWV 1003" value={workDraft.catalogNumber} onChange={(catalogNumber) => setWorkDraft({...workDraft, catalogNumber})} /><Field label="Arranged by" value={workDraft.arrangedBy} onChange={(arrangedBy) => setWorkDraft({...workDraft, arrangedBy})} /><Field label="Year composed" type="number" placeholder="1720" value={workDraft.yearComposed} onChange={(value) => setWorkDraft({...workDraft, yearComposed: value ? Number(value) : undefined})} /><Field label="Instrumentation" placeholder="Solo Violin" value={workDraft.instrumentation} onChange={(instrumentation) => setWorkDraft({...workDraft, instrumentation})} /><Button text="Continue to upload files" tone="primary" disabled={!workDraft.title.trim()} onClick={prepareUploads} /></Stack>}
    {step === "upload" && <Stack space={4}>{multiple && <Flex gap={3} wrap="wrap"><Button text="Upload each movement separately" mode={effectiveMode === "individual" ? "default" : "ghost"} disabled={busy} onClick={() => setUploadMode("individual")} /><Button text="Upload all movements in one recording" mode={effectiveMode === "whole" ? "default" : "ghost"} disabled={busy} onClick={() => setUploadMode("whole")} /></Flex>}{media.map((item, index) => <Card key={index} padding={4} tone="transparent"><Stack space={3}><Text size={2} weight="semibold">{item.title}</Text><MediaFields draft={item} sanityToken={client.config().token} onBusyChange={(value) => setUploadStates((current) => ({...current, [index]: value}))} onChange={(next) => setMedia((previous) => previous.map((current, currentIndex) => currentIndex === index ? next : current))} /></Stack></Card>)}<Text size={2} weight="semibold">Recording details</Text><Field label="Artist" required value={artist} onChange={setArtist} /><Grid columns={2} gap={3}><Field label="Release year" type="number" value={yearReleased} onChange={(value) => setYearReleased(value ? Number(value) : undefined)} /></Grid>{!mediaReady && <Text size={1} muted>Upload a full recording for each item before continuing.</Text>}<Button text="Continue to cover art" tone="primary" disabled={busy || !artist.trim() || !mediaReady} onClick={() => go("cover")} /></Stack>}
    {step === "cover" && <Stack space={4}><Text>Choose an optional image to display with this recording.</Text><Text size={1} muted>If this work is part of an album, you can choose cover art for the entire album under Manage music: create an album or use the pencil icon to edit an existing album.</Text><CoverArtField selected={Boolean(coverArt)} disabled={artUploading} onSelected={uploadCoverArt} /><Button text="Continue to sale options" tone="primary" disabled={busy} onClick={() => go("sale-question")} /></Stack>}
    {step === "sale-question" && <Stack space={4}><Text>Would you like to make this music available for purchase?</Text><Choice title="Set up for sale" description="Choose what to sell and set prices." disabled={busy} onClick={beginSale} /><Choice title={saving ? "Saving…" : "Save for later"} description="Save the music without listing it for sale." disabled={busy} onClick={() => void finish(false)} /></Stack>}
    {step === "sale" && <Stack space={4}><Text>Select the music you would like to list.</Text>{(["work", "recording"] as const).map((kind) => { const targets = saleTargets.filter((target) => target.kind === kind); if (!targets.length) return null; return <Card key={kind} padding={4} border radius={2}><Stack space={4}><Text size={2} weight="semibold">{kind === "work" ? "List full work" : "List individual movements"}</Text><Text size={1} muted>{kind === "work" ? "The full work includes all of its recordings." : "List the full work first to offer movements separately."}</Text>{targets.map((target) => <Card key={target.key} padding={3} tone="transparent"><Stack space={3}><label><input type="checkbox" disabled={kind === "recording" && !selectedSales.includes("work")} checked={selectedSales.includes(target.key)} onChange={() => setSelectedSales(selectedSales.includes(target.key) ? target.key === "work" ? [] : selectedSales.filter((item) => item !== target.key) : [...selectedSales, target.key])} /> {kind === "work" ? workDraft.title : target.label}</label>{selectedSales.includes(target.key) && saleDrafts[target.key] && <SaleForm draft={saleDrafts[target.key]} onChange={(draft) => setSaleDrafts({...saleDrafts, [target.key]: draft})} />}</Stack></Card>)}</Stack></Card>})}<Button text="Save music and create selected listings" tone="primary" loading={saving} disabled={saving || !selectedSales.includes("work") || selectedSales.some((key) => !saleDrafts[key]?.title || !validMusicPrice(saleDrafts[key].price))} onClick={() => void finish(true)} /></Stack>}
    {step === "complete" && <Stack space={4}><Text size={3} weight="semibold">Success — your music has been saved.</Text><Text>{listed ? "Your selected sale listings have also been created." : "It is saved in your uploads and can be listed for sale later."}</Text><Button text="Return to Music Store" tone="primary" onClick={() => createdMusic && onComplete(createdMusic)} /></Stack>}
  </Stack></Card>
}
