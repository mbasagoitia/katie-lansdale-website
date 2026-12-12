import {createHmac, timingSafeEqual} from "node:crypto"

type ZipPayload = {sessionId: string; productId: string; expiresAt: number}
const lifetime = 7 * 24 * 60 * 60

export function createZipToken(sessionId: string, productId: string, secret: string, now = Math.floor(Date.now() / 1000)): string {
  const payload = Buffer.from(JSON.stringify({sessionId, productId, expiresAt: now + lifetime})).toString("base64url")
  const signature = createHmac("sha256", secret).update(payload).digest("base64url")
  return `${payload}.${signature}`
}

export function verifyZipToken(token: string, secret: string, now = Math.floor(Date.now() / 1000)): ZipPayload | null {
  const [payload, signature, extra] = token.split(".")
  if (!payload || !signature || extra || token.length > 2048) return null
  const expected = createHmac("sha256", secret).update(payload).digest()
  const received = Buffer.from(signature, "base64url")
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as ZipPayload
    if (typeof data.sessionId !== "string" || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(data.sessionId) || typeof data.productId !== "string" || !data.productId || !Number.isSafeInteger(data.expiresAt) || data.expiresAt <= now || data.expiresAt > now + lifetime) return null
    return data
  } catch { return null }
}
