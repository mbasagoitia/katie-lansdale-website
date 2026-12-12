import {createHash} from "node:crypto"
import type Stripe from "stripe"

/** Dotted IDs require authentication in Sanity, even in a public dataset. */
export function transactionId(sessionId: string): string {
  return `transactions.${createHash("sha256").update(sessionId).digest("hex")}`
}

export function transactionSnapshot(session: Stripe.Checkout.Session, lines: Stripe.LineItem[]) {
  return {
    _id: transactionId(session.id),
    _type: "musicTransaction",
    sessionId: session.id,
    orderNumber: session.metadata?.order_number || createHash("sha256").update(session.id).digest("hex").slice(0, 12).toUpperCase(),
    mode: session.livemode ? "live" : "test",
    email: session.customer_details?.email || session.customer_email || null,
    customerName: session.customer_details?.name || null,
    purchasedAt: new Date(session.created * 1000).toISOString(),
    amountTotal: session.amount_total,
    currency: session.currency,
    paymentStatus: session.payment_status,
    deliveryStatus: "pending",
    items: lines.map((line, index) => ({_key: String(index), title: line.description || "Item", quantity: line.quantity || 1, amountTotal: line.amount_total})),
  }
}
