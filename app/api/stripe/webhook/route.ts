import Stripe from "stripe"
import {createHash} from "node:crypto"
import {NextResponse} from "next/server"
import {sendDeliveryProblemEmail, sendDownloadEmail, sendPurchaseEmail} from "@/lib/purchases/download-email"
import {createDigitalDownloads} from "@/lib/purchases/digital-downloads"
import {getProductsByIdsForDelivery} from "@/sanity/data/products"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  const signature = request.headers.get("stripe-signature")
  if (!secretKey?.startsWith("sk_test_") || !webhookSecret?.startsWith("whsec_") || !signature) {
    return NextResponse.json({message: "Test download delivery is not configured."}, {status: 503})
  }

  let event: Stripe.Event
  try {
    event = new Stripe(secretKey).webhooks.constructEvent(await request.text(), signature, webhookSecret)
  } catch {
    return NextResponse.json({message: "Invalid Stripe webhook signature."}, {status: 400})
  }

  if (event.livemode || !isPaidCheckoutEvent(event)) return NextResponse.json({received: true})
  const stripe = new Stripe(secretKey)
  const session = await stripe.checkout.sessions.retrieve(event.data.object.id, {expand: ["payment_intent.latest_charge"]})
  let metadata = session.metadata || {}
  if (session.payment_status !== "paid") return NextResponse.json({received: true})

  const productIds = parseProductIds(metadata.product_ids)
  const products = await getProductsByIdsForDelivery(productIds)
  if (!productIds.length || products.length !== productIds.length) throw new Error("Unable to find all purchased products for email delivery.")
  const email = session.customer_details?.email || session.customer_email
  const orderNumber = metadata.order_number || createHash("sha256").update(session.id).digest("hex").slice(0, 12).toUpperCase()
  const intent = typeof session.payment_intent === "object" ? session.payment_intent : null
  const charge = intent && typeof intent.latest_charge === "object" ? intent.latest_charge : null
  const paymentMethod = paymentMethodLabel(charge?.payment_method_details)
  if (!metadata.order_number || (paymentMethod && metadata.payment_method !== paymentMethod)) {
    metadata = {...metadata, order_number: orderNumber, ...(paymentMethod ? {payment_method: paymentMethod} : {})}
    await stripe.checkout.sessions.update(session.id, {metadata})
  }
  if (!metadata.purchase_email_sent) {
    await sendPurchaseEmail({to: email, products, sessionId: session.id, orderNumber, amount: session.amount_total, currency: session.currency, paymentMethod, purchasedAt: charge?.created || session.created})
    metadata = {...metadata, purchase_email_sent: "true"}
    await stripe.checkout.sessions.update(session.id, {metadata})
  }
  if (metadata.download_email_event_id) return NextResponse.json({received: true})
  let downloads: Awaited<ReturnType<typeof createDigitalDownloads>>
  try {
    downloads = await createDigitalDownloads(products)
  } catch (error) {
    console.error("Unable to prepare download delivery", {sessionId: session.id, error: error instanceof Error ? error.message : "Unknown error"})
    if (!metadata.delivery_problem_email_sent) {
      await sendDeliveryProblemEmail({to: email, sessionId: session.id, orderNumber})
      await stripe.checkout.sessions.update(session.id, {metadata: {...metadata, delivery_problem_email_sent: "true"}})
    }
    return NextResponse.json({message: "Download delivery is not ready."}, {status: 503})
  }
  const result = await sendDownloadEmail({to: email, downloads})
  if (!result.sent) {
    console.error("No download links available for paid checkout", {sessionId: session.id})
    return NextResponse.json({message: "Download delivery is not ready."}, {status: 503})
  }

  await stripe.checkout.sessions.update(session.id, {
    metadata: {...metadata, download_email_event_id: event.id},
  })
  return NextResponse.json({received: true})
}

function paymentMethodLabel(details: Stripe.Charge.PaymentMethodDetails | null | undefined): string | undefined {
  if (!details) return undefined
  if (details.type === "card") {
    const wallet = details.card?.wallet?.type
    if (wallet === "apple_pay") return "Apple Pay"
    if (wallet === "google_pay") return "Google Pay"
    if (wallet === "link") return "Link"
    return "Card"
  }
  const labels: Record<string, string> = {link: "Link", cashapp: "Cash App Pay", klarna: "Klarna", amazon_pay: "Amazon Pay"}
  return labels[details.type] || details.type.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ")
}

function isPaidCheckoutEvent(event: Stripe.Event): event is Stripe.Event & {data: {object: Stripe.Checkout.Session}} {
  return event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded"
}

function parseProductIds(value?: string): string[] {
  return [...new Set((value || "").split(",").filter((id) => id.length > 0 && id.length < 128))].slice(0, 20)
}
