import {createClient} from "@sanity/client"

const client = createClient({projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID, dataset: process.env.NEXT_PUBLIC_SANITY_DATASET, apiVersion: "2025-02-19", token: process.env.SANITY_API_WRITE_TOKEN, useCdn: false, perspective: "raw"})
try {
  const records = await client.fetch('*[_type == "composer"]{_id, _rev, name, sortName, "workCount": count(*[_type == "work" && composer._ref == ^._id])}')
  const changes = records.filter((record) => record.sortName?.includes(",") && record.name !== record.sortName)
  for (const record of changes) console.log(`${record.name} → ${record.sortName}`)
  if (process.argv.includes("--apply") && changes.length) {
    let transaction = client.transaction()
    for (const record of changes) transaction = transaction.patch(record._id, (patch) => patch.ifRevisionId(record._rev).set({name: record.sortName}))
    await transaction.commit()
    console.log(`Updated ${changes.length} composer records.`)
  } else {
    for (const record of records) console.log(`${record.name}: ${record.workCount} linked work(s), ID ${record._id}`)
    console.log("Dry run only; no records changed.")
  }
} catch (error) {
  console.error(`Composer lookup failed: ${error.message}`)
  process.exitCode = 1
}
