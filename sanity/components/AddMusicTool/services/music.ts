import {validMusicPrice, musicPriceMessage} from "@/lib/music-price"
import type {SanityClient} from "sanity"
import type {AlbumDraft, ComposerDraft, RecordingDraft, SaleDraft, WorkDraft} from "../types"

const ref = (id: string) => ({_type: "reference" as const, _ref: id})
const keyedRef = (id: string) => ({...ref(id), _key: crypto.randomUUID()})
const keyedMovements = (movements: WorkDraft["movements"]) => movements.map(({number, title, clientKey}) => ({_key: clientKey || crypto.randomUUID(), number, title}))

export async function searchComposers(client: SanityClient, term: string) {
  return client.fetch<{_id: string; name: string; sortName?: string}[]>(
    `*[_type == "composer" && (name match $term || sortName match $term)] | order(sortName asc, name asc)[0...20]{_id, name, sortName}`,
    {term: `*${term}*`},
  )
}

export async function listComposers(client: SanityClient) {
  return client.fetch<{_id: string; name: string; sortName?: string}[]>(
    `*[_type == "composer"] | order(coalesce(sortName, name) asc){_id, name, sortName}`,
  )
}

export async function searchWorks(client: SanityClient, term: string) {
  return client.fetch<import("../types").Work[]>(
    `*[_type == "work" && (title match $term || catalogNumber match $term)] | order(title asc)[0...20]{_id, title, catalogNumber, movements[]{number, title}, composer->{_id, name, sortName}}`,
    {term: `*${term}*`},
  )
}

export async function listWorks(client: SanityClient) {
  return client.fetch<import("../types").Work[]>(
    `*[_type == "work"] | order(composer->sortName asc, composer->name asc, title asc){_id, title, catalogNumber, movements[]{number, title}, composer->{_id, name, sortName}}`,
  )
}

export async function listAlbumPieces(client: SanityClient) {
  return client.withConfig({perspective: "published", useCdn: false}).fetch<(import("../types").Work & {recordings: {_id: string; title: string; artist?: string; yearReleased?: number; movementNumber?: number}[]})[]>(
    `*[_type == "work"] | order(composer->sortName asc, composer->name asc, title asc){_id, title, catalogNumber, movements[]{number, title}, composer->{_id, name, sortName}, "recordings": *[_type == "recording" && work._ref == ^._id] | order(movementNumber asc, title asc){_id, title, artist, yearReleased, movementNumber}}`,
  )
}

export async function listMusicLibrary(client: SanityClient) {
  return client.fetch<import("../types").MusicLibraryItem[]>(
    `*[_type == "recording"] | order(work->composer->sortName asc, work->composer->name asc, work->title asc, movementNumber asc, title asc){
      _id,
      title,
      artist,
      mediaType,
      yearReleased,
      movementNumber,
      work->{_id, title, composer->{_id, name, sortName}},
      "productTitles": *[_type == "product" && availableForPurchase == true && (references(^._id) || work._ref == ^.work._ref)].title
    } | order(count(productTitles) desc){
      ...,
      "isListed": count(productTitles) > 0
    }`,
  )
}

export async function createComposer(client: SanityClient, draft: ComposerDraft) {
  return client.create({_type: "composer", ...draft, sortName: draft.name})
}

export type LibraryAlbum = {_id: string; title: string; coverUrl?: string; recordingIds: string[]}
export type LibraryProduct = {_id: string; _rev?: string; title: string; price?: number; productKind: string; availableForPurchase?: boolean; albumId?: string | null; workId?: string | null; recordingIds: string[]}
export async function listLibraryDetails(client: SanityClient) {
  return client.fetch<{albums: LibraryAlbum[]; products: LibraryProduct[]}>(`{
    "albums": *[_type == "album"] | order(title asc){_id, title, "coverUrl": coverArt.asset->url, "recordingIds": coalesce(recordings[]._ref, [])},
    "products": *[_type == "product"]{_id, _rev, "title": coalesce(select(productKind == "album" => album->title, productKind == "work" => work->title, productKind == "recording" => recordings[0]->title), title), price, productKind, availableForPurchase, "albumId": album._ref, "workId": work._ref, "recordingIds": coalesce(recordings[]._ref, [])}
  }`)
}
export async function setProductAvailability(client: SanityClient, id: string, available: boolean) {
  return client.patch(id).set({availableForPurchase: available}).commit()
}
export async function unlistProducts(client: SanityClient, products: LibraryProduct[]) {
  if (!products.length) return
  let transaction = client.transaction()
  for (const product of products) {
    transaction = transaction.patch(product._id, (patch) => {
      const guarded = product._rev ? patch.ifRevisionId(product._rev) : patch
      return guarded.set({availableForPurchase: false})
    })
  }
  await transaction.commit()
}

