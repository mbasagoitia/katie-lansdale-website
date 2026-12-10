import "server-only"

import {supabaseAdmin} from "@/lib/supabase/server"
import type {Product} from "@/types/product"

const DOWNLOAD_LINK_TTL_SECONDS = 60 * 60 * 24 * 7

export type DigitalDownload = {
  productTitle: string
  productKind: Product["productKind"]
  recordings: Array<{
    title: string
    url: string
    workTitle?: string
  }>
}

/** Creates short-lived links only for the digital recordings included in paid products. */
export async function createDigitalDownloads(products: Product[]): Promise<DigitalDownload[]> {
  const deliveredRecordingIds = new Set<string>()
  const downloads: DigitalDownload[] = []

  for (const product of products) {
    if (!isDigital(product)) throw new Error(`Product ${product._id} is not configured for digital delivery.`)
    if (!product.recordings.length) throw new Error(`Product ${product._id} has no recordings to deliver.`)
    const recordings = await Promise.all(product.recordings.map(async (recording) => {
      if (deliveredRecordingIds.has(recording._id)) return null
      deliveredRecordingIds.add(recording._id)
      const path = recording.mediaType === "video" ? recording.fullVideo : recording.fullAudio
      if (!path) throw new Error(`Recording ${recording._id} has no full file for delivery.`)
      const bucket = recording.mediaType === "video" ? "video-full" : "audio-full"
      const {data, error} = await supabaseAdmin.storage.from(bucket).createSignedUrl(path, DOWNLOAD_LINK_TTL_SECONDS, {download: true})
      if (error || !data?.signedUrl) {
        console.error("Unable to create a digital download link", {productId: product._id, recordingId: recording._id, error: error?.message})
        throw new Error(`Unable to create download link for recording ${recording._id}.`)
      }
      return {title: recording.title, url: data.signedUrl, workTitle: recording.work?.title}
    }))
    const availableRecordings = recordings.filter((recording): recording is NonNullable<typeof recording> => Boolean(recording))
    if (availableRecordings.length) downloads.push({productTitle: product.title, productKind: product.productKind, recordings: availableRecordings})
  }

  return downloads
}

function isDigital(product: Product): boolean {
  const types = product.deliveryTypes?.length ? product.deliveryTypes : product.type ? [product.type] : []
  return types.includes("digitalDownload")
}
