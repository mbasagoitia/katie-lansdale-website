import {createClient as createSanityClient} from "@sanity/client"
import {createClient as createSupabaseClient} from "@supabase/supabase-js"
import {readdir, readFile} from "node:fs/promises"
import {join} from "node:path"

const root = "/Users/marika.basagoitia/Documents/Marika Docs/Lansdale Website/Media"
const sanity = createSanityClient({projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID, dataset: process.env.NEXT_PUBLIC_SANITY_DATASET, apiVersion: "2026-07-24", token: process.env.SANITY_API_WRITE_TOKEN, useCdn: false})
const storage = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {auth: {persistSession: false}}).storage
const apply = process.argv.includes("--upload")
const discWorks = [
  ["Sonata No. 2 in A minor", "Partita No. 1 in B minor", "Sonata No. 3 in C major"],
  ["Partita No. 2 in D minor", "Sonata No. 1 in G minor", "Partita No. 3 in E major"],
]
const workCounts = [[4, 4, 4], [5, 4, 7]]
const products = await sanity.fetch(`*[_type == "product" && availableForPurchase == true]{_id,title,recordings[]->{_id,_rev,title,mediaType,movementNumber,fullAudio,fullVideo,work->{title}}}`)
const recordings = new Map()
let productIssues = 0
for (const product of products) {
  if (!product.recordings?.length || product.recordings.some((rec) => !rec?._id)) {
    console.error(`INVALID PRODUCT: ${product.title}: missing or unresolved recording references`)
    productIssues++
  }
  for (const rec of product.recordings || []) if (rec?._id) recordings.set(rec._id, rec)
}
const dirs = await Promise.all([1, 2].map(async (disc) => {
  const dir = join(root, "Audio", `Bach Sonatas and Partitas Disc ${disc}`)
  return {dir, names: await readdir(dir)}
}))
let issues = 0
for (const rec of recordings.values()) {
  const field = rec.mediaType === "video" ? "fullVideo" : "fullAudio"
  const bucket = rec.mediaType === "video" ? "video-full" : "audio-full"
  const current = rec[field]
  const check = current ? await storage.from(bucket).createSignedUrl(current, 60) : null
  if (current && !check?.error) { console.log(`OK: ${rec.work?.title || ""} / ${rec.title}`); continue }
  issues++
  let source
  for (let disc = 0; disc < discWorks.length; disc++) {
    const workIndex = discWorks[disc].indexOf(rec.work?.title)
    if (workIndex < 0 || !rec.movementNumber) continue
    const number = workCounts[disc].slice(0, workIndex).reduce((a, b) => a + b, 0) + rec.movementNumber
    const prefix = `${disc === 1 ? "2-" : ""}${String(number).padStart(2, "0")} `
    const matches = dirs[disc].names.filter((name) => name.startsWith(prefix) && name.toLowerCase().endsWith(".m4a"))
    if (matches.length === 1) source = join(dirs[disc].dir, matches[0])
  }
  if (rec.mediaType === "video") {
    const filename = {"Cleopatra": "say-cleopatra.mp4", "Toccata and Fugue": "bach-toccata-fugue.mp4"}[rec.work?.title]
    if (filename) source = join(root, "Videos", filename)
  }
  if (!source) { console.log(`UNMATCHED: ${rec.work?.title || ""} / ${rec.title}`); continue }
  console.log(`${apply ? "UPLOAD" : "MISSING"}: ${rec.work?.title || ""} / ${rec.title} <- ${source}`)
  if (!apply) continue
  const data = await readFile(source)
  const ext = rec.mediaType === "video" ? "mp4" : "m4a"
  const target = `recordings/restored/${rec._id}.${ext}`
  const {error} = await storage.from(bucket).upload(target, data, {contentType: rec.mediaType === "video" ? "video/mp4" : "audio/mp4", upsert: false})
  if (error) { console.error(`UPLOAD FAILED: ${rec._id}: ${error.message}`); continue }
  const verification = await storage.from(bucket).createSignedUrl(target, 60)
  if (verification.error) { console.error(`VERIFY FAILED: ${rec._id}: ${verification.error.message}`); continue }
  await sanity.patch(rec._id).ifRevisionId(rec._rev).set({[field]: target}).commit()
  console.log(`RESTORED: ${rec._id}`)
}
console.log(`Audited ${products.length} purchasable products and ${recordings.size} distinct recordings; ${issues} missing or inaccessible before restoration.`)
if (issues || productIssues) process.exitCode = 1