export async function syncSinglePieceListings(client: SanityClient, products: LibraryProduct[], albums: LibraryAlbum[], recordings: import("../types").MusicLibraryItem[]) {
  const albumIds = new Set(albums.flatMap((album) => album.recordingIds))
  let transaction = client.transaction()
  let changes = 0
  for (const product of products) {
    if (product.productKind !== "work" || !product.workId || product.albumId || !product._rev || !product.recordingIds.length) continue
    const candidates = recordings.filter((recording) => recording.work?._id === product.workId && !albumIds.has(recording._id))
    if (candidates.some((recording) => !Number.isFinite(recording.movementNumber)) || new Set(candidates.map((recording) => recording.movementNumber)).size !== candidates.length || product.recordingIds.some((id) => !candidates.some((recording) => recording._id === id))) continue
    const missing = candidates.filter((recording) => !product.recordingIds.includes(recording._id))
    if (!missing.length) continue
    transaction = transaction.patch(product._id, (patch) => patch.ifRevisionId(product._rev!).setIfMissing({recordings: []}).append("recordings", missing.map((recording) => keyedRef(recording._id))))
    changes++
  }
  if (changes) await transaction.commit()
  return changes > 0
}
export async function restoreProductWithChildrenUnlisted(client: SanityClient, product: LibraryProduct, children: LibraryProduct[]) {
  let transaction = client.transaction()
  for (const child of children.filter((entry) => entry._id !== product._id)) {
    transaction = transaction.patch(child._id, (patch) => (child._rev ? patch.ifRevisionId(child._rev) : patch).set({availableForPurchase: false}))
  }
  transaction = transaction.patch(product._id, (patch) => (product._rev ? patch.ifRevisionId(product._rev) : patch).set({availableForPurchase: true}))
  await transaction.commit()
}
export async function albumDependencies(client: SanityClient, id: string) {
  return client.fetch<{album: {_id: string; _rev: string; title: string} | null; draft: boolean; references: {_id: string; _rev: string; _type: string; title?: string; availableForPurchase?: boolean; album?: {_ref?: string}}[]}>(`{
    "album": *[_id == $id][0]{_id,_rev,title},
    "draft": count(*[_id == $draftId]) > 0,
    "references": *[references($id)]{_id,_rev,_type,title,availableForPurchase,album}
  }`, {id, draftId: `drafts.${id}`})
}
export async function deleteAlbum(client: SanityClient, dependencies: Awaited<ReturnType<typeof albumDependencies>>) {
  const {album, references, draft} = dependencies
  if (!album) throw new Error("The album no longer exists.")
  if (draft || references.some((doc) => doc._type !== "product" || doc.album?._ref !== album._id)) throw new Error("This album has a draft or other references. Resolve them in Studio before deleting it.")
  let transaction = client.transaction()
  for (const product of references) transaction = transaction.patch(product._id, (patch) => patch.ifRevisionId(product._rev).unset(["album"]).set({availableForPurchase: false}))
  transaction = transaction.patch(album._id, (patch) => patch.ifRevisionId(album._rev).set({title: album.title})).delete(album._id)
  await transaction.commit()
}
export async function removeFromAlbum(client: SanityClient, albumId: string, recordingIds: string[]) {
  const album = await client.fetch<{_rev: string; recordings: {_key: string; _ref: string; _type: "reference"}[]; products: {title: string}[]} | null>(
    `*[_id == $albumId][0]{_rev, recordings, "products": *[_type == "product" && album._ref == $albumId && availableForPurchase == true]{title}}`, {albumId},
  )
  if (!album) throw new Error("The album could not be found.")
  const remaining = (album.recordings || []).filter((item) => !recordingIds.includes(item._ref))
  if (!remaining.length) throw new Error("An album must contain at least one recording.")
  await saveAlbumChanges(client, {_id: albumId, _rev: album._rev}, {}, [], remaining)
}

