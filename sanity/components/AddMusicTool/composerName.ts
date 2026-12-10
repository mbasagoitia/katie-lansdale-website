export function composerName(name: string, sortName?: string) {
  const value = (sortName?.includes(",") ? sortName : name).trim()
  if (value.includes(",")) return value
  const parts = value.split(/\s+/)
  return parts.length > 1 ? `${parts.pop()}, ${parts.join(" ")}` : value
}
