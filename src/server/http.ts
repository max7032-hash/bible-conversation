export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  if (!origin) return true
  try {
    const external = process.env.APP_ORIGIN
    if (external) return origin === new URL(external).origin
    const requestUrl = new URL(request.url)
    const host = request.headers.get("host")
    return origin === requestUrl.origin || (host !== null && origin === requestUrl.protocol + "//" + host)
  } catch {
    return false
  }
}

export async function readJson(request: Request, limit: number): Promise<string> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new Error("Expected JSON")
  }
  if (Number(request.headers.get("content-length")) > limit || !request.body) throw new Error("Invalid size")
  const reader = request.body.getReader()
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let text = ""
  let bytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > limit) {
        await reader.cancel()
        throw new Error("Too large")
      }
      text += decoder.decode(value, { stream: true })
    }
    return text + decoder.decode()
  } finally {
    reader.releaseLock()
  }
}

const windows = new Map<string, { until: number; count: number }>()
export function allowRequest(scope: "chat" | "speech", max: number, now = Date.now()) {
  const current = windows.get(scope)
  if (!current || current.until <= now) {
    windows.set(scope, { until: now + 60_000, count: 1 })
    return true
  }
  if (current.count >= max) return false
  current.count++
  return true
}
