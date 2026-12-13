import Stripe from "stripe"
import {after, NextResponse} from "next/server"
import {enqueueFulfillment, processFulfillmentJob} from "@/lib/purchases/fulfillment-queue"
import {fulfillCheckout} from "@/lib/purchases/fulfill-checkout"
import {stripeMode} from "@/lib/checkout/stripe-mode"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  const signature = request.headers.get("stripe-signature")
  const mode = stripeMode()
  if (!secretKey || !mode || !webhookSecret?.startsWith("whsec_") || !signature) return NextResponse.json({message: "Download delivery is not configured."}, {status: 503})
  let event: Stripe.Event
  try {event = new Stripe(secretKey).webhooks.constructEvent(await request.text(), signature, webhookSecret)}
  catch {return NextResponse.json({message: "Invalid Stripe webhook signature."}, {status: 400})}
  if (event.livemode !== (mode === "live")) return NextResponse.json({message: "Stripe mode mismatch."}, {status: 400})
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") return NextResponse.json({received: true})
  const session = event.data.object as Stripe.Checkout.Session
  if (session.payment_status !== "paid") return NextResponse.json({received: true})
  const origin = new URL(request.url).origin

  // Do not acknowledge a queued job until a retry worker has been configured.
  if (process.env.FULFILLMENT_QUEUE_ENABLED !== "true" || !process.env.FULFILLMENT_CRON_SECRET) {
    await fulfillCheckout(session.id, event.id, origin, secretKey)
    return NextResponse.json({received: true})
  }
  const jobId = await enqueueFulfillment(session.id, event.id, origin)
  after(async () => {
    try {await processFulfillmentJob(jobId)} catch (error) {console.error("Background fulfillment failed; queued for retry", {error: error instanceof Error ? error.message : "Unknown error"})}
  })
  return NextResponse.json({received: true})
}
