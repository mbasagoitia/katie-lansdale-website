import {strict as assert} from "node:assert"
import {test} from "node:test"
import type {SanityClient} from "sanity"
import {deletePiece} from "../sanity/components/AddMusicTool/services/music"

test("deleting a piece removes its documents and unlists its products", async () => {
  const changes: unknown[] = []
  const transaction = {patch(id: string, apply: (patch: unknown) => unknown) {const patch = {ifRevisionId() {return this}, set(values: unknown) {changes.push(["set", id, values]); return this}, unset(values: unknown) {changes.push(["unset", id, values]); return this}}; apply(patch); return this}, delete(id: string) {changes.push(["delete", id]); return this}, async commit() {}}
  const client = {transaction: () => transaction} as unknown as SanityClient
  const work = {_id: "work", _rev: "a", _type: "work"}
  const recording = {_id: "recording", _rev: "b", _type: "recording"}
  const product = {_id: "product", _rev: "c", _type: "product", work: {_ref: "work"}, recordings: [{_key: "r", _ref: "recording"}]}
  await deletePiece(client, "work", {documents: [work, recording], references: [recording, product], recordingIds: ["recording"]})
  assert.ok(changes.some((change) => JSON.stringify(change) === JSON.stringify(["set", "product", {availableForPurchase: false, recordings: []}])))
  assert.deepEqual(changes.filter((change) => Array.isArray(change) && change[0] === "delete"), [["delete", "work"], ["delete", "recording"]])
})

test("deleting a piece used in an album is blocked", async () => {
  const client = {} as SanityClient
  await assert.rejects(deletePiece(client, "work", {documents: [{_id: "work", _rev: "a", _type: "work"}], references: [{_id: "album", _rev: "b", _type: "album"}], recordingIds: []}), /album/)
})
