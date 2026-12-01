import {createClient} from "@sanity/client"

const client = createClient({projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID, dataset: process.env.NEXT_PUBLIC_SANITY_DATASET, apiVersion: "2026-07-24", token: process.env.SANITY_API_WRITE_TOKEN, useCdn: false, perspective: "raw"})
const captions = {
  "image-3693e8b7d03f2eed6540278798d63c34a5ff11f6-560x420-jpg": "Katie Lansdale talks Bach with a Starling-DeLay participant",
  "image-b8c4b99e2711dfa5b27c7492425cf7c524ae51d7-1280x720-jpg": "Five composers, L-R: Fazil Say, Lei Liang, Carlos Simon, Jerod Impichchaachaaha' Tate and Reena Esmail.",
}
const collage = "image-6f1c7a38f2874b207148db46f2806d56becf5207-1280x720-jpg"
for (const id of ["page-publications", "drafts.page-publications"]) {
  const doc = await client.getDocument(id)
  if (!doc) continue
  const patch = client.patch(id).ifRevisionId(doc._rev)
  const updates = {}
  const removals = []
  if (/^Publications\s*(?:&|and)\s*Presentations$/i.test(doc.title || "")) updates.title = "Presentations and Publications"
  if (/^Publications\s*(?:&|and)\s*Presentations\s*\|\s*Katie Lansdale$/i.test(doc.seoTitle || "")) updates.seoTitle = "Presentations and Publications | Katie Lansdale"
  if (doc.seoDescription === "Explore selected publications, presentations, and honors from violinist Katie Lansdale.") updates.seoDescription = "Explore selected presentations, publications, and honors from violinist Katie Lansdale."
  for (const entry of doc.presentations || []) {
    for (const image of entry.images || []) {
      const path = `presentations[_key=="${entry._key}"].images[_key=="${image._key}"]`
      if (image.asset?._ref === collage) removals.push(path)
      if (captions[image.asset?._ref]) updates[`${path}.caption`] = captions[image.asset._ref]
    }
  }
  if (Object.keys(updates).length) patch.set(updates)
  if (removals.length) patch.unset(removals)
  if (Object.keys(updates).length || removals.length) await patch.commit()
  console.log(`Updated ${id}: ${Object.keys(updates).length} fields and removed ${removals.length} photo reference(s).`)
}
