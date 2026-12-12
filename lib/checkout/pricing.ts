import type {Product} from "@/types/product"

export type PriceLine = {id: string; title: string; originalCents: number; discountCents: number; amountCents: number; sharedRecordings: number}
export type PriceQuote = {lines: PriceLine[]; subtotalCents: number; discountCents: number; totalCents: number}

/** Products must be in cart order. Discounts apply only to album-to-album overlap. */
export function calculatePriceQuote(products: Product[]): PriceQuote {
  const previousAlbums = new Set<string>()
  const seenNonAlbums = new Set<string>()
  const lines: PriceLine[] = []
  for (const product of products) {
    const recordingIds = [...new Set(product.recordings.map((recording) => recording._id))]
    if (!recordingIds.length) throw new Error("An item has no recordings. Please contact us for assistance.")
    const cents = Math.round(product.price * 100)
    if (product.productKind === "album") {
      if (recordingIds.some((id) => seenNonAlbums.has(id))) throw new Error("Your cart contains an album and a separate item with the same recordings. Please remove the separate item.")
      const shared = recordingIds.filter((id) => previousAlbums.has(id)).length
      const discountCents = Math.round(cents * shared / recordingIds.length)
      lines.push({id: product._id, title: product.title, originalCents: cents, discountCents, amountCents: cents - discountCents, sharedRecordings: shared})
      recordingIds.forEach((id) => previousAlbums.add(id))
    } else {
      if (recordingIds.some((id) => previousAlbums.has(id) || seenNonAlbums.has(id))) throw new Error("Your cart contains overlapping recordings. Please choose either the album, complete piece, or individual recording.")
      recordingIds.forEach((id) => seenNonAlbums.add(id))
      lines.push({id: product._id, title: product.title, originalCents: cents, discountCents: 0, amountCents: cents, sharedRecordings: 0})
    }
  }
  const subtotalCents = lines.reduce((total, item) => total + item.originalCents, 0)
  const discountCents = lines.reduce((total, item) => total + item.discountCents, 0)
  return {lines, subtotalCents, discountCents, totalCents: subtotalCents - discountCents}
}
