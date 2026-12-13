import {NextResponse} from "next/server"
import {supabaseAdmin} from "@/lib/supabase/server"
import {downloadFilename} from "@/lib/purchases/download-filename"
import {getPurchasedProducts} from "@/lib/purchases/transaction-store"
import {verifyZipToken} from "@/lib/purchases/zip-token"
import {streamZip, zipEntryNames} from "@/lib/purchases/zip-stream"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const secret = process.env.SUPABASE_SECRET_KEY
  const token = new URL(request.url).searchParams.get("token") || ""
  const payload = secret ? verifyZipToken(token, secret) : null
  if (!payload) return NextResponse.json({error: "This download link is invalid or has expired. Please contact us for a new link."}, {status: 403, headers: {"Cache-Control": "no-store"}})
  try {
    const products = await getPurchasedProducts(payload.sessionId)
    const product = products?.find((item) => item._id === payload.productId)
    if (!product || product.recordings.length < 2) return NextResponse.json({error: "This download is unavailable. Please contact us."}, {status: 404})
    const entries = product.recordings.map((recording) => {
      const path = recording.mediaType === "video" ? recording.fullVideo : recording.fullAudio
      if (!path) throw new Error("Missing recording file")
      return {path, bucket: recording.mediaType === "video" ? "video-full" : "audio-full", filename: downloadFilename(path, recording.title), workTitle: recording.work?.title}
    })
    const names = zipEntryNames(entries, product.productKind === "album" || product.productKind === "bundle")
    const files = await Promise.all(entries.map(async (entry, index) => {
      const {data, error} = await supabaseAdmin.storage.from(entry.bucket).createSignedUrl(entry.path, 60 * 60)
      if (error || !data?.signedUrl) throw new Error("Unable to open recording")
      return {name: names[index], url: data.signedUrl}
    }))
    const controller = new AbortController()
    const iterator = streamZip(files, controller.signal)
    const body = new ReadableStream<Uint8Array>({
      async pull(stream) {try {const result = await iterator.next(); if (result.done) stream.close(); else stream.enqueue(result.value)} catch (error) {stream.error(error)}},
      async cancel() {controller.abort(); await iterator.return(undefined)},
    })
    const filename = (product.title || "recordings").replace(/[\x00-\x1f\x7f/\\]/g, "_") + ".zip"
    return new Response(body, {headers: {"Content-Type": "application/zip", "Content-Disposition": `attachment; filename="downloads.zip"; filename*=UTF-8''${encodeURIComponent(filename)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"}})
  } catch {
    return NextResponse.json({error: "Unable to prepare this download. Please contact us."}, {status: 503, headers: {"Cache-Control": "no-store"}})
  }
}
