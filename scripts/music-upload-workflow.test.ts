import test from "node:test"
import assert from "node:assert/strict"
import type {SanityClient} from "sanity"
import {createUploadProducts, saveUploadedMusic} from "../sanity/components/AddMusicTool/services/music"

test("retrying final saves keeps stable records and does not store browser files", async () => {
  const documents = new Map<string, Record<string, unknown>>()
  const client = {transaction() {
    const pending: Record<string, unknown>[] = []
    const transaction = {createIfNotExists(document: Record<string, unknown>) { pending.push(document); return transaction }, async commit() { for (const document of pending) if (!documents.has(String(document._id))) documents.set(String(document._id), document); return {} }}
    return transaction
  }} as unknown as SanityClient
  const fullFile = new File(["full"], "full.mp3", {type: "audio/mpeg"})
  const previewFile = new File(["preview"], "preview.mp3", {type: "audio/mpeg"})
  const input = {composer: {_id: "", name: "Test, Composer"}, composerId: "composer-test", workId: "work-test", recordingIds: ["recording-test"], work: {title: "Test work"}, movements: [{number: 1, title: "Test movement", clientKey: "browser-only"}], recordings: [{title: "Test movement", artist: "Test artist", mediaType: "audio" as const, fullAudio: "private/path", previewAudio: "public/path", fullFile, previewFile, movementKey: "browser-only"}]}
  await saveUploadedMusic(client, input)
  await saveUploadedMusic(client, input)
  const recording = documents.get("recording-test")!
  assert.equal(documents.size, 3)
  assert.equal(recording.fullAudio, "private/path")
  assert.equal(recording.previewAudio, "public/path")
  assert.ok(!("fullFile" in recording) && !("previewFile" in recording) && !("movementKey" in recording))
  assert.deepEqual(documents.get("work-test")?.movements, [{_key: "browser-only", number: 1, title: "Test movement"}])
  const product = {id: "product-test", kind: "work" as const, draft: {title: "Test work", price: 1, deliveryTypes: ["digitalDownload" as const]}, workId: "work-test", recordingIds: ["recording-test"]}
  await createUploadProducts(client, [product])
  await createUploadProducts(client, [product])
  assert.equal(documents.size, 4)
  assert.equal(documents.get("product-test")?.availableForPurchase, true)
})
