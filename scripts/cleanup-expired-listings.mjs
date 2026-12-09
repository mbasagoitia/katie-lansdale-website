import {createClient} from "@sanity/client"
import {eligibleForRemoval} from "./expired-listing-retention.mjs"

const required = ["NEXT_PUBLIC_SANITY_PROJECT_ID", "NEXT_PUBLIC_SANITY_DATASET", "SANITY_API_WRITE_TOKEN"]
if (required.some((name) => !process.env[name])) { console.error("Missing Sanity configuration; no items were removed."); process.exit(1) }
const client = createClient({projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID, dataset: process.env.NEXT_PUBLIC_SANITY_DATASET, token: process.env.SANITY_API_WRITE_TOKEN, apiVersion: "2025-02-19", perspective: "raw", useCdn: false})
const apply = process.argv.includes("--apply")
const specs = [
  {id: "page-news-and-events", fields: {newsItems: (item) => item.date, highlightedEvents: (item) => item.endDate || item.startDate}},
  {id: "page-lions-gate-trio", fields: {trioEvents: (item) => item.date}},
]

try {
  for (const {id, fields} of specs) {
    const docs = await client.fetch('*[_id in [$id, $draft]]{...}', {id, draft: `drafts.${id}`})
    if (docs.some((doc) => doc._id === `drafts.${id}`)) { console.log(`${id}: skipped because an unpublished draft exists.`); continue }
    const doc = docs.find((item) => item._id === id)
    if (!doc) continue
    const updates = {}
    for (const [field, dateFor] of Object.entries(fields)) {
      if (!Array.isArray(doc[field])) continue
      const retained = doc[field].filter((item) => !eligibleForRemoval(item, dateFor(item)))
      if (retained.length !== doc[field].length) { updates[field] = retained; console.log(`${id}: ${doc[field].length - retained.length} expired ${field} eligible for removal.`) }
    }
    if (apply && Object.keys(updates).length) await client.patch(id).ifRevisionId(doc._rev).set(updates).commit()
  }
  if (!apply) console.log("Dry run only; no items removed.")
} catch (error) {
  console.error(`Cleanup failed: ${error.message}`)
  process.exitCode = 1
}
