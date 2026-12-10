import {validMusicPrice, musicPriceMessage} from "@/lib/music-price"
import {useCallback, useEffect, useState} from "react"
import {Button, Card, Flex, Stack, Text, TextInput} from "@sanity/ui"
import {EditIcon, TrashIcon} from "@sanity/icons"
import {useClient} from "sanity"
import {IntentLink} from "sanity/router"
import {apiVersion} from "../../env"
import {SaleForm} from "./components"
import {createAlbumProduct, createRecordingProduct, createWorkProduct, deleteRecording, listLibraryDetails, listMusicLibrary, recordingDependencies, removeFromAlbum, setProductAvailability, type LibraryAlbum, type LibraryProduct} from "./services/music"
import type {MusicLibraryItem, SaleDraft} from "./types"

type Target = {kind: "album" | "work" | "recording"; id: string; title: string; recordingIds: string[]}

export default function MusicLibrary({onBack}: {onBack: () => void}) {
  const client = useClient({apiVersion})
  const [items, setItems] = useState<MusicLibraryItem[]>([])
  const [albums, setAlbums] = useState<LibraryAlbum[]>([])
  const [products, setProducts] = useState<LibraryProduct[]>([])
  const [filter, setFilter] = useState<"listed" | "unlisted">("listed")
  const [term, setTerm] = useState("")
  const [target, setTarget] = useState<Target | null>(null)
  const [choosing, setChoosing] = useState<Target | null>(null)
  const [editing, setEditing] = useState<LibraryProduct | null>(null)
  const [sale, setSale] = useState<SaleDraft>({title: "", price: 0, deliveryTypes: ["digitalDownload"]})
  const [bulk, setBulk] = useState<{target: Target; draft: SaleDraft; selected: boolean}[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => { const [recordings, details] = await Promise.all([listMusicLibrary(client), listLibraryDetails(client)]); setItems(recordings); setAlbums(details.albums); setProducts(details.products) }, [client])
  useEffect(() => { let active = true; void Promise.all([listMusicLibrary(client), listLibraryDetails(client)]).then(([recordings, details]) => { if (active) { setItems(recordings); setAlbums(details.albums); setProducts(details.products) } }).catch(() => { if (active) setError("Your music could not be loaded.") }); return () => { active = false } }, [client])
  const listing = (t: Target) => products.find((p) => p.availableForPurchase && p.productKind === t.kind && (t.kind === "album" ? p.albumId === t.id && sameIds(p.recordingIds, t.recordingIds) : t.kind === "work" ? p.workId === t.id && sameIds(p.recordingIds, t.recordingIds) : sameIds(p.recordingIds, t.recordingIds)))
  const coverage = (id: string) => products.filter((product) => product.availableForPurchase && product.recordingIds.includes(id))
  const matches = (item: MusicLibraryItem) => [item.title, item.work?.title, item.work?.composer?.name].some((value) => value?.toLocaleLowerCase().includes(term.trim().toLocaleLowerCase()))
  const toggle = async (t: Target) => {
    const existing = listing(t)
    if (!existing) { if (t.kind !== "album" && albums.some((album) => t.recordingIds.some((id) => album.recordingIds.includes(id)))) { setChoosing(t); return } setTarget(t); setSale({title: t.title, price: 0, deliveryTypes: ["digitalDownload"]}); return }
    if (!window.confirm(`Unlist “${existing.title}”? Other listings and uploaded music will remain.`)) return
    setBusy(true); setError(null)
    try { await setProductAvailability(client, existing._id, false); await load() } catch { setError("The listing could not be updated.") } finally { setBusy(false) }
  }
  const save = async () => {
    if (!target || !sale.title.trim()) return
    setBusy(true); setError(null)
    try {
      const current = await listLibraryDetails(client)
      const exists = current.products.some((p) => p.availableForPurchase && p.productKind === target.kind && (target.kind === "album" ? p.albumId === target.id && sameIds(p.recordingIds, target.recordingIds) : target.kind === "work" ? p.workId === target.id && sameIds(p.recordingIds, target.recordingIds) : sameIds(p.recordingIds, target.recordingIds)))
      if (exists) { setTarget(null); await load(); setError("This item is already listed for sale."); return }
      if (target.kind === "album") await createAlbumProduct(client, sale, target.id, target.recordingIds)
      else if (target.kind === "work") await createWorkProduct(client, sale, target.id, target.recordingIds)
      else await createRecordingProduct(client, sale, target.recordingIds)
      setTarget(null); await load()
    } catch { setError("The listing could not be created.") } finally { setBusy(false) }
  }
  const remove = async (item: MusicLibraryItem) => {
    setBusy(true); setError(null)
    try { const deps = await recordingDependencies(client, item._id); if (deps.products.some((product) => product.availableForPurchase) && !window.confirm("This item is listed for sale on your website. Are you sure you want to delete it?")) return; if (!window.confirm(`Permanently delete “${item.title}”? It will be removed from ${deps.albums.length} album(s), and ${deps.products.length} related product(s) will be unlisted and lose this recording. Previous purchases may no longer deliver this recording. This cannot be undone.`)) return; await deleteRecording(client, item._id, deps); await load() } catch (e) { setError(e instanceof Error ? e.message : "The recording could not be deleted.") } finally { setBusy(false) }
  }
  const action = (t: Target) => <Button text={listing(t) ? "Unlist for sale" : "List for sale"} mode="ghost" disabled={busy || !t.recordingIds.length} onClick={() => void toggle(t)} />
  const unlistProduct = async (product: LibraryProduct) => {
    if (!window.confirm(`Unlist “${product.title}”? Other listings and uploaded music will remain.`)) return
    setBusy(true); setError(null)
    try { await setProductAvailability(client, product._id, false); await load() } catch { setError("The listing could not be updated.") } finally { setBusy(false) }
  }
  const saveEdit = async () => {
    if (!editing || !editing.title.trim() || !validMusicPrice(Number(editing.price))) return
    setBusy(true); setError(null)
    try { await client.patch(editing._id).set({title: editing.title.trim(), price: editing.price}).commit(); setEditing(null); await load() } catch { setError("The listing could not be updated.") } finally { setBusy(false) }
  }
  const restore = async (product: LibraryProduct) => {
    if (!validMusicPrice(Number(product.price)) || !product.recordingIds.length || product.recordingIds.some((id) => !items.some((item) => item._id === id))) { setError("This listing needs a valid price and recordings before it can be restored."); return }
    const duplicate = products.some((p) => p._id !== product._id && p.availableForPurchase && p.productKind === product.productKind && p.albumId === product.albumId && p.workId === product.workId && sameIds(p.recordingIds, product.recordingIds))
    if (duplicate) { setError("An equivalent listing is already for sale."); return }
    setBusy(true); setError(null)
    try { await setProductAvailability(client, product._id, true); await load() } catch { setError("The listing could not be restored.") } finally { setBusy(false) }
  }
  const startBulk = (targets: Target[]) => {
    setTarget(null)
    setBulk(targets.filter((item) => item.recordingIds.length && !listing(item)).map((item) => ({target: item, selected: true, draft: {title: item.title, price: 0, deliveryTypes: ["digitalDownload"]}})))
    if (!targets.some((item) => item.recordingIds.length && !listing(item))) setError("These items already have individual listings.")
  }
  const saveBulk = async () => {
    const selected = bulk.filter((item) => item.selected)
    if (!selected.length) return
    setBusy(true); setError(null)
    try {
      const current = await listLibraryDetails(client)
      for (const entry of selected) {
        const exists = current.products.some((p) => p.availableForPurchase && p.productKind === entry.target.kind && (entry.target.kind === "work" ? p.workId === entry.target.id && sameIds(p.recordingIds, entry.target.recordingIds) : sameIds(p.recordingIds, entry.target.recordingIds)))
        if (exists) continue
        if (entry.target.kind === "work") await createWorkProduct(client, entry.draft, entry.target.id, entry.target.recordingIds)
        else await createRecordingProduct(client, entry.draft, entry.target.recordingIds)
      }
      setBulk([]); await load()
    } catch { await load(); setBulk([]); setError("Some listings may have been created. Review the library before trying again.") } finally { setBusy(false) }
  }
  const removeAlbumItems = async (album: LibraryAlbum, ids: string[], title: string) => {
    if (!window.confirm(`Remove “${title}” from “${album.title}”? The uploaded music will remain.`)) return
    setBusy(true); setError(null)
    try { await removeFromAlbum(client, album._id, ids); await load() } catch (e) { setError(e instanceof Error ? e.message : "The album could not be updated.") } finally { setBusy(false) }
  }
  const recordings = (source: MusicLibraryItem[], album?: LibraryAlbum) => {
    const works = new Map<string, MusicLibraryItem[]>()
    source.forEach((item) => { const id = item.work?._id || item._id; works.set(id, [...(works.get(id) || []), item]) })
    return Array.from(works.entries()).map(([id, group]) => {
      const all = items.filter((item) => item.work?._id === id && source.some((candidate) => candidate._id === item._id))
      const work: Target = {kind: "work", id, title: group[0].work?.title || group[0].title, recordingIds: all.map((item) => item._id)}
      const visible = group.filter((item) => matches(item) && Boolean(coverage(item._id).length) === (filter === "listed"))
      const workVisible = group.some((item) => matches(item) && Boolean(coverage(item._id).length) === (filter === "listed"))
      if (!visible.length && !workVisible) return null
      return <Card key={id} padding={4} tone="transparent"><Stack space={3}><Flex justify="space-between" align="center" gap={3}><Stack space={2}><Text weight="semibold">{work.title}</Text><Text size={1} muted>{group[0].work?.composer?.name || "Unknown composer"}</Text></Stack><Flex gap={2}>{action(work)}{album && <Button text="Remove from album" mode="bleed" disabled={busy} onClick={() => void removeAlbumItems(album, work.recordingIds, work.title)} />}</Flex></Flex>{group.length > 1 && <Button text="Sell movements individually" mode="ghost" disabled={busy} onClick={() => startBulk(group.map((item) => ({kind: "recording", id: item._id, title: `${work.title} — ${item.title}`, recordingIds: [item._id]})))} />}{visible.map((item) => { const t: Target = {kind: "recording", id: item._id, title: item.title, recordingIds: [item._id]}; return <Flex key={item._id} justify="space-between" gap={3} align="center" wrap="wrap"><Stack space={2}><Text>{item.title}</Text><Text size={1} muted>{[item.artist, item.yearReleased].filter(Boolean).join(" — ")}</Text></Stack><Flex gap={2} wrap="wrap">{action(t)}{album && <Button text="Remove from album" mode="bleed" disabled={busy} onClick={() => void removeAlbumItems(album, [item._id], item.title)} />}<Button as={IntentLink} icon={EditIcon} aria-label="Edit recording" mode="ghost" intent="edit" params={{id: item._id, type: "recording"}} /><Button icon={TrashIcon} aria-label="Delete recording" tone="critical" mode="ghost" disabled={busy} onClick={() => void remove(item)} /></Flex></Flex> })}</Stack></Card>
    })
  }
  const albumIds = new Set(albums.flatMap((album) => album.recordingIds))
  return <Card padding={5} radius={2} shadow={1}><Stack space={5}><Flex justify="space-between" align="center"><Text size={3} weight="semibold">Manage music</Text><Button text="Back" mode="bleed" onClick={onBack} /></Flex>
    <Text>Music is listed when it is available individually or included in a listed piece or album. Individual listings can be managed separately.</Text>
    <Flex gap={2}><Button text="Listed for sale" mode={filter === "listed" ? "default" : "ghost"} onClick={() => setFilter("listed")} /><Button text="Not listed for sale" mode={filter === "unlisted" ? "default" : "ghost"} onClick={() => setFilter("unlisted")} /></Flex>
    <TextInput placeholder="Search by movement, piece, or composer" value={term} onChange={(event) => setTerm(event.currentTarget.value)} />
    {error && <Card padding={3} tone="critical"><Text>{error}</Text></Card>}
    {choosing && <Card padding={4} border radius={2}><Stack space={3}><Text weight="semibold">How would you like to sell {choosing.title}?</Text><Button text="Sell individually" onClick={() => {setTarget(choosing); setSale({title: choosing.title, price: 0, deliveryTypes: ["digitalDownload"]}); setChoosing(null)}} />{albums.filter((album) => choosing.recordingIds.some((id) => album.recordingIds.includes(id))).map((album) => <Button key={album._id} text={`Sell as part of ${album.title}`} onClick={() => {const t: Target = {kind: "album", id: album._id, title: album.title, recordingIds: album.recordingIds}; setChoosing(null); if (listing(t)) {setError("This entire album is already listed for sale."); return} setTarget(t); setSale({title: album.title, price: 0, deliveryTypes: ["digitalDownload"]})}} />)}<Button text="Cancel" mode="bleed" onClick={() => setChoosing(null)} /></Stack></Card>}
    {editing && <Card padding={4} border radius={2}><Stack space={3}><Text weight="semibold">Edit listing</Text><TextInput aria-label="Listing title" value={editing.title} onChange={(event) => setEditing({...editing, title: event.currentTarget.value})} /><TextInput aria-label="Price in USD" type="number" value={editing.price ?? 0} onChange={(event) => setEditing({...editing, price: Number(event.currentTarget.value)})} />{!validMusicPrice(Number(editing.price)) && <Text>{musicPriceMessage}</Text>}<Flex gap={2}><Button text="Save listing" tone="primary" disabled={busy || !editing.title.trim() || !validMusicPrice(Number(editing.price))} onClick={() => void saveEdit()} /><Button text="Cancel" mode="ghost" onClick={() => setEditing(null)} /></Flex></Stack></Card>}
    <details><summary>Manage individual sale listings</summary><Stack space={3} paddingTop={3}>{products.map((product) => <Flex key={product._id} justify="space-between" align="center" gap={3} wrap="wrap"><Stack space={2}><Text>{product.title}</Text><Text size={1} muted>{product.availableForPurchase ? "Listed" : "Not listed"} · ${Number(product.price || 0).toFixed(2)}</Text></Stack><Flex gap={2}><Button text="Edit title or price" mode="ghost" disabled={busy} onClick={() => setEditing(product)} />{product.availableForPurchase ? <Button text="Unlist" mode="ghost" disabled={busy} onClick={() => void unlistProduct(product)} /> : <Button text="Restore listing" mode="ghost" disabled={busy} onClick={() => void restore(product)} />}</Flex></Flex>)}</Stack></details>
    {target && <Card padding={4} border radius={2}><Stack space={4}><Text weight="semibold">List {target.kind}: {target.title}</Text><SaleForm draft={sale} onChange={setSale} /><Flex gap={2}><Button text="Create listing" tone="primary" disabled={busy || !sale.title.trim() || !validMusicPrice(sale.price)} loading={busy} onClick={() => void save()} /><Button text="Cancel" mode="ghost" onClick={() => setTarget(null)} /></Flex></Stack></Card>}
    {bulk.length > 0 && <Card padding={4} border radius={2}><Stack space={4}><Text weight="semibold">Create individual listings</Text><Text size={1}>Choose the listings to create and set a price for each. Existing listings are omitted.</Text>{bulk.map((entry, index) => <Card key={`${entry.target.kind}-${entry.target.id}`} padding={3} tone="transparent"><Stack space={3}><label><input type="checkbox" checked={entry.selected} onChange={(event) => { const selected = event.currentTarget.checked; setBulk((current) => current.map((item, i) => i === index ? {...item, selected} : item)) }} /> {entry.target.title}</label>{entry.selected && <SaleForm draft={entry.draft} onChange={(draft) => setBulk((current) => current.map((item, i) => i === index ? {...item, draft} : item))} />}</Stack></Card>)}<Flex gap={2}><Button text="Create selected listings" tone="primary" loading={busy} disabled={busy || !bulk.some((entry) => entry.selected) || bulk.some((entry) => entry.selected && (!entry.draft.title.trim() || !validMusicPrice(entry.draft.price)))} onClick={() => void saveBulk()} /><Button text="Cancel" mode="ghost" disabled={busy} onClick={() => setBulk([])} /></Flex></Stack></Card>}
    {albums.map((album) => { const members = items.filter((item) => album.recordingIds.includes(item._id)); const t: Target = {kind: "album", id: album._id, title: album.title, recordingIds: album.recordingIds}; const albumListings = products.filter((p) => p.availableForPurchase && p.productKind === "album" && p.albumId === album._id); const albumMatch = !term || album.title.toLocaleLowerCase().includes(term.toLocaleLowerCase()) || members.some(matches); if (!albumMatch || (filter === "listed" ? !albumListings.length && !members.some((item) => coverage(item._id).length) : albumListings.length > 0 || (members.length > 0 && !members.some((item) => !coverage(item._id).length)))) return null; const groups = new Map<string, MusicLibraryItem[]>(); members.forEach((item) => { if (item.work?._id) groups.set(item.work._id, [...(groups.get(item.work._id) || []), item]) }); return <Card key={album._id} padding={4} border radius={2}><Stack space={3}><Flex justify="space-between" align="center" gap={3}><Stack space={2}><Text weight="semibold">Album: {album.title}</Text><Text size={1} muted>{albumListings.length ? `${albumListings.length} album listing${albumListings.length === 1 ? "" : "s"} for sale` : album.recordingIds.length ? "Album not listed for sale" : "No recordings in this album"}</Text></Stack>{!listing(t) && <Button text="List entire album for sale" mode="ghost" disabled={busy || !t.recordingIds.length} onClick={() => void toggle(t)} />}</Flex>{albumListings.map((product) => <Flex key={product._id} justify="space-between" align="center" gap={3}><Text size={1}>{product.title} ({product.recordingIds.length} recordings)</Text><Button text="Unlist" mode="ghost" disabled={busy} onClick={() => void unlistProduct(product)} /></Flex>)}<Button text="Sell pieces individually" mode="ghost" disabled={busy || !members.length} onClick={() => startBulk(Array.from(groups, ([id, group]) => ({kind: "work", id, title: group[0].work!.title, recordingIds: group.map((item) => item._id)})))} /><details open={Boolean(term.trim()) || undefined}><summary>View pieces and movements</summary><Stack space={3} paddingTop={4}>{recordings(members, album)}</Stack></details></Stack></Card> })}
    <Text weight="semibold">Music outside albums</Text>{recordings(items.filter((item) => !albumIds.has(item._id)))}
  </Stack></Card>
}

function sameIds(a: string[] = [], b: string[]) { return a.length === b.length && a.every((id) => b.includes(id)) }
