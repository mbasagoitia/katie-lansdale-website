import Image from "next/image"
import {validMusicPrice, musicPriceMessage} from "@/lib/music-price"
import {useCallback, useEffect, useMemo, useRef, useState} from "react"
import {Button, Card, Dialog, Flex, Stack, Text, TextInput} from "@sanity/ui"
import {EditIcon, TrashIcon} from "@sanity/icons"
import {useClient} from "sanity"
import {IntentLink} from "sanity/router"
import {apiVersion} from "../../env"
import {PriceInput, SaleForm} from "./components"
import {albumDependencies, createAlbumProduct, createRecordingProduct, createWorkProduct, deleteAlbum, deletePiece, deleteRecording, listLibraryDetails, listMusicLibrary, pieceDependencies, recordingDependencies, removeFromAlbum, restoreProductWithChildrenUnlisted, setProductAvailability, syncSinglePieceListings, unlistProducts, type LibraryAlbum, type LibraryProduct} from "./services/music"
import type {MusicLibraryItem, SaleDraft} from "./types"
import {albumAppearsInTab, listingAppearsInTab, listingParentAvailable, listingsToUnlist, matchesListing} from "./libraryStatus"
import EditAlbumWorkflow from "./EditAlbumWorkflow"
import styles from "./MusicLibrary.module.css"
import {groupSinglesByMedia} from "./singleSections"

type Target = {kind: "album" | "work" | "recording"; id: string; title: string; recordingIds: string[]; albumId?: string | null}

function effectiveProducts(products: LibraryProduct[], recordings: MusicLibraryItem[]) {
  return products.map((product) => {
    if (!product.availableForPurchase || (product.productKind !== "work" && product.productKind !== "recording")) return product
    const target = {kind: product.productKind, id: product.workId || product.recordingIds[0], recordingIds: product.recordingIds, albumId: product.albumId}
    const workId = recordings.find((recording) => product.recordingIds.includes(recording._id))?.work?._id
    return listingParentAvailable(target as Target, products, workId) ? product : {...product, availableForPurchase: false}
  })
}

