import {strict as assert} from "node:assert"
import {test} from "node:test"
import {deleteAlbum} from "../sanity/components/AddMusicTool/services/music"
import type {SanityClient} from "sanity"

test("deleting an album unlists its products without deleting recordings or products", async () => {
  const operations: unknown[] = []
  const transaction = {patch(id: string, callback: (patch: unknown) => unknown) {const patch = {ifRevisionId(rev: string) {operations.push(["revision", id, rev]); return this}, unset(fields: string[]) {operations.push(["unset", id, fields]); return this}, set(fields: object) {operations.push(["set", id, fields]); return this}}; callback(patch); return this}, delete(id: string) {operations.push(["delete", id]); return this}, async commit() {operations.push(["commit"])}}
  const client = {transaction: () => transaction} as unknown as SanityClient
  await deleteAlbum(client, {album: {_id: "album", _rev: "a1", title: "Album"}, draft: false, references: [{_id: "product", _rev: "p1", _type: "product", album: {_ref: "album"}, availableForPurchase: true}]})
  assert.ok(operations.some((item) => JSON.stringify(item) === JSON.stringify(["unset", "product", ["album"]])))
  assert.ok(operations.some((item) => JSON.stringify(item) === JSON.stringify(["set", "product", {availableForPurchase: false}])))
  assert.deepEqual(operations.filter((item) => Array.isArray(item) && item[0] === "delete"), [["delete", "album"]])
})

test("deleting is blocked when another document references the album", async () => {
  const client = {} as SanityClient
  await assert.rejects(deleteAlbum(client, {album: {_id: "album", _rev: "a1", title: "Album"}, draft: false, references: [{_id: "other", _rev: "r", _type: "page"}]}), /other references/)
})
