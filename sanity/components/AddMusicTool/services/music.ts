import {validMusicPrice, musicPriceMessage} from "@/lib/music-price"
import type {SanityClient} from "sanity"
import type {AlbumDraft, ComposerDraft, RecordingDraft, SaleDraft, WorkDraft} from "../types"

const ref = (id: string) => ({_type: "reference" as const, _ref: id})
const keyedRef = (id: string) => ({...ref(id), _key: crypto.randomUUID()})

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
  return client.fetch<(import("../types").Work & {recordings: {_id: string; title: string; artist?: string; yearReleased?: number; movementNumber?: number}[]})[]>(
    `*[_type == "work"] | order(composer->sortName asc, composer->name asc, title asc){_id, title, catalogNumber, movements[]{number, title}, composer->{_id, name, sortName}, "recordings": *[_type == "recording" && work._ref == ^._id] | order(movementNumber asc, title asc){_id, title, artist, yearReleased, movementNumber}}`,
  )
}

export async function listMusicLibrary(client: SanityClient) {
  return client.fetch<import("../types").MusicLibraryItem[]>(
    `*[_type == "recording"] | order(work->composer->sortName asc, work->composer->name asc, work->title asc, movementNumber asc, title asc){
      _id,
      title,
      artist,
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

export type LibraryAlbum = {_id: string; title: string; recordingIds: string[]}
export type LibraryProduct = {_id: string; title: string; price?: number; productKind: string; availableForPurchase?: boolean; albumId?: string; workId?: string; recordingIds: string[]}
export async function listLibraryDetails(client: SanityClient) {
  return client.fetch<{albums: LibraryAlbum[]; products: LibraryProduct[]}>(`{
    "albums": *[_type == "album"] | order(title asc){_id, title, "recordingIds": coalesce(recordings[]._ref, [])},
    "products": *[_type == "product"]{_id, title, price, productKind, availableForPurchase, "albumId": album._ref, "workId": work._ref, "recordingIds": coalesce(recordings[]._ref, [])}
  }`)
}
export async function setProductAvailability(client: SanityClient, id: string, available: boolean) {
  return client.patch(id).set({availableForPurchase: available}).commit()
}
export async function removeFromAlbum(client: SanityClient, albumId: string, recordingIds: string[]) {
  const album = await client.fetch<{_rev: string; recordings: {_key: string; _ref: string; _type: "reference"}[]; products: {title: string}[]} | null>(
    `*[_id == $albumId][0]{_rev, recordings, "products": *[_type == "product" && album._ref == $albumId && availableForPurchase == true]{title}}`, {albumId},
  )
  if (!album) throw new Error("The album could not be found.")
  if (album.products.length) throw new Error("Unlist the album before changing its contents, so customers cannot purchase an outdated listing.")
  const remaining = (album.recordings || []).filter((item) => !recordingIds.includes(item._ref))
  if (!remaining.length) throw new Error("An album must contain at least one recording.")
  await client.patch(albumId).ifRevisionId(album._rev).set({recordings: remaining}).commit()
}

export async function createWork(client: SanityClient, draft: WorkDraft) {
  const {composerId, movements, ...fields} = draft
  return client.create({_type: "work", ...fields, composer: ref(composerId), movements})
}

export async function updateWorkMovements(client: SanityClient, workId: string, movements: WorkDraft["movements"]) {
  return client.patch(workId).set({movements}).commit()
}

export async function createRecording(client: SanityClient, workId: string, draft: RecordingDraft) {
  return client.create({_type: "recording", ...draft, work: ref(workId)})
}
export async function createRecordings(client: SanityClient, workId: string, movements: WorkDraft["movements"], drafts: RecordingDraft[]) {
  const transaction = client.transaction().patch(workId, {set: {movements}})
  for (const draft of drafts) transaction.create({_type: "recording", ...draft, work: ref(workId)})
  const result = await transaction.commit()
  return result.results.filter((entry) => entry.operation === "create").map((entry) => entry.id)
}

export async function createAlbum(client: SanityClient, draft: AlbumDraft, recordingIds: string[]) {
  return client.create({_type: "album", ...draft, recordings: recordingIds.map(keyedRef)})
}

export async function createRecordingProduct(client: SanityClient, draft: SaleDraft, recordingIds: string[]) {
  validateSale(draft)
  return client.create({_type: "product", ...draft, type: draft.deliveryTypes[0], slug: {_type: "slug", current: toSlug(draft.title)}, productKind: "recording", availableForPurchase: true, recordings: recordingIds.map(keyedRef)})
}

export async function createAlbumProduct(client: SanityClient, draft: SaleDraft, albumId: string, recordingIds: string[]) {
  validateSale(draft)
  return client.create({_type: "product", ...draft, type: draft.deliveryTypes[0], slug: {_type: "slug", current: toSlug(draft.title)}, productKind: "album", availableForPurchase: true, album: ref(albumId), recordings: recordingIds.map(keyedRef)})
}

export async function createWorkProduct(client: SanityClient, draft: SaleDraft, workId: string, recordingIds: string[]) {
  validateSale(draft)
  return client.create({_type: "product", ...draft, type: draft.deliveryTypes[0], slug: {_type: "slug", current: toSlug(draft.title)}, productKind: "work", availableForPurchase: true, work: ref(workId), recordings: recordingIds.map(keyedRef)})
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
  return client.fetch<{albums: {_id: string; _rev: string; title: string; recordings: {_key: string; _ref: string}[]}[]; products: {_id: string; _rev: string; title: string; availableForPurchase?: boolean; recordings: {_key: string; _ref: string}[]}[]}>(
    `{ "albums": *[_type == "album" && references($recordingId)]{_id, _rev, title, recordings}, "products": *[_type == "product" && references($recordingId)]{_id, _rev, title, availableForPurchase, recordings} }`,
    {recordingId},
  )
}
export async function deleteRecording(client: SanityClient, recordingId: string, dependencies: Awaited<ReturnType<typeof recordingDependencies>>) {
  let transaction = client.transaction()
  for (const album of dependencies.albums) transaction = transaction.patch(album._id, (patch) => patch.ifRevisionId(album._rev).set({recordings: (album.recordings || []).filter((item) => item._ref !== recordingId)}))
  for (const product of dependencies.products) transaction = transaction.patch(product._id, (patch) => patch.ifRevisionId(product._rev).set({availableForPurchase: false, recordings: (product.recordings || []).filter((item) => item._ref !== recordingId)}))
  return transaction.delete(recordingId).commit()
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
