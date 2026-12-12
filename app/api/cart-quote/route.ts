import {NextResponse} from "next/server"
import {getCartQuote} from "@/lib/checkout/cart-quote"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    const payload = await request.json().catch(() => null) as {productIds?: unknown} | null
    const {quote} = await getCartQuote(payload?.productIds)
    return NextResponse.json(quote, {headers: {"Cache-Control": "no-store"}})
  } catch (error) {
    return NextResponse.json({message: error instanceof Error ? error.message : "Could not calculate your cart."}, {status: 400})
  }
}
