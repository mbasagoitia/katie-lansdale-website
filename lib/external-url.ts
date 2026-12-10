export function externalUrl(value?: string): string | undefined {
  const input = value?.trim()
  if (!input) return undefined
  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(input) ? input : `https://${input}`
  try {
    const url = new URL(candidate)
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") && !url.username && !url.password ? url.href : undefined
  } catch {
    return undefined
  }
}
