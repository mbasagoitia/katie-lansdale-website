import Stripe from "stripe"
import {NextResponse} from "next/server"
import {stripeMode, sessionMatchesMode} from "@/lib/checkout/stripe-mode"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const input = await request.json().catch(() => null) as {sessionId?: unknown} | null
  const mode = stripeMode()
  if (!mode || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({error: "Checkout is unavailable."}, {status: 503})
  if (typeof input?.sessionId !== "string" || !sessionMatchesMode(input.sessionId, mode)) return NextResponse.json({error: "Invalid checkout session."}, {status: 400})
  try {
    const session = await new Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(input.sessionId)
    return NextResponse.json({status: session.payment_status === "paid" ? "paid" : session.status === "expired" ? "expired" : "pending"}, {headers: {"Cache-Control": "no-store"}})
  } catch {
    return NextResponse.json({error: "Unable to check checkout status."}, {status: 503})
  }
}
