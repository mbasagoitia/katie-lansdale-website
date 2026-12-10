import {createClient} from "@sanity/client"
import {randomUUID} from "node:crypto"

const client = createClient({projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID, dataset: process.env.NEXT_PUBLIC_SANITY_DATASET, apiVersion: "2026-07-24", token: process.env.SANITY_API_WRITE_TOKEN, useCdn: false, perspective: "raw"})
const quote = "Music so ethereal, the ground beneath one’s feet seemed to vanish"
const attribution = "Erlangen Zeitung, Germany, October 2002 — review of a live performance of Schumann duos with Florence Millet, piano"
const targets = [{id: "page-reviews", field: "reviews"}, {id: "page-home", field: "quotes"}]
const transaction = client.transaction()
let count = 0
for (const {id, field} of targets) {
  for (const documentId of [id, `drafts.${id}`]) {
    const document = await client.getDocument(documentId)
    if (!document) continue
    if ((document[field] || []).some((item) => item.quote?.includes("Music so ethereal"))) { console.log(`Already present: ${documentId}`); continue }
    transaction.patch(documentId, (patch) => patch.ifRevisionId(document._rev).setIfMissing({[field]: []}).append(field, [{_key: randomUUID().replaceAll("-", "").slice(0, 12), _type: "object", quote, attribution}]))
    count++
    console.log(`Adding review to ${documentId}`)
  }
}
if (count) await transaction.commit()
console.log(`Updated ${count} documents.`)
