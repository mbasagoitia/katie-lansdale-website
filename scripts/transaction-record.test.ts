import {strict as assert} from "node:assert"
import {test} from "node:test"
import type Stripe from "stripe"
import {transactionId, transactionSnapshot} from "../lib/purchases/transaction-record"

test("records a private, stable order snapshot with the amount charged", () => {
  const session = {id: "cs_test_example", created: 1700000000, livemode: false, payment_status: "paid", amount_total: 125, currency: "usd", customer_details: {email: "test@example.com", name: "Test Customer"}, metadata: {}} as unknown as Stripe.Checkout.Session
  const lines = [{description: "A piece", quantity: 1, amount_total: 125}] as Stripe.LineItem[]
  const record = transactionSnapshot(session, lines)
  assert.match(record._id, /^transactions\.[a-f0-9]{64}$/)
  assert.equal(record._id, transactionId(session.id))
  assert.equal(record.mode, "test")
  assert.equal(record.email, "test@example.com")
  assert.equal(record.items[0].amountTotal, 125)
  assert.equal(record.deliveryStatus, "pending")
})
