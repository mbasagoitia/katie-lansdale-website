export function expiresAt(item, date) {
  if (item.archivedAt) {
    const value = new Date(item.archivedAt)
    return Number.isFinite(value.getTime()) ? value : null
  }
  if (item.expirationMode === "never") return null
  if (item.expirationAt) {
    const value = new Date(item.expirationAt)
    return Number.isFinite(value.getTime()) ? value : null
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return null
  const [year, month, day] = date.split("-").map(Number)
  const atUtc = new Date(Date.UTC(year, month - 1, day, 22))
  const offset = new Intl.DateTimeFormat("en-US", {timeZone: "America/New_York", timeZoneName: "shortOffset"}).formatToParts(atUtc).find((part) => part.type === "timeZoneName")?.value
  const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(offset || "")
  if (!match) return null
  const result = new Date(`${date}T22:00:00${match[1]}${match[2].padStart(2, "0")}:${match[3] || "00"}`)
  return Number.isFinite(result.getTime()) ? result : null
}

export function eligibleForRemoval(item, date, now = new Date()) {
  const expiration = expiresAt(item, date)
  if (!expiration) return false
  const threshold = new Date(expiration)
  threshold.setUTCFullYear(threshold.getUTCFullYear() + 1)
  return threshold <= now
}
