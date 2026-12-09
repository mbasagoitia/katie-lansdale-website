import test from "node:test"
import assert from "node:assert/strict"
import {eligibleForRemoval} from "./expired-listing-retention.mjs"

test("retains until a year after expiration, and protects never-expire entries", () => {
  assert.equal(eligibleForRemoval({expirationAt: "2025-12-04T12:00:00Z"}, "2025-01-01", new Date("2026-12-04T11:59:59Z")), false)
  assert.equal(eligibleForRemoval({expirationAt: "2025-12-04T12:00:00Z"}, "2025-01-01", new Date("2026-12-04T12:00:00Z")), true)
  assert.equal(eligibleForRemoval({expirationMode: "never"}, "2020-01-01", new Date("2026-12-04")), false)
  assert.equal(eligibleForRemoval({}, undefined, new Date("2026-12-04")), false)
})

test("default expiration respects Eastern daylight and standard time", () => {
  assert.equal(eligibleForRemoval({}, "2025-07-01", new Date("2026-07-02T02:00:00Z")), true)
  assert.equal(eligibleForRemoval({}, "2025-12-01", new Date("2026-12-02T02:59:59Z")), false)
  assert.equal(eligibleForRemoval({}, "2025-12-01", new Date("2026-12-02T03:00:00Z")), true)
})

test("manually archived events are retained for a year, even when set to never expire", () => {
  const event = {expirationMode: "never", archivedAt: "2025-12-04T12:00:00Z"}
  assert.equal(eligibleForRemoval(event, "2030-01-01", new Date("2026-12-04T11:59:59Z")), false)
  assert.equal(eligibleForRemoval(event, "2030-01-01", new Date("2026-12-04T12:00:00Z")), true)
})
