import "server-only"

// Live checkout must be enabled deliberately; a live key alone is insufficient.
export function stripeMode(): "test" | "live" | null {
  const key = process.env.STRIPE_SECRET_KEY
  if (key?.startsWith("sk_test_") && process.env.STRIPE_MODE !== "live") return "test"
  if (key?.startsWith("sk_live_") && process.env.STRIPE_MODE === "live") return "live"
  return null
}

export function sessionMatchesMode(id: string, mode: "test" | "live") {
  return new RegExp(`^cs_${mode}_[a-zA-Z0-9]+$`).test(id)
}
