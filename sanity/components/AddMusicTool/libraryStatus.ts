import type {LibraryAlbum, LibraryProduct} from "./services/music"

export type ListingTarget = {kind: "album" | "work" | "recording"; id: string; recordingIds: string[]; albumId?: string | null}

export function matchesListing(product: LibraryProduct, target: ListingTarget) {
  if (product.productKind !== target.kind) return false
  if (target.kind === "album") return product.albumId === target.id && sameRecordings(product.recordingIds, target.recordingIds)
  if ((product.albumId || undefined) !== (target.albumId || undefined)) return false
  if (target.kind === "work") return product.workId === target.id
  return sameRecordings(product.recordingIds, target.recordingIds)
}

function sameRecordings(a: string[] = [], b: string[]) { return a.length === b.length && a.every((id) => b.includes(id)) }

export function recordingIsListed(id: string, products: LibraryProduct[]) {
  return products.some((product) => product.availableForPurchase && product.recordingIds.includes(id))
}

export function recordingIsSoldIndividually(id: string, products: LibraryProduct[]) {
  return products.some((product) => product.availableForPurchase && (product.productKind === "work" || product.productKind === "recording") && product.recordingIds.includes(id))
}

export function listingAppearsInTab(target: ListingTarget, products: LibraryProduct[], tab: "listed" | "unlisted") {
  const listed = products.some((product) => product.availableForPurchase && matchesListing(product, target))
  return listed === (tab === "listed")
}

export function movementAppearsInTab(target: ListingTarget, parentListed: boolean, products: LibraryProduct[], tab: "listed" | "unlisted") {
  return (tab === "listed" && parentListed) || listingAppearsInTab(target, products, tab)
}

export function listingParentAvailable(target: ListingTarget, products: LibraryProduct[], workId?: string) {
  if (target.kind === "album") return true
  if (target.albumId && !products.some((p) => p.productKind === "album" && p.albumId === target.albumId && p.availableForPurchase)) return false
  if (target.kind === "work") return true
  return Boolean(workId && products.some((p) => p.productKind === "work" && p.workId === workId && (p.albumId || undefined) === (target.albumId || undefined) && p.availableForPurchase && p.recordingIds.length > 1 && target.recordingIds.every((id) => p.recordingIds.includes(id))))
}

export function listingsToUnlist(target: ListingTarget, products: LibraryProduct[]) {
  const recordingIds = new Set(target.recordingIds)
  return products.filter((product) => {
    if (!product.availableForPurchase) return false
    if (target.kind === "album") return product.albumId === target.id
    if ((product.albumId || undefined) !== (target.albumId || undefined)) return false
    if (target.kind === "recording") return matchesListing(product, target)
    if (product.productKind === "work") return product.workId === target.id && product.recordingIds.length > 0 && product.recordingIds.every((id) => recordingIds.has(id))
    return product.productKind === "recording" && product.recordingIds.length > 0 && product.recordingIds.every((id) => recordingIds.has(id))
  })
}

export function albumAppearsInTab(album: LibraryAlbum, products: LibraryProduct[], tab: "listed" | "unlisted") {
  const albumListed = products.some((product) => product.productKind === "album" && product.albumId === album._id && product.availableForPurchase)
  return tab === "listed" ? albumListed : !albumListed
}