export async function createWork(client: SanityClient, draft: WorkDraft) {
  const {composerId, movements, ...fields} = draft
  return client.create({_type: "work", ...fields, composer: ref(composerId), movements: keyedMovements(movements)})
}

export async function updateWorkMovements(client: SanityClient, workId: string, movements: WorkDraft["movements"]) {
  return client.patch(workId).set({movements: keyedMovements(movements)}).commit()
}

export async function createRecording(client: SanityClient, workId: string, draft: RecordingDraft) {
  const listings = await client.withConfig({useCdn: false, perspective: "published"}).fetch<{_id: string; _rev: string}[]>('*[_type == "product" && productKind == "work" && work._ref == $workId && !defined(album._ref)]{_id, _rev}', {workId})
  const recordingId = crypto.randomUUID()
  let transaction = client.transaction().create({_id: recordingId, _type: "recording", ...draft, work: ref(workId)})
  for (const listing of listings) transaction = transaction.patch(listing._id, (patch) => patch.ifRevisionId(listing._rev).setIfMissing({recordings: []}).append("recordings", [keyedRef(recordingId)]))
  await transaction.commit()
  return {_id: recordingId}
}

export async function saveAlbumChanges(client: SanityClient, album: {_id: string; _rev: string}, fields: Record<string, unknown>, unsetFields: string[], recordings: {_type: string; _ref: string; _key: string}[]) {
  const snapshot = await client.withConfig({useCdn: false}).fetch<{products: {_id: string; _rev: string; productKind: string; workId?: string; recordingIds: string[]}[]; recordings: {_id: string; workId?: string}[]}>(`{"products": *[_type == "product" && album._ref == $id]{_id,_rev,productKind,"workId":work._ref,"recordingIds":coalesce(recordings[]._ref,[])}, "recordings": *[_type == "recording" && _id in $ids]{_id,"workId":work._ref}}`, {id: album._id, ids: recordings.map((recording) => recording._ref)})
  const selected = new Set(recordings.map((recording) => recording._ref))
  let transaction = client.transaction().patch(album._id, (patch) => patch.ifRevisionId(album._rev).set({...fields, recordings}).unset(unsetFields))
  for (const product of snapshot.products) {
    if (product.productKind === "album") {
      transaction = transaction.patch(product._id, (patch) => patch.ifRevisionId(product._rev).set({recordings: recordings.map((recording) => ({...recording, _key: crypto.randomUUID()}))}))
    } else if (product.productKind === "work" && product.workId) {
      const workRecordings = recordings.filter((recording) => snapshot.recordings.some((item) => item._id === recording._ref && item.workId === product.workId))
      transaction = transaction.patch(product._id, (patch) => patch.ifRevisionId(product._rev).set(workRecordings.length ? {recordings: workRecordings.map((recording) => ({...recording, _key: crypto.randomUUID()}))} : {availableForPurchase: false}))
    } else if (product.recordingIds.some((id) => !selected.has(id))) {
      transaction = transaction.patch(product._id, (patch) => patch.ifRevisionId(product._rev).set({availableForPurchase: false}))
    }
  }
  await transaction.commit()
}
export async function createRecordings(client: SanityClient, workId: string, movements: WorkDraft["movements"], drafts: RecordingDraft[]) {
  const transaction = client.transaction().patch(workId, {set: {movements: keyedMovements(movements)}})
  for (const draft of drafts) transaction.create({_type: "recording", ...draft, work: ref(workId)})
  const result = await transaction.commit()
  return result.results.filter((entry) => entry.operation === "create").map((entry) => entry.id)
}

/** Stable IDs make retrying an interrupted final save safe within the same workflow. */
export async function saveUploadedMusic(client: SanityClient, input: {composer: {_id: string; name: string}; composerId: string; workId: string; recordingIds: string[]; work: Omit<WorkDraft, "composerId" | "movements">; movements: WorkDraft["movements"]; recordings: RecordingDraft[]}) {
  let transaction = client.transaction()
  if (!input.composer._id) transaction = transaction.createIfNotExists({_id: input.composerId, _type: "composer", name: input.composer.name, sortName: input.composer.name})
  transaction = transaction.createIfNotExists({_id: input.workId, _type: "work", ...input.work, composer: ref(input.composerId), movements: keyedMovements(input.movements)})
  input.recordings.forEach((draft, index) => {
    const stored = {...draft}
    delete stored.fullFile; delete stored.previewFile; delete stored.previewSource; delete stored.movementKey
    transaction = transaction.createIfNotExists({_id: input.recordingIds[index], _type: "recording", ...stored, work: ref(input.workId)})
  })
  await transaction.commit()
  return {workId: input.workId, recordingIds: input.recordingIds}
}

