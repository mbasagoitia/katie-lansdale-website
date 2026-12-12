import {strict as assert} from "node:assert"
import {test} from "node:test"
import {evaluate, parse} from "groq-js"
import {allProductsQuery} from "../sanity/queries/products"

test("storefront eligibility follows album and piece listing status", async () => {
  const reference = (_ref: string) => ({_type: "reference", _ref})
  const dataset = [
    {_id: "work", _type: "work", title: "Piece"},
    {_id: "recording", _type: "recording", title: "Movement", work: reference("work")},
    {_id: "album", _type: "album", title: "Album"},
    {_id: "album-sale", _type: "product", productKind: "album", availableForPurchase: false, album: reference("album"), recordings: [reference("recording")]},
    {_id: "piece-sale", _type: "product", productKind: "work", availableForPurchase: true, album: reference("album"), work: reference("work"), recordings: [reference("recording"), reference("other")]},
    {_id: "movement-sale", _type: "product", productKind: "recording", availableForPurchase: true, album: reference("album"), recordings: [reference("recording")]},
  ]
  const query = parse(allProductsQuery)
  const fetch = async () => (await (await evaluate(query, {dataset})).get()) as {_id: string; listingEligible: boolean}[]
  let result = await fetch()
  assert.equal(result.find((p) => p._id === "piece-sale")?.listingEligible, false)
  assert.equal(result.find((p) => p._id === "movement-sale")?.listingEligible, false)
  dataset[3].availableForPurchase = true
  result = await fetch()
  assert.equal(result.find((p) => p._id === "piece-sale")?.listingEligible, true)
  assert.equal(result.find((p) => p._id === "movement-sale")?.listingEligible, true)
  dataset[4].recordings = [reference("recording")]
  result = await fetch()
  assert.equal(result.find((p) => p._id === "movement-sale")?.listingEligible, false)
  dataset[4].availableForPurchase = false
  result = await fetch()
  assert.equal(result.find((p) => p._id === "movement-sale")?.listingEligible, false)
})
