/** New uploads preserve the original name in their private storage path. */
export function downloadFilename(path: string, title: string): string {
  const parts = path.split("/")
  const stored = parts.at(-1) || ""
  const nameParts: string[] = []
  for (let index = parts.length - 2; index >= 0 && parts[index].startsWith("name-"); index--) nameParts.unshift(parts[index].slice(5))
  let name = stored
  if (nameParts.length) {
    try { name = Buffer.from(nameParts.join(""), "base64url").toString("utf8") || stored } catch { /* Use the stored name. */ }
  }
  if (!name || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[a-z0-9]+)?$/i.test(name)) {
    const extension = stored.match(/\.[a-z0-9]{1,10}$/i)?.[0] || ""
    name = `${title || "recording"}${extension}`
  }
  return name.replace(/[\x00-\x1f\x7f/\\]/g, "_").trim() || "recording"
}
