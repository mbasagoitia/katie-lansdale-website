import {strict as assert} from "node:assert"
import {test} from "node:test"
import type {SanityClient} from "sanity"
import {deleteRecording} from "../sanity/components/AddMusicTool/services/music"

test("removing a movement retains the piece price and unlists the last movement product", async () => {
  const operations: {id: string; fields: Record<string, unknown>}[] = []
  const transaction = {patch(id: string, apply: (patch: unknown) => unknown) {const patch = {ifRevisionId() {return this}, set(fields: Record<string, unknown>) {operations.push({id, fields}); return this}}; apply(patch); return this}, delete() {return this}, async commit() {}}
  const client = {withConfig() {return this}, async fetch() {return [{_id: "last-sale", _rev: "c", recordings: [{_ref: "last"}]}]}, transaction() {return transaction}} as unknown as SanityClient
  await deleteRecording(client, "removed", {albums: [], products: [{_id: "piece", _rev: "a", title: "Piece", productKind: "work", availableForPurchase: true, recordings: [{_key: "1", _ref: "removed"}, {_key: "2", _ref: "last"}]}]})
  assert.deepEqual(operations.find((operation) => operation.id === "piece")?.fields, {recordings: [{_key: "2", _ref: "last"}]})
  assert.deepEqual(operations.find((operation) => operation.id === "last-sale")?.fields, {availableForPurchase: false})
})
