import "server-only"
import {createClient} from "@sanity/client"
import type Stripe from "stripe"
import {transactionId, transactionSnapshot} from "./transaction-record"
import type {Product} from "@/types/product"
import type {DigitalDownload} from "./digital-downloads"

function writeClient() {
  const token = process.env.SANITY_API_WRITE_TOKEN
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET
  if (!token || !projectId || !dataset) throw new Error("Transaction recording is not configured.")
  return createClient({projectId, dataset, token, apiVersion: "2026-07-24", useCdn: false})
}

export async function recordPaidTransaction(stripe: Stripe, session: Stripe.Checkout.Session) {
  const lines = await stripe.checkout.sessions.listLineItems(session.id, {limit: 100})
  await writeClient().createIfNotExists(transactionSnapshot(session, lines.data))
}

export async function markTransactionDelivered(sessionId: string) {
  await writeClient().patch(transactionId(sessionId)).set({deliveryStatus: "delivered"}).commit()
}

export async function getPurchasedProducts(sessionId: string) {
  const record = await writeClient().getDocument<{_id: string; _type: string; sessionId: string; purchasedProducts?: Product[]}>(transactionId(sessionId))
  return record?._type === "musicTransaction" && record.sessionId === sessionId ? record.purchasedProducts : undefined
}

export async function getPreparedDownloads(sessionId: string) {
  const record = await writeClient().getDocument<{_id: string; preparedDownloads?: DigitalDownload[]}>(transactionId(sessionId))
  return record?.preparedDownloads
}

export async function savePreparedDownloads(sessionId: string, downloads: DigitalDownload[]) {
  const entries = downloads.map((download, index) => ({...download, _key: String(index), recordings: download.recordings.map((recording, recordingIndex) => ({...recording, _key: String(recordingIndex)}))}))
  await writeClient().patch(transactionId(sessionId)).setIfMissing({preparedDownloads: entries}).commit()
  return getPreparedDownloads(sessionId)
}

export async function savePurchasedRecordings(sessionId: string, products: Product[]) {
  const purchasedProducts = products.map((product, index) => ({
    _key: String(index), _id: product._id, title: product.title, productKind: product.productKind,
    type: product.type || null, deliveryTypes: product.deliveryTypes || [],
    recordings: product.recordings.map((recording, recordingIndex) => ({
      _key: String(recordingIndex), _id: recording._id, title: recording.title, mediaType: recording.mediaType, artist: recording.artist || product.album?.artist || null,
      fullAudio: recording.fullAudio || null, fullVideo: recording.fullVideo || null,
      ...(recording.work?.title || recording.work?.composer?.name || product.work?.composer?.name ? {work: {title: recording.work?.title || product.work?.title || "", ...(recording.work?.composer?.name || product.work?.composer?.name ? {composer: {name: recording.work?.composer?.name || product.work?.composer?.name}} : {})}} : {}),
    })),
  }))
  await writeClient().patch(transactionId(sessionId)).setIfMissing({purchasedProducts}).commit()
}
