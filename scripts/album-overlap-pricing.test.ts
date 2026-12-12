import {strict as assert} from "node:assert"
import {test} from "node:test"
import {calculatePriceQuote} from "../lib/checkout/pricing"
import type {Product} from "../types/product"
const product = (id: string, price: number, recordingIds: string[], kind: Product["productKind"] = "album"): Product => ({_id: id, title: id, slug: {current: id}, price, productKind: kind, availableForPurchase: true, recordings: recordingIds.map((_id) => ({_id, title: _id, mediaType: "audio"}))})
test("discounts the later album by its average for shared recordings", () => {const quote=calculatePriceQuote([product("first",10,["a","b"]),product("second",12,["b","c","d"])]); assert.equal(quote.discountCents,400);assert.equal(quote.totalCents,1800);assert.equal(quote.lines[1].sharedRecordings,1)})
test("keeps all album lines and discounts a fully duplicated album", () => {const quote=calculatePriceQuote([product("first",10,["a","b"]),product("second",12,["a","b"])]);assert.deepEqual(quote.lines.map((line)=>line.amountCents),[1000,0]);assert.equal(quote.totalCents,1000)})
test("rounds the discount to cents and counts each recording once across three albums", () => {const quote=calculatePriceQuote([product("a",1,["x"]),product("b",1,["x","y","z"]),product("c",1,["x","y","new"])]);assert.equal(quote.lines[1].discountCents,33);assert.equal(quote.lines[2].discountCents,67);assert.equal(quote.totalCents,200)})
test("singles are not discounted, and overlapping non-album purchases are rejected", () => {const quote=calculatePriceQuote([product("album",10,["a","b"]),product("single",2,["c"],"recording")]);assert.equal(quote.totalCents,1200);assert.throws(()=>calculatePriceQuote([product("album",10,["a"]),product("single",2,["a"],"recording")]),/overlapping/)})
