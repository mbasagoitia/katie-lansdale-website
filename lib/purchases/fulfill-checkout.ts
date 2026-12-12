import "server-only"
import Stripe from "stripe"
import {createHash} from "node:crypto"
import {sendDeliveryProblemEmail, sendDownloadEmail, sendPurchaseEmail} from "@/lib/purchases/download-email"
import {createDigitalDownloads} from "@/lib/purchases/digital-downloads"
import {getProductsByIdsForDelivery} from "@/sanity/data/products"
import {getPreparedDownloads, markTransactionDelivered, recordPaidTransaction, savePreparedDownloads, savePurchasedRecordings} from "@/lib/purchases/transaction-store"

export async function fulfillCheckout(sessionId: string, eventId: string, origin: string, secretKey: string) {
  const stripe = new Stripe(secretKey)
  const session = await stripe.checkout.sessions.retrieve(sessionId, {expand: ["payment_intent.latest_charge"]})
  let metadata = session.metadata || {}
  if (session.payment_status !== "paid") return
  await recordPaidTransaction(stripe, session)

  const productIds = parseProductIds(metadata.product_ids)
  const products = await getProductsByIdsForDelivery(productIds)
  if (!productIds.length || products.length !== productIds.length) throw new Error("Unable to find all purchased products for email delivery.")
  await savePurchasedRecordings(session.id, products)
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
  if (metadata.download_email_event_id) {
    await markTransactionDelivered(session.id)
    return
  }
  let downloads: Awaited<ReturnType<typeof createDigitalDownloads>>
  try {
    downloads = await getPreparedDownloads(session.id) || await savePreparedDownloads(session.id, await createDigitalDownloads(products, {sessionId: session.id, origin})) || []
  } catch (error) {
    console.error("Unable to prepare download delivery", {sessionId: session.id, error: error instanceof Error ? error.message : "Unknown error"})
    if (!metadata.delivery_problem_email_sent) {
      await sendDeliveryProblemEmail({to: email, sessionId: session.id, orderNumber})
      await stripe.checkout.sessions.update(session.id, {metadata: {...metadata, delivery_problem_email_sent: "true"}})
    }
    throw new Error("Download delivery is not ready.")
  }
  const result = await sendDownloadEmail({to: email, downloads, sessionId: session.id})
  if (!result.sent) {
    console.error("No download links available for paid checkout", {sessionId: session.id})
    throw new Error("Download delivery is not ready.")
  }

  await stripe.checkout.sessions.update(session.id, {
    metadata: {...metadata, download_email_event_id: eventId},
  })
  await markTransactionDelivered(session.id)
  return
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

function parseProductIds(value?: string): string[] {
  return [...new Set((value || "").split(",").filter((id) => id.length > 0 && id.length < 128))].slice(0, 20)
}