export async function createAlbum(client: SanityClient, draft: AlbumDraft, recordingIds: string[]) {
  return client.create({_type: "album", ...draft, recordings: recordingIds.map(keyedRef)})
}

export async function createRecordingProduct(client: SanityClient, draft: SaleDraft, recordingIds: string[], albumId?: string) {
  validateSale(draft)
  return client.create({_type: "product", ...draft, type: draft.deliveryTypes[0], slug: {_type: "slug", current: toSlug(draft.title)}, productKind: "recording", availableForPurchase: true, ...(albumId ? {album: ref(albumId)} : {}), recordings: recordingIds.map(keyedRef)})
}

export async function createAlbumProduct(client: SanityClient, draft: SaleDraft, albumId: string, recordingIds: string[]) {
  validateSale(draft)
  return client.create({_type: "product", ...draft, type: draft.deliveryTypes[0], slug: {_type: "slug", current: toSlug(draft.title)}, productKind: "album", availableForPurchase: true, album: ref(albumId), recordings: recordingIds.map(keyedRef)})
}

export async function createWorkProduct(client: SanityClient, draft: SaleDraft, workId: string, recordingIds: string[], albumId?: string) {
  validateSale(draft)
  return client.create({_type: "product", ...draft, type: draft.deliveryTypes[0], slug: {_type: "slug", current: toSlug(draft.title)}, productKind: "work", availableForPurchase: true, work: ref(workId), ...(albumId ? {album: ref(albumId)} : {}), recordings: recordingIds.map(keyedRef)})
}

export async function createUploadProducts(client: SanityClient, products: {id: string; kind: "work" | "recording"; draft: SaleDraft; workId: string; recordingIds: string[]}[]) {
  let transaction = client.transaction()
  for (const product of products) {
    validateSale(product.draft)
    transaction = transaction.createIfNotExists({_id: product.id, _type: "product", ...product.draft, type: product.draft.deliveryTypes[0], slug: {_type: "slug", current: toSlug(product.draft.title)}, productKind: product.kind, availableForPurchase: true, ...(product.kind === "work" ? {work: ref(product.workId)} : {}), recordings: product.recordingIds.map(keyedRef)})
  }
  await transaction.commit()
}

function validateSale(draft: SaleDraft) {
  if (!validMusicPrice(draft.price)) throw new Error(musicPriceMessage)
}

export async function listProductsForManagement(client: SanityClient) {
  return client.fetch<{_id: string; title: string; productKind: string; availableForPurchase?: boolean}[]>(
    `*[_type == "product"] | order(title asc){_id, title, productKind, availableForPurchase}`,
  )
}

export async function deleteProduct(client: SanityClient, productId: string) {
  return client.delete(productId)
}

