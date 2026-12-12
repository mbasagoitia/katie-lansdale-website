import {strict as assert} from "node:assert"
import {test} from "node:test"
import {albumAppearsInTab, listingAppearsInTab, listingParentAvailable, listingsToUnlist, matchesListing, movementAppearsInTab, recordingIsListed, recordingIsSoldIndividually} from "../sanity/components/AddMusicTool/libraryStatus"
import type {LibraryAlbum, LibraryProduct} from "../sanity/components/AddMusicTool/services/music"

const album: LibraryAlbum = {_id: "album", title: "Album", recordingIds: ["one", "two"]}
const product = (values: Partial<LibraryProduct>): LibraryProduct => ({_id: "product", title: "Listing", productKind: "recording", recordingIds: [], availableForPurchase: true, ...values})

test("adding a recording does not hide an existing piece listing", () => {
  const existing = product({productKind: "work", workId: "work", recordingIds: ["one"]})
  assert.equal(listingAppearsInTab({kind: "work", id: "work", recordingIds: ["one", "two"]}, [existing], "listed"), true)
})

test("singles with null album references match absent album references", () => {
  const piece = product({_id: "piece", productKind: "work", workId: "work", albumId: null, recordingIds: ["one", "two"]})
  const movement = product({_id: "movement", albumId: null, recordingIds: ["one"], availableForPurchase: false})
  const target = {kind: "recording" as const, id: "one", albumId: null, recordingIds: ["one"]}
  assert.equal(listingParentAvailable(target, [piece], "work"), true)
  assert.equal(listingParentAvailable({...target, albumId: undefined}, [piece], "work"), true)
  assert.equal(matchesListing(movement, {...target, albumId: undefined}), true)
  assert.deepEqual(listingsToUnlist({kind: "work", id: "work", albumId: null, recordingIds: ["one", "two"]}, [piece, {...movement, availableForPurchase: true}]).map((p) => p._id), ["piece", "movement"])
})

test("piece tab follows the piece, regardless of movement listings", () => {
  const target = {kind: "work" as const, id: "work", recordingIds: ["one", "two"]}
  const work = product({_id: "work-product", productKind: "work", workId: "work", recordingIds: ["one", "two"]})
  const movement = product({_id: "movement-product", recordingIds: ["one"], availableForPurchase: false})
  assert.equal(listingAppearsInTab(target, [work, movement], "listed"), true)
  assert.equal(listingAppearsInTab(target, [work, movement], "unlisted"), false)
  assert.equal(listingAppearsInTab(target, [{...work, availableForPurchase: false}, {...movement, availableForPurchase: true}], "listed"), false)
  assert.equal(listingAppearsInTab(target, [{...work, availableForPurchase: false}, {...movement, availableForPurchase: true}], "unlisted"), true)
})

test("album tab follows the album, regardless of piece listings", () => {
  const albumProduct = product({_id: "album-product", productKind: "album", albumId: "album", recordingIds: ["one", "two"]})
  const piece = product({_id: "piece-product", productKind: "work", albumId: "album", availableForPurchase: false})
  assert.equal(albumAppearsInTab(album, [albumProduct, piece], "listed"), true)
  assert.equal(albumAppearsInTab(album, [albumProduct, piece], "unlisted"), false)
  assert.equal(albumAppearsInTab(album, [{...albumProduct, availableForPurchase: false}, {...piece, availableForPurchase: true}], "unlisted"), true)
})

test("listing children requires a listed parent in the same album", () => {
  const album = product({_id: "album-product", productKind: "album", albumId: "a", recordingIds: ["one"]})
  const work = product({_id: "work-product", productKind: "work", workId: "w", albumId: "a", recordingIds: ["one", "two"]})
  const pieceTarget = {kind: "work" as const, id: "w", albumId: "a", recordingIds: ["one"]}
  const movementTarget = {kind: "recording" as const, id: "one", albumId: "a", recordingIds: ["one"]}
  assert.equal(listingParentAvailable(pieceTarget, []), false)
  assert.equal(listingParentAvailable(pieceTarget, [album]), true)
  assert.equal(listingParentAvailable(movementTarget, [album], "w"), false)
  assert.equal(listingParentAvailable(movementTarget, [album, work], "w"), true)
  assert.equal(listingParentAvailable(movementTarget, [work], "w"), false)
  assert.equal(listingParentAvailable({...movementTarget, albumId: "b"}, [album, work], "w"), false)
  assert.equal(listingParentAvailable({...movementTarget, albumId: undefined}, [{...work, albumId: undefined}], "w"), true)
  assert.equal(listingParentAvailable(movementTarget, [album, {...work, recordingIds: ["one"]}], "w"), false)
})

