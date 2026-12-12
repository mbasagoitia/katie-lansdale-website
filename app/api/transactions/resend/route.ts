import {createClient} from "@sanity/client"
import Stripe from "stripe"
import {NextResponse} from "next/server"
import {getBearerToken, getStudioUser, isSameOrigin} from "@/lib/sanity/studio-auth"
import {projectId, dataset, apiVersion} from "@/sanity/env"
import {transactionId} from "@/lib/purchases/transaction-record"
import {createDigitalDownloads} from "@/lib/purchases/digital-downloads"
import {sendDownloadEmail} from "@/lib/purchases/download-email"
import type {Product} from "@/types/product"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({error: "Invalid request origin."}, {status: 403})
  const token = getBearerToken(request)
  if (!token || !(await getStudioUser(token))) return NextResponse.json({error: "Sign in to Studio to resend downloads."}, {status: 401})
  const body = await request.json().catch(() => null) as {sessionId?: unknown} | null
  if (typeof body?.sessionId !== "string" || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(body.sessionId)) return NextResponse.json({error: "Invalid transaction."}, {status: 400})

  // Check the caller's own access to the private transaction, not just their identity.
  const client = createClient({projectId, dataset, apiVersion, token, useCdn: false, perspective: "raw"})
  const record = await client.getDocument<{_id: string; _type: string; sessionId: string; purchasedProducts?: Product[]}>(transactionId(body.sessionId)).catch(() => null)
  if (!record || record._type !== "musicTransaction" || record.sessionId !== body.sessionId) return NextResponse.json({error: "Transaction not found or not accessible."}, {status: 404})

  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey || (body.sessionId.startsWith("cs_test_") ? !secretKey.startsWith("sk_test_") : !secretKey.startsWith("sk_live_"))) return NextResponse.json({error: "Stripe is not configured for this transaction's mode."}, {status: 503})
  try {
    const session = await new Stripe(secretKey).checkout.sessions.retrieve(body.sessionId)
    const email = session.customer_details?.email || session.customer_email
    const ids = [...new Set((session.metadata?.product_ids || "").split(",").filter((id) => id.length > 0 && id.length < 128))]
    if (session.payment_status !== "paid" || !email || !ids.length || ids.length > 20) return NextResponse.json({error: "This transaction cannot be fulfilled. Check its payment and customer details in Stripe."}, {status: 409})
    const products = record.purchasedProducts
    if (!products || products.length !== ids.length || ids.some((id) => !products.some((product) => product._id === id))) return NextResponse.json({error: "This older transaction does not have a saved recording list. Please handle its downloads manually."}, {status: 409})
    const downloads = await createDigitalDownloads(products, {sessionId: session.id, origin: new URL(request.url).origin})
    const result = await sendDownloadEmail({to: email, downloads})
    if (!result.sent) throw new Error("No downloads available")
    return NextResponse.json({sent: true, email})
  } catch (error) {
    console.error("Unable to resend transaction downloads", {error: error instanceof Error ? error.message : "Unknown error"})
    return NextResponse.json({error: "Unable to resend the downloads. Check that the purchased recordings are still available and email is configured."}, {status: 503})
  }
}
