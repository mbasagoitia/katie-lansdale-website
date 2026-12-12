import {strict as assert} from "node:assert"
import {test} from "node:test"
import type {SanityClient} from "sanity"
import {saveAlbumChanges, syncSinglePieceListings} from "../sanity/components/AddMusicTool/services/music"

function mockClient(result: unknown) {
  const changes: {id: string; values: Record<string, unknown>}[] = []
  const transaction = {patch(id: string, apply: (patch: unknown) => unknown) {const patch = {ifRevisionId() {return this}, set(values: Record<string, unknown>) {changes.push({id, values}); return this}, unset() {return this}, setIfMissing() {return this}, append(field: string, values: unknown) {changes.push({id, values: {[field]: values}}); return this}}; apply(patch); return this}, async commit() {}}
  const client = {withConfig() {return this}, async fetch() {return result}, transaction() {return transaction}} as unknown as SanityClient
  return {client, changes}
}

test("album edits update its listing and piece listings, and unlist removed movements", async () => {
  const {client, changes} = mockClient({products: [{_id: "album-sale", _rev: "1", productKind: "album", recordingIds: ["one"]}, {_id: "piece-sale", _rev: "2", productKind: "work", workId: "work", recordingIds: ["one"]}, {_id: "removed-sale", _rev: "3", productKind: "recording", recordingIds: ["removed"]}], recordings: [{_id: "one", workId: "work"}, {_id: "two", workId: "work"}]})
  await saveAlbumChanges(client, {_id: "album", _rev: "a"}, {}, [], [{_type: "reference", _ref: "one", _key: "a"}, {_type: "reference", _ref: "two", _key: "b"}])
  for (const id of ["album-sale", "piece-sale"]) assert.deepEqual((changes.find((change) => change.id === id)?.values.recordings as {_ref: string}[]).map((ref) => ref._ref), ["one", "two"])
  assert.equal(changes.find((change) => change.id === "removed-sale")?.values.availableForPurchase, false)
})

test("existing single listings pick up unambiguous new movements", async () => {
  const {client, changes} = mockClient(null)
  const recording = (id: string, number: number) => ({_id: id, title: id, artist: "Artist", movementNumber: number, work: {_id: "work", title: "Work"}, isListed: false, productTitles: []})
  const product = {_id: "sale", _rev: "1", title: "Work", productKind: "work", workId: "work", recordingIds: ["one"]}
  assert.equal(await syncSinglePieceListings(client, [product], [], [recording("one", 1), recording("two", 2)]), true)
  assert.equal((changes[0].values.recordings as {_ref: string}[])[0]._ref, "two")
  changes.length = 0
  assert.equal(await syncSinglePieceListings(client, [product], [], [recording("one", 1), recording("alternate", 1)]), false)
  assert.equal(changes.length, 0)
})
