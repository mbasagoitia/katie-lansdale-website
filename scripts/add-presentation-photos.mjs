import {createClient} from "@sanity/client"
import {createReadStream} from "node:fs"
import {randomUUID} from "node:crypto"

const client = createClient({projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID, dataset: process.env.NEXT_PUBLIC_SANITY_DATASET, apiVersion: "2026-07-24", token: process.env.SANITY_API_WRITE_TOKEN, useCdn: false, perspective: "raw"})
const folder = "public/images/publications-and-presentations"
const plans = [
  {entry: "solo-bach-works", name: "sdl2013-Katie-Lansdale.jpg", alt: "Katie Lansdale discussing music with a participant at the 2013 Starling-Delay Symposium", caption: "Katie Lansdale talks Bach with a Starling-DeLay participant"},
  {entry: "composers-around-the-world", name: "FiveComposersSD2025.jpg", alt: "Portraits of five composers featured in the 2025 symposium presentation", caption: "Five composers, L-R: Fazil Say, Lei Liang, Carlos Simon, Jerod Impichchaachaaha' Tate and Reena Esmail."},
]
const documents = (await Promise.all([client.getDocument("page-publications"), client.getDocument("drafts.page-publications")])).filter(Boolean)
for (const plan of plans) {
  const missing = documents.filter((doc) => {
    const entry = doc.presentations?.find((item) => item._key === plan.entry)
    if (!entry) throw new Error(`Presentation ${plan.entry} not found in ${doc._id}`)
    return !entry.images?.some((image) => image.alt === plan.alt)
  })
  if (!missing.length) { console.log(`Already attached: ${plan.name}`); continue }
  const asset = await client.assets.upload("image", createReadStream(`${folder}/${plan.name}`), {filename: plan.name, contentType: "image/jpeg"})
  const key = randomUUID().replaceAll("-", "").slice(0, 12)
  for (const doc of missing) {
    const path = `presentations[_key=="${plan.entry}"].images`
    const image = {_type: "image", _key: key, asset: {_type: "reference", _ref: asset._id}, alt: plan.alt, caption: plan.caption}
    const updated = await client.patch(doc._id).ifRevisionId(doc._rev).setIfMissing({[path]: []}).append(path, [image]).commit()
    doc._rev = updated._rev
    console.log(`Attached ${plan.name} to ${doc._id}`)
  }
}
