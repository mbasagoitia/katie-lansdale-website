import "server-only"

import {supabaseAdmin} from "@/lib/supabase/server"
import type {Product} from "@/types/product"
import {downloadFilename} from "./download-filename"
import {createZipToken} from "./zip-token"

const DOWNLOAD_LINK_TTL_SECONDS = 60 * 60 * 24 * 7

export type DigitalDownload = {
  productTitle: string
  productKind: Product["productKind"]
  zipUrl?: string
  recordings: Array<{
    title: string
    url: string
    workTitle?: string
    composer?: string
    performer?: string
  }>
}

/** Creates short-lived links only for the digital recordings included in paid products. */
export async function createDigitalDownloads(products: Product[], options?: {sessionId: string; origin: string}): Promise<DigitalDownload[]> {
  const downloads: DigitalDownload[] = []

  for (const product of products) {
    if (!isDigital(product)) throw new Error(`Product ${product._id} is not configured for digital delivery.`)
    if (!product.recordings.length) throw new Error(`Product ${product._id} has no recordings to deliver.`)
    const recordings = await Promise.all(product.recordings.map(async (recording) => {
      const path = recording.mediaType === "video" ? recording.fullVideo : recording.fullAudio
      if (!path) throw new Error(`Recording ${recording._id} has no full file for delivery.`)
      const bucket = recording.mediaType === "video" ? "video-full" : "audio-full"
      const {data, error} = await supabaseAdmin.storage.from(bucket).createSignedUrl(path, DOWNLOAD_LINK_TTL_SECONDS, {download: downloadFilename(path, recording.title)})
      if (error || !data?.signedUrl) {
        console.error("Unable to create a digital download link", {productId: product._id, recordingId: recording._id, error: error?.message})
        throw new Error(`Unable to create download link for recording ${recording._id}.`)
      }
      return {title: recording.title, url: data.signedUrl, workTitle: recording.work?.title, composer: recording.work?.composer?.name || product.work?.composer?.name, performer: recording.artist || product.album?.artist}
    }))
    const zipSecret = process.env.SUPABASE_SECRET_KEY
    const zipUrl = options && zipSecret && recordings.length > 1 ? `${options.origin}/api/download-zip?token=${encodeURIComponent(createZipToken(options.sessionId, product._id, zipSecret))}` : undefined
    downloads.push({productTitle: product.title, productKind: product.productKind, recordings, zipUrl})
  }

  return downloads
}

function isDigital(product: Product): boolean {
  const types = product.deliveryTypes?.length ? product.deliveryTypes : product.type ? [product.type] : []
  return types.includes("digitalDownload")
}
