import {tenPmEastern} from "./easternTime"

export function listingExpiry(item: {expirationMode?: "expire" | "never"; expirationAt?: string}, defaultDate: string): Date {
  if (item.expirationMode === "never") return new Date("9999-12-31T23:59:59.999Z")
  return item.expirationAt ? new Date(item.expirationAt) : tenPmEastern(defaultDate)
}
