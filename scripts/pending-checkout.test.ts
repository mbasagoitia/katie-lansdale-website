import {strict as assert} from "node:assert"
import {test} from "node:test"
import {readCart, writeCart} from "../components/music/cartStorage"
import {rememberCheckout, reconcilePendingCheckouts} from "../components/music/pendingCheckout"

test("returning from checkout clears only paid items and retains pending purchases", async () => {
  const values = new Map<string, string>()
  const storage = {getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => {values.set(key, value)}}
  const windowMock = {localStorage: storage, dispatchEvent: () => true}
  Object.assign(globalThis, {window: windowMock, localStorage: storage})
  const previousFetch = globalThis.fetch
  try {
    writeCart([{id: "paid", title: "Paid", price: 1}, {id: "pending", title: "Pending", price: 2}, {id: "new", title: "New", price: 3}])
    rememberCheckout("cs_test_paid", ["paid"])
    rememberCheckout("cs_test_pending", ["pending"])
    globalThis.fetch = async (_input, init) => {
      const request = JSON.parse(String(init?.body)) as {sessionId: string}
      return Response.json({status: request.sessionId === "cs_test_paid" ? "paid" : "pending"})
    }
    await reconcilePendingCheckouts()
    assert.deepEqual(readCart().map((item) => item.id), ["pending", "new"])
    assert.equal(storage.getItem("cleared-checkout:cs_test_paid"), "1")
    assert.match(storage.getItem("katie-pending-checkouts") || "", /cs_test_pending/)
    assert.doesNotMatch(storage.getItem("katie-pending-checkouts") || "", /cs_test_paid/)
  } finally { globalThis.fetch = previousFetch }
})
