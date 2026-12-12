import {timingSafeEqual} from "node:crypto"
import {NextResponse} from "next/server"
import {retryFulfillmentJobs} from "@/lib/purchases/fulfillment-queue"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function POST(request: Request) {
  const secret = process.env.FULFILLMENT_CRON_SECRET
  const given = request.headers.get("authorization") || ""
  const expected = secret ? `Bearer ${secret}` : ""
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({error: "Unauthorized."}, {status: 401})
  try {
    const result = await retryFulfillmentJobs()
    return NextResponse.json(result, {status: result.failed ? 503 : 200})
  } catch {
    return NextResponse.json({error: "Unable to retry fulfillment jobs."}, {status: 503})
  }
}
