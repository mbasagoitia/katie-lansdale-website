import Stripe from "stripe"
import Link from "next/link"
import ClearPurchasedCart from "./ClearPurchasedCart"
import styles from "./page.module.css"
import {stripeMode, sessionMatchesMode} from "@/lib/checkout/stripe-mode"

export const dynamic = "force-dynamic"

export default async function CheckoutSuccessPage({searchParams}: {searchParams: Promise<{session_id?: string}>}) {
  const {session_id: sessionId} = await searchParams
  let session: Stripe.Checkout.Session | null = null
  const mode = stripeMode()
  if (sessionId && mode && sessionMatchesMode(sessionId, mode) && process.env.STRIPE_SECRET_KEY) {
    try {
      session = await new Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(sessionId)
    } catch {
      // Invalid sessions must not clear the cart or show a payment confirmation.
    }
  }
  const paid = session?.payment_status === "paid"
  const email = session?.customer_details?.email || session?.customer_email
  const productIds = (session?.metadata?.product_ids || "").split(",").filter(Boolean)
  return <main className={styles.page} data-listen-redesign>
    {paid && sessionId && <ClearPurchasedCart sessionId={sessionId} productIds={productIds} />}
    <p className={styles.eyebrow}>{paid ? "Payment complete" : "Payment status"}</p>
    <h1>{paid ? "Thank you." : "Your payment is being confirmed."}</h1>
    <p>{paid ? (email ? `A download link to your digital product(s) will be sent to ${email} shortly.` : "A download link to your digital product(s) will be sent to your email shortly.") : "If you completed checkout, please check your email for your purchase details. You can return to this page to check again."}</p>
    <p>{paid ? <>If your download email doesn’t arrive, please <Link href="/contact">contact us</Link>.</> : <>If you’re unsure whether your payment went through, please <Link href="/contact">contact us</Link> before trying again.</>}</p>
    <Link href="/watch-listen">Return to Watch / Listen</Link>
  </main>
}
