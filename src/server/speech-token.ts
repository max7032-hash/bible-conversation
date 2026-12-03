import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import type { SpeechRequest } from "@/lib/contracts"

const expiresInSeconds = 2 * 60 * 60

function digest(secret: string, messageId: string, text: string, expiry: number) {
  const textHash = createHash("sha256").update(text).digest("base64url")
  return createHmac("sha256", secret).update([messageId, textHash, expiry].join(".")).digest()
}

export function signSpeech(secret: string, messageId: string, text: string, now = Date.now()) {
  const expiry = Math.floor(now / 1000) + expiresInSeconds
  return {
    text, expiresAt: new Date(expiry * 1000).toISOString(),
    token: expiry + "." + digest(secret, messageId, text, expiry).toString("base64url"),
  }
}

export function verifySpeech(secret: string, speech: SpeechRequest, now = Date.now()) {
  const parts = /^(\d{10,12})\.([A-Za-z0-9_-]{43})$/.exec(speech.token)
  if (!parts) return false
  const expiry = Number(parts[1])
  const current = Math.floor(now / 1000)
  if (expiry <= current || expiry > current + expiresInSeconds) return false
  const expected = digest(secret, speech.messageId, speech.text, expiry)
  const actual = Buffer.from(parts[2], "base64url")
  return expected.length === actual.length && timingSafeEqual(actual, expected)
}