export async function recordingDependencies(client: SanityClient, recordingId: string) {
  return client.fetch<{albums: {_id: string; _rev: string; title: string; recordings: {_key: string; _ref: string}[]}[]; products: {_id: string; _rev: string; title: string; productKind?: string; album?: {_ref: string}; availableForPurchase?: boolean; recordings: {_key: string; _ref: string}[]}[]}>(
    `{ "albums": *[_type == "album" && references($recordingId)]{_id, _rev, title, recordings}, "products": *[_type == "product" && references($recordingId)]{_id, _rev, title, productKind, album, availableForPurchase, recordings} }`,
    {recordingId},
  )
}
export async function deleteRecording(client: SanityClient, recordingId: string, dependencies: Awaited<ReturnType<typeof recordingDependencies>>) {
  const lastMovements = dependencies.products.filter((product) => product.productKind === "work" && (product.recordings || []).filter((item) => item._ref !== recordingId).length === 1).map((product) => ({recordingId: product.recordings.find((item) => item._ref !== recordingId)!._ref, albumId: product.album?._ref || ""}))
  const siblings = lastMovements.length ? await client.withConfig({useCdn: false, perspective: "published"}).fetch<{_id: string; _rev: string; album?: {_ref: string}; recordings: {_ref: string}[]}[]>('*[_type == "product" && productKind == "recording" && references($ids)]{_id,_rev,album,recordings}', {ids: lastMovements.map((item) => item.recordingId)}) : []
  let transaction = client.transaction()
  for (const album of dependencies.albums) transaction = transaction.patch(album._id, (patch) => patch.ifRevisionId(album._rev).set({recordings: (album.recordings || []).filter((item) => item._ref !== recordingId)}))
  for (const product of dependencies.products) {
    const remaining = (product.recordings || []).filter((item) => item._ref !== recordingId)
    transaction = transaction.patch(product._id, (patch) => patch.ifRevisionId(product._rev).set({recordings: remaining, ...((product.productKind === "recording" || !remaining.length) ? {availableForPurchase: false} : {})}))
  }
  const alreadyPatched = new Set(dependencies.products.map((product) => product._id))
  for (const sibling of siblings) if (!alreadyPatched.has(sibling._id) && lastMovements.some((item) => (sibling.album?._ref || "") === item.albumId && sibling.recordings.some((recording) => recording._ref === item.recordingId))) transaction = transaction.patch(sibling._id, (patch) => patch.ifRevisionId(sibling._rev).set({availableForPurchase: false}))
  return transaction.delete(recordingId).commit()
}

type PieceDeleteDoc = {_id: string; _rev: string; _type: string; title?: string; work?: {_ref?: string}; recordings?: {_key: string; _ref: string}[]}
export async function pieceDependencies(client: SanityClient, workId: string) {
  const raw = client.withConfig({perspective: "raw", useCdn: false})
  const documents = await raw.fetch<PieceDeleteDoc[]>('*[(_type == "work" && _id in $workIds) || (_type == "recording" && work._ref == $workId)]{_id,_rev,_type,title,work,recordings}', {workId, workIds: [workId, `drafts.${workId}`]})
  const recordingIds = documents.filter((doc) => doc._type === "recording").map((doc) => doc._id.replace(/^drafts\./, ""))
  const ids = [...new Set([workId, ...recordingIds])]
  const references = await raw.fetch<PieceDeleteDoc[]>('*[references($ids)]{_id,_rev,_type,title,work,recordings}', {ids})
  return {documents, references, recordingIds}
}

export async function deletePiece(client: SanityClient, workId: string, dependencies: Awaited<ReturnType<typeof pieceDependencies>>) {
  const {documents, references, recordingIds} = dependencies
  if (!documents.some((doc) => doc._type === "work" && doc._id === workId)) throw new Error("This piece could not be found.")
  const ownIds = new Set(documents.map((doc) => doc._id))
  const external = references.filter((doc) => !ownIds.has(doc._id))
  if (external.some((doc) => doc._type === "album")) throw new Error("This piece contains recordings in an album. Remove them from the album before deleting the piece.")
  if (external.some((doc) => doc._type !== "product")) throw new Error("Other content references this piece or its recordings. Remove those references before deleting it.")
  const recordingSet = new Set(recordingIds)
  let transaction = client.transaction()
  for (const product of external) transaction = transaction.patch(product._id, (patch) => {
    let next = patch.ifRevisionId(product._rev).set({availableForPurchase: false, recordings: (product.recordings || []).filter((recording) => !recordingSet.has(recording._ref))})
    if (product.work?._ref === workId) next = next.unset(["work"])
    return next
  })
  for (const doc of documents) transaction = transaction.patch(doc._id, (patch) => patch.ifRevisionId(doc._rev).set({_type: doc._type})).delete(doc._id)
  await transaction.commit()
}

export type SaleCandidate = {_id: string; _type: "recording" | "album"; title: string; artist?: string; yearReleased?: number; recordingIds: string[]}

export async function listSaleCandidates(client: SanityClient) {
  return client.fetch<SaleCandidate[]>(
    `*[_type in ["recording", "album"]] | order(title asc){_id, _type, title, artist, yearReleased, "recordingIds": select(_type == "album" => recordings[]._ref, [_id])}`,
  )
}

function toSlug(title: string) {
  return title.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
}
