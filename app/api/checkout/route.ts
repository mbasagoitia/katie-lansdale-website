import Stripe from "stripe"
import {NextResponse} from "next/server"
import {getCartQuote} from "@/lib/checkout/cart-quote"
import {stripeMode} from "@/lib/checkout/stripe-mode"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type CheckoutPayload = {productIds?: unknown; expectedTotalCents?: unknown}

export async function POST(request: Request) {
  if (process.env.PUBLIC_LAUNCH_PENDING === "true") return NextResponse.json({message: "Purchases are not available yet. Please check back soon."}, {status: 503})
  const secretKey = process.env.STRIPE_SECRET_KEY
  const mode = stripeMode()
  if (!secretKey || !mode) return NextResponse.json({message: "Checkout is not configured yet."}, {status: 503})

  const payload = await request.json().catch(() => null) as CheckoutPayload | null
  let cart: Awaited<ReturnType<typeof getCartQuote>>
  try { cart = await getCartQuote(payload?.productIds) }
  catch (error) { return NextResponse.json({message: error instanceof Error ? error.message : "Could not calculate your cart."}, {status: 400}) }
  if (!Number.isInteger(payload?.expectedTotalCents) || payload?.expectedTotalCents !== cart.quote.totalCents) return NextResponse.json({message: "Prices or availability changed. Close and reopen the cart to review the updated total."}, {status: 409})

  const origin = mode === "live" ? process.env.SITE_URL : request.headers.get("origin")
  if (!origin || !isHttpUrl(origin) || (mode === "live" && new URL(origin).protocol !== "https:")) return NextResponse.json({message: "We could not determine the checkout return address."}, {status: 400})

  const stripe = new Stripe(secretKey)
  let session: Stripe.Checkout.Session
  try { session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: cart.quote.lines.map((line) => ({
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: line.amountCents,
        product_data: {name: line.title, ...(line.discountCents ? {description: `Includes discount for ${line.sharedRecordings} previously selected recording${line.sharedRecordings === 1 ? "" : "s"}.`} : {})},
      },
    })),
    metadata: {product_ids: cart.ids.join(",")},
    success_url: `${origin}/watch-listen/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/watch-listen/checkout/cancel`,
  }) } catch {
    return NextResponse.json({message: "We couldn’t open checkout. Please try again."}, {status: 503})
  }

  if (!session.url) return NextResponse.json({message: "We could not create a checkout session. Please try again."}, {status: 502})
  return NextResponse.json({url: session.url, sessionId: session.id})
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (url.protocol === "http:" || url.protocol === "https:") && url.origin === value
  } catch {
    return false
  }
}
