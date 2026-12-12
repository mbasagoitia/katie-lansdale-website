import "server-only"
import {getProductsByIds} from "@/sanity/data/products"
import {validMusicPrice} from "@/lib/music-price"
import {calculatePriceQuote} from "./pricing"

export async function getCartQuote(value: unknown) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20 || value.some((id) => typeof id !== "string" || !id.length || id.length >= 128)) throw new Error("Your cart is empty or invalid.")
  const ids = [...new Set(value as string[])]
  const products = await getProductsByIds(ids)
  if (products.length !== ids.length) throw new Error("One or more cart items are no longer available. Please refresh your cart and try again.")
  if (products.some((product) => !validMusicPrice(product.price))) throw new Error("One or more items has an invalid price. Please contact us for assistance.")
  const byId = new Map(products.map((product) => [product._id, product]))
  const ordered = ids.map((id) => byId.get(id)!)
  return {ids, products: ordered, quote: calculatePriceQuote(ordered)}
}
