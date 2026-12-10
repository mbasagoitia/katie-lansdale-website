import {createClient} from "@sanity/client"
import {createReadStream} from "node:fs"

const client = createClient({projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID, dataset: process.env.NEXT_PUBLIC_SANITY_DATASET, token: process.env.SANITY_API_WRITE_TOKEN, apiVersion: "2025-02-19", perspective: "raw", useCdn: false})
const apply = process.argv.includes("--apply")
const definitions = [
  {_key: "solo", title: "Solo Performer", label: "About Katie", href: "/about", file: "public/images/home-features/solo.jpg"},
  {_key: "trio", title: "Chamber Musician", label: "Lions Gate Trio", href: "/lions-gate-trio", file: "public/images/home-features/trio-high-resolution.webp"},
  {_key: "leader", title: "Artistic Leader", label: "Projects and Affiliations", href: "/projects-and-affiliations", file: "public/images/home-features/artistic-leader.jpg"},
]

try {
  const docs = await client.fetch('*[_id in ["page-home", "drafts.page-home", "page-about", "drafts.page-about", "page-publications", "drafts.page-publications"]]{_id, _rev, homeFeatures, honors}')
  const get = (id) => docs.find((doc) => doc._id === id)
  const home = get("page-home")
  const about = get("page-about")
  const source = get("page-publications")
  if (!home || !about) throw new Error("The published Home or About page is missing; no changes were made.")
  for (const id of ["drafts.page-home", "drafts.page-about", "drafts.page-publications"]) { const draft = get(id); if (draft) console.log(`${id}: draft exists; ${draft.homeFeatures?.length ?? 0} features, ${draft.honors?.length ?? 0} honors`) }
  if (get("drafts.page-about") || get("drafts.page-publications")) throw new Error("About or Presentations has a draft. Resolve it before migrating the awards.")
  console.log(`Home features: ${home.homeFeatures == null ? "seed three existing features" : "already configured; leave unchanged"}`)
  console.log(`About honors: ${about.honors == null ? `copy ${source?.honors?.length || 0} existing awards` : "already configured; leave unchanged"}`)
  if (!apply) { console.log("Dry run only; no changes made."); process.exit(0) }
  const transaction = client.transaction()
  let changes = 0
  const homeTargets = [home, get("drafts.page-home")].filter((doc) => doc && doc.homeFeatures == null)
  if (homeTargets.length) {
    const features = []
    for (const {file, ...feature} of definitions) {
      const asset = await client.assets.upload("image", createReadStream(file), {filename: file.split("/").pop()})
      features.push({...feature, _type: "object", image: {_type: "image", asset: {_type: "reference", _ref: asset._id}}})
    }
    for (const target of homeTargets) { transaction.patch(target._id, (patch) => patch.ifRevisionId(target._rev).set({homeFeatures: features})); changes++ }
  }
  if (about.honors == null && source?.honors) {
    transaction.patch(about._id, (patch) => patch.ifRevisionId(about._rev).set({honors: source.honors}))
    changes++
  }
  if (changes) await transaction.commit()
  console.log(`Updated ${changes} page document(s); original awards remain intact.`)
} catch (error) {
  console.error(`Editor migration failed: ${error.message}`)
  process.exitCode = 1
}
