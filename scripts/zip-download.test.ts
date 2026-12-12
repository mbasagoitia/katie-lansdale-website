import {strict as assert} from "node:assert"
import {test} from "node:test"
import {unzipSync} from "fflate"
import {createZipToken, verifyZipToken} from "../lib/purchases/zip-token"
import {streamZip, zipEntryNames} from "../lib/purchases/zip-stream"

test("ZIP links are signed, expire, and cannot be altered", () => {
  const token = createZipToken("cs_test_123", "product-1", "secret", 1000)
  assert.equal(verifyZipToken(token, "secret", 1001)?.productId, "product-1")
  assert.equal(verifyZipToken(token, "wrong", 1001), null)
  assert.equal(verifyZipToken(token, "secret", 1000 + 7 * 86400), null)
})

test("ZIP streams preserve bytes and organize duplicate filenames safely", async () => {
  const names = zipEntryNames([{filename: "music.mp3", workTitle: "Sonata"}, {filename: "music.mp3", workTitle: "Sonata"}], true)
  assert.deepEqual(names, ["Sonata/music.mp3", "Sonata/music (2).mp3"])
  const chunks: Uint8Array[] = []
  for await (const chunk of streamZip([{name: names[0], url: "data:application/octet-stream;base64,AQID"}, {name: names[1], url: "data:application/octet-stream;base64,BAUG"}])) chunks.push(chunk)
  const bytes = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)))
  const files = unzipSync(bytes)
  assert.deepEqual([...files[names[0]]], [1, 2, 3])
  assert.deepEqual([...files[names[1]]], [4, 5, 6])
})