test("unlisted movements remain visible under a listed piece", () => {
  const target = {kind: "recording" as const, id: "one", recordingIds: ["one"]}
  const products = [product({recordingIds: ["one"], availableForPurchase: false})]
  assert.equal(movementAppearsInTab(target, true, products, "listed"), true)
  assert.equal(movementAppearsInTab(target, false, products, "listed"), false)
  assert.equal(movementAppearsInTab(target, false, products, "unlisted"), true)
})

test("unlisting a piece includes its movements only in the same album", () => {
  const products = [
    product({_id: "piece", productKind: "work", albumId: "a", workId: "w", recordingIds: ["one", "two"]}),
    product({_id: "movement", albumId: "a", recordingIds: ["one"]}),
    product({_id: "other-album", albumId: "b", recordingIds: ["one"]}),
    product({_id: "album", productKind: "album", albumId: "a", recordingIds: ["one", "two"]}),
    product({_id: "already-unlisted", albumId: "a", recordingIds: ["two"], availableForPurchase: false}),
  ]
  assert.deepEqual(listingsToUnlist({kind: "work", id: "w", albumId: "a", recordingIds: ["one", "two"]}, products).map((p) => p._id), ["piece", "movement"])
  assert.deepEqual(listingsToUnlist({kind: "album", id: "a", recordingIds: ["one", "two"]}, products).map((p) => p._id), ["piece", "movement", "album"])
})

test("unlisting a single piece includes separately listed movements without touching albums", () => {
  const products = [product({_id: "movement", recordingIds: ["one"]}), product({_id: "album-movement", albumId: "a", recordingIds: ["one"]})]
  assert.deepEqual(listingsToUnlist({kind: "work", id: "w", recordingIds: ["one"]}, products).map((p) => p._id), ["movement"])
})

test("individual listings match only their own album context", () => {
  const bach = product({albumId: "bach", recordingIds: ["one"]})
  assert.equal(matchesListing(bach, {kind: "recording", id: "one", albumId: "bach", recordingIds: ["one"]}), true)
  assert.equal(matchesListing(bach, {kind: "recording", id: "one", albumId: "test", recordingIds: ["one"]}), false)
  assert.equal(matchesListing(bach, {kind: "recording", id: "one", recordingIds: ["one"]}), false)
  assert.equal(matchesListing(product({recordingIds: ["one"]}), {kind: "recording", id: "one", recordingIds: ["one"]}), true)
})

test("individual listing status is independent of a containing piece", () => {
  const work = product({_id: "work-product", productKind: "work", workId: "work", recordingIds: ["one", "two"]})
  const movement = product({_id: "movement-product", recordingIds: ["one"], availableForPurchase: false})
  const target = {kind: "recording" as const, id: "one", recordingIds: ["one"]}
  assert.equal(listingAppearsInTab(target, [work, movement], "listed"), false)
  assert.equal(listingAppearsInTab(target, [work, movement], "unlisted"), true)
  assert.equal(listingAppearsInTab(target, [work, {...movement, availableForPurchase: true}], "listed"), true)
})

test("an unlisted piece remains unlisted when a movement is for sale", () => {
  const work = product({_id: "work-product", productKind: "work", workId: "work", recordingIds: ["one", "two"], availableForPurchase: false})
  const movement = product({_id: "movement-product", recordingIds: ["one"]})
  const target = {kind: "work" as const, id: "work", recordingIds: ["one", "two"]}
  assert.equal(listingAppearsInTab(target, [work, movement], "unlisted"), true)
  assert.equal(listingAppearsInTab(target, [work, movement], "listed"), false)
})

test("album listing covers only the recordings it actually contains", () => {
  const products = [product({productKind: "album", albumId: "album", recordingIds: ["one"]})]
  assert.equal(recordingIsListed("one", products), true)
  assert.equal(recordingIsListed("two", products), false)
  assert.equal(albumAppearsInTab(album, products, "listed"), true)
  assert.equal(albumAppearsInTab(album, products, "unlisted"), false)
})

test("an unlisted album stays unlisted even when its pieces are sold individually", () => {
  const products = [product({recordingIds: ["one"]})]
  assert.equal(albumAppearsInTab(album, products, "listed"), false)
  assert.equal(albumAppearsInTab(album, products, "unlisted"), true)
  assert.equal(recordingIsSoldIndividually("one", products), true)
  assert.equal(recordingIsSoldIndividually("one", [product({productKind: "album", albumId: "album", recordingIds: ["one"]})]), false)
  assert.equal(recordingIsListed("two", products), false)
  assert.equal(recordingIsListed("one", [product({recordingIds: ["one"], availableForPurchase: false})]), false)
})