export default function MusicLibrary({onBack, onCreateAlbum}: {onBack: () => void; onCreateAlbum: () => void}) {
  const studioClient = useClient({apiVersion})
  const client = useMemo(() => studioClient.withConfig({useCdn: false, perspective: "published"}), [studioClient])
  const [items, setItems] = useState<MusicLibraryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [albums, setAlbums] = useState<LibraryAlbum[]>([])
  const [products, setProducts] = useState<LibraryProduct[]>([])
  const [filter, setFilter] = useState<"listed" | "unlisted">("listed")
  const [category, setCategory] = useState<"albums" | "singles">("albums")
  const [term, setTerm] = useState("")
  const [target, setTarget] = useState<Target | null>(null)
  const [editing, setEditing] = useState<LibraryProduct | null>(null)
  const [editingAlbum, setEditingAlbum] = useState<string | null>(null)
  const [sale, setSale] = useState<SaleDraft>({title: "", price: 0, deliveryTypes: ["digitalDownload"]})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const initialLoad = useRef<Promise<void> | null>(null)
  const load = useCallback(async () => { const [published, initial, drafts] = await Promise.all([listMusicLibrary(client), listLibraryDetails(client), client.withConfig({perspective: "raw"}).fetch<{_id: string; title?: string}[]>('*[_type == "work" && _id in path("drafts.**")]{_id,title}')]); const titles = new Map(drafts.filter((draft) => draft.title).map((draft) => [draft._id.replace(/^drafts\./, ""), draft.title!])); const recordings = published.map((item) => item.work && titles.has(item.work._id) && titles.get(item.work._id) !== item.work.title ? {...item, work: {...item.work, title: titles.get(item.work._id)!, titleDraft: true}} : item); const changed = await syncSinglePieceListings(client, initial.products, initial.albums, recordings); const details = changed ? await listLibraryDetails(client) : initial; setItems(recordings); setAlbums(details.albums); setProducts(effectiveProducts(details.products, recordings)) }, [client])
  useEffect(() => { let active = true; initialLoad.current ||= load(); void initialLoad.current.then(() => {if (active) setLoading(false)}).catch(() => { if (active) {setError("Your music could not be loaded."); setLoading(false)} }); return () => { active = false } }, [load])
  const listing = (t: Target) => products.find((p) => p.availableForPurchase && matchesListing(p, t))
  const coverage = (id: string) => products.filter((product) => product.availableForPurchase && product.recordingIds.includes(id))
  const parentAvailable = (item: Target, entries = products) => listingParentAvailable(item, entries, items.find((recording) => item.recordingIds.includes(recording._id))?.work?._id)
  const missingFromSinglePiece = (item: Target, entries = products) => {
    if (item.kind !== "recording" || item.albumId) return undefined
    const workId = items.find((recording) => item.recordingIds.includes(recording._id))?.work?._id
    return entries.find((product) => product.productKind === "work" && product.workId === workId && !product.albumId && product.availableForPurchase && !item.recordingIds.every((id) => product.recordingIds.includes(id)))
  }
  const includeInSinglePiece = async (item: Target, entries: LibraryProduct[]) => {
    const piece = missingFromSinglePiece(item, entries)
    if (!piece) return entries
    const missingIds = item.recordingIds.filter((id) => !piece.recordingIds.includes(id))
    let patch = client.patch(piece._id)
    if (piece._rev) patch = patch.ifRevisionId(piece._rev)
    await patch.setIfMissing({recordings: []}).append("recordings", missingIds.map((_ref) => ({_type: "reference", _ref, _key: crypto.randomUUID()}))).commit()
    return (await listLibraryDetails(client)).products
  }
  const matches = (item: MusicLibraryItem) => [item.title, item.work?.title, item.work?.composer?.name].some((value) => value?.toLocaleLowerCase().includes(term.trim().toLocaleLowerCase()))
  const toggle = async (t: Target) => {
    const existing = listing(t)
    if (!existing) { setEditing(null); setTarget(t); setSale({title: t.title, price: 0, deliveryTypes: ["digitalDownload"]}); return }
    if (!window.confirm(`Unlist “${existing.title}”? Other listings and uploaded music will remain.`)) return
    setBusy(true); setError(null)
    try { await setProductAvailability(client, existing._id, false); await load() } catch { setError("The listing could not be updated.") } finally { setBusy(false) }
  }
  const save = async () => {
    if (!target || !sale.title.trim()) return
    setBusy(true); setError(null)
    try {
      const current = await listLibraryDetails(client)
      const eligibleProducts = await includeInSinglePiece(target, current.products)
      if (!parentAvailable(target, eligibleProducts)) { setError(target.kind === "work" ? "List the album for sale first." : "List the piece for sale first."); return }
      const exists = eligibleProducts.some((p) => p.availableForPurchase && matchesListing(p, target))
      if (exists) { setTarget(null); await load(); setError("This item is already listed for sale."); return }
      if (target.kind !== "recording") await unlistProducts(client, listingsToUnlist(target, current.products))
      if (target.kind === "album") await createAlbumProduct(client, sale, target.id, target.recordingIds)
      else if (target.kind === "work") await createWorkProduct(client, sale, target.id, target.recordingIds, target.albumId || undefined)
      else await createRecordingProduct(client, sale, target.recordingIds, target.albumId || undefined)
      setTarget(null); await load()
    } catch { setError("The listing could not be created.") } finally { setBusy(false) }
  }
  const remove = async (item: MusicLibraryItem) => {
    setBusy(true); setError(null)
    try { const deps = await recordingDependencies(client, item._id); if (deps.products.some((product) => product.availableForPurchase) && !window.confirm("This item is listed for sale on your website. Are you sure you want to delete it?")) return; if (!window.confirm(`Permanently delete “${item.title}”? It will be removed from ${deps.albums.length} album(s), and ${deps.products.length} related listing(s) will be updated or unlisted. Previous purchases may no longer deliver this recording. This cannot be undone.`)) return; await deleteRecording(client, item._id, deps); await load() } catch (e) { setError(e instanceof Error ? e.message : "The recording could not be deleted.") } finally { setBusy(false) }
  }
  const removePiece = async (item: Target) => {
    setBusy(true); setError(null)
    try {
      const dependencies = await pieceDependencies(client, item.id)
      const count = dependencies.recordingIds.length
      if (!window.confirm(`Permanently delete “${item.title}” and all ${count} recording${count === 1 ? "" : "s"}? Its movements will be deleted and related listings will be unlisted. Previous purchases may no longer deliver these recordings. This cannot be undone.`)) return
      await deletePiece(client, item.id, dependencies)
      await load()
    } catch (cause) {setError(cause instanceof Error ? cause.message : "The piece could not be deleted.")} finally {setBusy(false)}
  }
  const unlistProduct = async (product: LibraryProduct) => {
    if (!window.confirm(`Unlist “${product.title}”? Other listings and uploaded music will remain.`)) return
    setBusy(true); setError(null)
    try { await setProductAvailability(client, product._id, false); await load() } catch { setError("The listing could not be updated.") } finally { setBusy(false) }
  }
  const unlistGroup = async (item: Target) => {
    const children = item.kind === "album" ? "its piece and movement listings" : "its movement listings"
    if (!window.confirm(`Unlist “${item.title}” and ${children}? You can list them again individually.`)) return
    setBusy(true); setError(null)
    try {
      const current = await listLibraryDetails(client)
      await unlistProducts(client, listingsToUnlist(item, current.products))
      await load()
    } catch { setError("The listings could not be updated. Please try again.") } finally { setBusy(false) }
  }
  const saveEdit = async () => {
    if (!editing || !validMusicPrice(Number(editing.price))) return
    setBusy(true); setError(null)
    try { await client.patch(editing._id).set({price: editing.price}).commit(); setEditing(null); await load() } catch { setError("The listing could not be updated.") } finally { setBusy(false) }
  }
  const restore = async (product: LibraryProduct) => {
    const target: Target = {kind: product.productKind as Target["kind"], id: product.workId || product.albumId || product.recordingIds[0], recordingIds: product.recordingIds, albumId: product.albumId, title: product.title}
    const current = await listLibraryDetails(client).catch(() => null)
    if (!current) { setError("The listing could not be updated."); return }
    if (!parentAvailable(target, current.products) && !missingFromSinglePiece(target, current.products)) { setError(target.kind === "work" ? "List the album for sale first." : "List the piece for sale first."); return }
    if (!validMusicPrice(Number(product.price)) || !product.recordingIds.length || product.recordingIds.some((id) => !items.some((item) => item._id === id))) { setError("This listing needs a valid price and recordings before it can be restored."); return }
    const duplicate = products.some((p) => p._id !== product._id && p.availableForPurchase && p.productKind === product.productKind && (p.albumId || undefined) === (product.albumId || undefined) && (p.workId || undefined) === (product.workId || undefined) && sameIds(p.recordingIds, product.recordingIds))
    if (duplicate) { setError("An equivalent listing is already for sale."); return }
    setBusy(true); setError(null)
    try {
      await includeInSinglePiece(target, current.products)
      const fresh = current.products.find((entry) => entry._id === product._id)
      if (!fresh) throw new Error("Listing no longer exists")
      const children = target.kind === "recording" ? [] : listingsToUnlist(target, current.products)
      await restoreProductWithChildrenUnlisted(client, fresh, children)
      await load()
    } catch { setError("The listing could not be restored.") } finally { setBusy(false) }
  }
  const removeAlbumItems = async (album: LibraryAlbum, ids: string[], title: string) => {
    if (!window.confirm(`Remove “${title}” from “${album.title}”? The uploaded music will remain.`)) return
    setBusy(true); setError(null)
    try { await removeFromAlbum(client, album._id, ids); await load() } catch (e) { setError(e instanceof Error ? e.message : "The album could not be updated.") } finally { setBusy(false) }
  }
  const removeAlbum = async (album: LibraryAlbum) => {
    setBusy(true); setError(null)
    try {
      const deps = await albumDependencies(client, album._id)
      const listed = deps.references.filter((item) => item._type === "product" && item.availableForPurchase).length
      if (!window.confirm(`Permanently delete “${album.title}”? ${listed ? `${listed} album listing(s) will be unlisted. ` : ""}The recordings and previous purchase downloads will remain. This cannot be undone.`)) return
      await deleteAlbum(client, deps); await load()
    } catch (cause) {setError(cause instanceof Error ? cause.message : "The album could not be deleted.")} finally {setBusy(false)}
  }
  if (editingAlbum) return <EditAlbumWorkflow albumId={editingAlbum} onBack={() => setEditingAlbum(null)} onSaved={() => {setEditingAlbum(null); void load().catch(() => setError("Your music could not be refreshed."))}} />
  const listingRows = (entries: LibraryProduct[], hideUnlist = false) => entries.map((product) => <Card key={product._id} padding={3} border radius={2}><Flex justify="space-between" align="center" gap={3} wrap="wrap"><Stack space={2}><Text size={1} weight="semibold">{product.title}</Text><Text size={1} muted>{product.availableForPurchase ? "Listed" : "Unlisted"} · ${Number(product.price || 0).toFixed(2)}{product.productKind === "album" ? ` · ${product.recordingIds.length} recordings` : ""}</Text></Stack><Flex gap={2}>{product.availableForPurchase && <Button text="Edit price" mode="ghost" disabled={busy} onClick={() => {setTarget(null); setEditing(product)}} />}{product.availableForPurchase ? !hideUnlist && <Button text="Unlist" mode="ghost" disabled={busy} onClick={() => void unlistProduct(product)} /> : <Button text="List for sale" mode="ghost" disabled={busy} onClick={() => void restore(product)} />}</Flex></Flex></Card>)
  const listingPrices = (entries: LibraryProduct[]) => entries.map((product) => <Text key={product._id} size={1} muted>{product.availableForPurchase ? "Price" : "Previous price"}: ${Number(product.price || 0).toFixed(2)}</Text>)
  const listingEditActions = (entries: LibraryProduct[]) => entries.filter((product) => product.availableForPurchase).map((product) => <Button key={product._id} text="Edit price" mode="ghost" disabled={busy} onClick={() => {setTarget(null); setEditing(product)}} />)
  const listingSaleActions = (entries: LibraryProduct[], item: Target, allowCreate = true) => <>{entries.filter((product) => product.availableForPurchase).map((product) => <Button key={product._id} text={item.kind === "recording" ? "Unlist movement" : "Unlist"} mode="ghost" disabled={busy} onClick={() => void unlistProduct(product)} />)}{allowCreate && !entries.some((product) => product.availableForPurchase) && <Button text="List for sale" mode="ghost" disabled={busy || !item.recordingIds.length || (!parentAvailable(item) && !missingFromSinglePiece(item))} onClick={() => entries[0] ? void restore(entries[0]) : void toggle(item)} />}</>
  const related = (t: Target) => products.filter((p) => t.kind === "album" ? p.productKind === "album" && p.albumId === t.id : matchesListing(p, t))
  const albumIds = new Set(albums.flatMap((album) => album.recordingIds))
  const albumResults = albums.filter((album) => {
    const members = items.filter((item) => album.recordingIds.includes(item._id))
    const matched = !term.trim() || album.title.toLocaleLowerCase().includes(term.trim().toLocaleLowerCase()) || members.some(matches)
    return matched && albumAppearsInTab(album, products, filter)
  })
  const singleItems = items.filter((item) => !albumIds.has(item._id))
  const groupWorks = (source: MusicLibraryItem[]) => {
    const groups = new Map<string, MusicLibraryItem[]>()
    source.forEach((item) => { const id = item.work?._id || item._id; groups.set(id, [...(groups.get(id) || []), item]) })
    return [...groups.entries()]
  }
  const renderWorks = (source: MusicLibraryItem[], album?: LibraryAlbum, albumMatched = false) => groupWorks(source).flatMap(([id, group]) => {
    const allForWork = items.filter((item) => item.work?._id === id || (!item.work && item._id === id))
    const targetIds = (album ? group : allForWork.filter((item) => !albumIds.has(item._id))).map((item) => item._id)
    const work: Target = {kind: "work", id, title: group[0].work?.title || group[0].title, recordingIds: targetIds, albumId: album?._id}
    const allWorkListings = related(work)
    const singleRecording = group.length === 1 && allForWork.length === 1
    const rootTarget: Target = group[0].work ? work : {kind: "recording", id: group[0]._id, title: group[0].title, recordingIds: [group[0]._id]}
    const workInTab = Boolean(album) || listingAppearsInTab(rootTarget, products, filter)
    const workListings = allWorkListings
    const activeInWork = listingsToUnlist(work, products).length > 0
    const visible = group.filter((item) => albumMatched || matches(item))
    if (!workInTab || !visible.length) return []
    const isPartial = album && targetIds.length !== allForWork.length
    return [<Card key={id} padding={3} border radius={2}><details open={Boolean(term.trim()) || undefined}><summary><strong>{work.title}</strong>{group[0].work?.titleDraft ? " (draft title)" : ""} · {group[0].work?.composer?.name || "Unknown composer"} · {group.length} {group.length === 1 ? "recording" : "recordings"}</summary><Stack space={4} paddingTop={4}>
      {listingPrices(workListings)}
      <Flex gap={4} align="center" wrap="wrap"><Flex gap={2} wrap="wrap">{group[0].work && <Button as={IntentLink} text="Edit piece" icon={EditIcon} mode="ghost" intent="edit" params={{id, type: "work"}} />}{listingEditActions(workListings)}</Flex><Flex gap={2} wrap="wrap">{activeInWork && (album || filter === "listed") && <Button text="Unlist piece" mode="ghost" disabled={busy} onClick={() => void unlistGroup(work)} />}{workInTab && !allWorkListings.some((product) => product.availableForPurchase) && Boolean(group[0].work) && listingSaleActions(workListings, work, true)}{album ? <Button text="Remove from album" mode="ghost" disabled={busy} onClick={() => void removeAlbumItems(album, targetIds, work.title)} /> : group[0].work && <Button text="Delete piece" icon={TrashIcon} tone="critical" mode="ghost" disabled={busy} onClick={() => void removePiece(work)} />}</Flex></Flex>
      {isPartial && <Text size={1} muted>Piece listing covers only the recordings in this album.</Text>}
      {allWorkListings.some((product) => product.availableForPurchase && !sameIds(product.recordingIds, targetIds)) && <Text size={1} muted>The piece listing does not include every recording shown here.</Text>}
      {!singleRecording && <Text weight="semibold">Movements</Text>}
      {visible.map((item) => { const t: Target = {kind: "recording", id: item._id, title: item.title, recordingIds: [item._id], albumId: album?._id}; const direct = related(t); const shown = singleRecording ? [] : direct; const included = coverage(item._id).filter((p) => p.productKind !== "recording"); return <Card key={item._id} padding={3} tone="transparent" radius={2}><Stack space={3}><Stack space={2}><Text weight="semibold">{singleRecording ? "Recording" : item.title}</Text>{listingPrices(shown)}{!singleRecording && missingFromSinglePiece(t) && <Text size={1} muted>Listing this movement will also add it to the full piece.</Text>}<Text size={1} muted>{[item.artist, item.yearReleased].filter(Boolean).join(" · ")}</Text>{included.length > 0 && <Text size={1} muted>Included in: {included.map((p) => p.title).join(", ")}</Text>}</Stack><Flex gap={4} align="center" wrap="wrap"><Flex gap={2} wrap="wrap"><Button as={IntentLink} text="Edit recording" icon={EditIcon} mode="ghost" intent="edit" params={{id: item._id, type: "recording"}} />{listingEditActions(shown)}</Flex><Flex gap={2} wrap="wrap">{!singleRecording && listingSaleActions(shown, t)}{album ? <Button text="Remove from album" mode="ghost" disabled={busy} onClick={() => void removeAlbumItems(album, [item._id], item.title)} /> : <Button icon={TrashIcon} aria-label={`Delete recording ${item.title}`} tone="critical" mode="ghost" disabled={busy} onClick={() => void remove(item)} />}</Flex></Flex></Stack></Card> })}
    </Stack></details></Card>]
  })
  const groupedSingles = groupSinglesByMedia(singleItems)
  const singleSections = [
    {label: "Video", results: renderWorks(groupedSingles.video)},
    {label: "Audio", results: renderWorks(groupedSingles.audio)},
    {label: "Other recordings", results: renderWorks(groupedSingles.other)},
  ].filter((section) => section.results.length > 0)
  return <Card padding={5} radius={2} shadow={1}><Stack space={5}>
    <Flex justify="space-between" align="center" gap={3} wrap="wrap"><Text size={3} weight="semibold">Manage music</Text><Flex gap={2}><Button text="Create album" tone="primary" onClick={onCreateAlbum} /><Button text="Back" mode="bleed" onClick={onBack} /></Flex></Flex>
    <Flex gap={2} wrap="wrap"><Button text="Listed for sale" aria-pressed={filter === "listed"} mode={filter === "listed" ? "default" : "ghost"} onClick={() => setFilter("listed")} /><Button text="Not listed for sale" aria-pressed={filter === "unlisted"} mode={filter === "unlisted" ? "default" : "ghost"} onClick={() => setFilter("unlisted")} /></Flex>
    <TextInput aria-label="Search music" placeholder="Search albums, pieces, movements, or composers" value={term} onChange={(event) => setTerm(event.currentTarget.value)} />
    <Flex gap={2}><Button text="Albums" aria-pressed={category === "albums"} mode={category === "albums" ? "default" : "ghost"} onClick={() => setCategory("albums")} /><Button text="Singles" aria-pressed={category === "singles"} mode={category === "singles" ? "default" : "ghost"} onClick={() => setCategory("singles")} /></Flex>
    {error && <Card padding={3} tone="critical"><Text>{error}</Text></Card>}
    {editing && <Dialog id="edit-music-listing" header="Edit price" onClose={() => setEditing(null)} width={1}><Stack space={3} padding={4}><Text weight="semibold">Edit price: {editing.title}</Text><Text size={1} weight="medium">Price (USD) *</Text><PriceInput value={editing.price} onChange={(price) => setEditing({...editing, price})} />{!validMusicPrice(Number(editing.price)) && <Text>{musicPriceMessage}</Text>}<Flex gap={2}><Button text="Save listing" tone="primary" disabled={busy || !validMusicPrice(Number(editing.price))} onClick={() => void saveEdit()} /><Button text="Cancel" mode="ghost" onClick={() => setEditing(null)} /></Flex></Stack></Dialog>}
    {target && <Dialog id="create-music-listing" header="Create listing" onClose={() => setTarget(null)} width={1}><Stack space={4} padding={4}><Text weight="semibold">List {target.kind}: {target.title}</Text><SaleForm draft={sale} onChange={setSale} /><Flex gap={2}><Button text="Create listing" tone="primary" disabled={busy || !sale.title.trim() || !validMusicPrice(sale.price)} loading={busy} onClick={() => void save()} /><Button text="Cancel" mode="ghost" onClick={() => setTarget(null)} /></Flex></Stack></Dialog>}
    {loading ? <Text muted>Loading music…</Text> : category === "albums" ? <Stack space={3}>{albumResults.length === 0 && <Text muted>No albums match this view.</Text>}{albumResults.map((album) => { const members = items.filter((item) => album.recordingIds.includes(item._id)); const t: Target = {kind: "album", id: album._id, title: album.title, recordingIds: album.recordingIds}; const albumProducts = related(t); const active = albumProducts.filter((p) => p.availableForPurchase); const albumMatched = Boolean(term.trim()) && album.title.toLocaleLowerCase().includes(term.trim().toLocaleLowerCase()); return <Card key={album._id} padding={4} border radius={2}><details open={Boolean(term.trim()) || undefined}><summary className={styles.albumSummary}>{album.coverUrl && <Image className={styles.cover} src={album.coverUrl} alt="" width={56} height={56} />}<strong className={styles.albumTitle}>{album.title}</strong></summary><Stack space={4} paddingTop={4}><Flex gap={2} wrap="wrap"><Button text="Edit album / add music" icon={EditIcon} mode="ghost" disabled={busy} onClick={() => setEditingAlbum(album._id)} />{listingsToUnlist(t, products).length > 0 && <Button text="Unlist album" mode="ghost" disabled={busy} onClick={() => void unlistGroup(t)} />}<Button text="Delete album" icon={TrashIcon} tone="critical" mode="ghost" disabled={busy} onClick={() => void removeAlbum(album)} /></Flex><Text weight="semibold">Album listings</Text>{listingRows(albumProducts, true)}{!albumProducts.length && !active.length && !listing(t) && <Flex><Button text="List album for sale" mode="ghost" disabled={busy || !t.recordingIds.length} onClick={() => void toggle(t)} /></Flex>}<Text weight="semibold">Pieces and movements</Text>{renderWorks(members, album, albumMatched)}</Stack></details></Card>})}</Stack> : <Stack space={5}>{singleSections.length ? singleSections.map((section) => <Stack key={section.label} space={3}><Text size={2} weight="semibold">{section.label}</Text>{section.results}</Stack>) : <Text muted>No singles match this view.</Text>}</Stack>}
  </Stack></Card>
}

function sameIds(a: string[] = [], b: string[]) { return a.length === b.length && a.every((id) => b.includes(id)) }
