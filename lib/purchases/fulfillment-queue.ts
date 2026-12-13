import "server-only"
import {createClient} from "@sanity/client"
import {createHash, randomUUID} from "node:crypto"
import {fulfillCheckout} from "./fulfill-checkout"
import {stripeMode, sessionMatchesMode} from "@/lib/checkout/stripe-mode"

type Job = {_id: string; _rev: string; sessionId: string; eventId: string; origin: string; state: string; leaseUntil?: string; leaseId?: string}

function client() {
  const token = process.env.SANITY_API_WRITE_TOKEN
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET
  if (!token || !projectId || !dataset) throw new Error("Fulfillment queue is not configured.")
  return createClient({projectId, dataset, token, apiVersion: "2026-07-24", useCdn: false, perspective: "raw"})
}

export function fulfillmentJobId(sessionId: string) {
  return `fulfillment.${createHash("sha256").update(sessionId).digest("hex")}`
}

export async function enqueueFulfillment(sessionId: string, eventId: string, origin: string) {
  const id = fulfillmentJobId(sessionId)
  await client().createIfNotExists({_id: id, _type: "fulfillmentJob", sessionId, eventId, origin, state: "pending", createdAt: new Date().toISOString()})
  return id
}

export async function processFulfillmentJob(id: string): Promise<void> {
  const store = client()
  const job = await store.getDocument<Job>(id)
  if (!job || job.state === "complete" || (job.leaseUntil && Date.parse(job.leaseUntil) > Date.now())) return
  const leaseId = randomUUID()
  try {
    await store.patch(id).ifRevisionId(job._rev).set({state: "processing", leaseId, leaseUntil: new Date(Date.now() + 5 * 60 * 1000).toISOString()}).commit()
  } catch (error) {
    if (typeof error === "object" && error && "statusCode" in error && error.statusCode === 409) return
    throw error
  }
  try {
    const secret = process.env.STRIPE_SECRET_KEY
    const mode = stripeMode()
    if (!secret || !mode || !sessionMatchesMode(job.sessionId, mode)) throw new Error("Checkout mode does not match the fulfillment job.")
    await fulfillCheckout(job.sessionId, job.eventId, job.origin, secret)
    const current = await store.getDocument<Job>(id)
    if (current?.leaseId === leaseId) await store.patch(id).ifRevisionId(current._rev).set({state: "complete", completedAt: new Date().toISOString()}).unset(["leaseId", "leaseUntil", "lastError"]).commit()
  } catch (error) {
    const current = await store.getDocument<Job>(id)
    if (current?.leaseId === leaseId) await store.patch(id).ifRevisionId(current._rev).set({state: "pending", lastError: "Fulfillment failed; check server logs.", lastAttemptAt: new Date().toISOString()}).unset(["leaseId", "leaseUntil"]).commit()
    throw error
  }
}

export async function retryFulfillmentJobs() {
  const mode = stripeMode()
  if (!mode) throw new Error("Checkout is not configured.")
  const jobs = await client().fetch<Array<{_id: string}>>('*[_type == "fulfillmentJob" && _id in path("fulfillment.**") && string::startsWith(sessionId, $prefix) && state != "complete" && (!defined(leaseUntil) || leaseUntil < $now)] | order(coalesce(lastAttemptAt, createdAt) asc)[0...5]{_id}', {now: new Date().toISOString(), prefix: `cs_${mode}_`})
  let failed = 0
  for (const job of jobs) {
    try {await processFulfillmentJob(job._id)} catch {failed++}
  }
  return {checked: jobs.length, failed}
}
