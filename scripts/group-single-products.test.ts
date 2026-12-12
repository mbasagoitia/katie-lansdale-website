import {strict as assert} from "node:assert"
import {test} from "node:test"
import {groupSingleProducts, partitionSinglesByMedia} from "../lib/group-single-products"
import type {Product} from "../types/product"

function product(id: string, kind: Product["productKind"], recordings: string[]): Product {
  return {_id: id, title: id, slug: {current: id}, price: 1, productKind: kind, availableForPurchase: true, recordings: recordings.map((_id) => ({_id, title: _id, mediaType: "audio"}))}
}

test("groups a complete work with only its included, separately listed recordings", () => {
  const first = product("first movement", "recording", ["one"])
  const unrelated = product("another recording", "recording", ["different"])
  const work = product("complete work", "work", ["one", "two"])
  const groups = groupSingleProducts([first, unrelated, work])
  assert.deepEqual(groups, [{work, movements: [first]}, {single: unrelated}])
})

test("keeps independently listed movements visible without a full-work listing", () => {
  const movement = product("movement", "recording", ["one"])
  assert.deepEqual(groupSingleProducts([movement]), [{single: movement}])
})

test("keeps audio movement listings with their mixed-media piece under video", () => {
  const work = product("piece", "work", ["audio", "video"])
  work.recordings[1].mediaType = "video"
  const audio = product("audio movement", "recording", ["audio"])
  const video = product("video movement", "recording", ["video"])
  video.recordings[0].mediaType = "video"
  const sections = partitionSinglesByMedia([audio, video, work])
  assert.equal(sections.audio.length, 0)
  assert.deepEqual(groupSingleProducts(sections.video), [{work, movements: [audio, video]}])
})
