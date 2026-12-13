import {readCart, writeCart} from "./cartStorage"

const key = "katie-pending-checkouts"
type PendingCheckout = {sessionId: string; productIds: string[]}

export function rememberCheckout(sessionId: string, productIds: string[]) {
  try {
    const existing = readPending().filter((item) => item.sessionId !== sessionId)
    localStorage.setItem(key, JSON.stringify([...existing, {sessionId, productIds}].slice(-10)))
  } catch { /* Checkout can still proceed if storage is unavailable. */ }
}

function readPending(): PendingCheckout[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) || "[]")
    return Array.isArray(value) ? value.filter((item): item is PendingCheckout => typeof item?.sessionId === "string" && Array.isArray(item.productIds) && item.productIds.every((id: unknown) => typeof id === "string")) : []
  } catch { return [] }
}

export async function reconcilePendingCheckouts() {
  for (const item of readPending()) {
    try {
      const response = await fetch("/api/checkout/status", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({sessionId: item.sessionId})})
      if (!response.ok) continue
      const result = await response.json() as {status?: string}
      if (result.status !== "paid" && result.status !== "expired") continue
      if (result.status === "paid" && !localStorage.getItem(`cleared-checkout:${item.sessionId}`)) {
        const purchased = new Set(item.productIds)
        writeCart(readCart().filter((product) => !purchased.has(product.id)))
        localStorage.setItem(`cleared-checkout:${item.sessionId}`, "1")
      }
      localStorage.setItem(key, JSON.stringify(readPending().filter((pending) => pending.sessionId !== item.sessionId)))
    } catch { /* Try again on the next visit. */ }
  }
}
