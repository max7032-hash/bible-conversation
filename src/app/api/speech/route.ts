import { SpeechRequestSchema } from "@/lib/contracts"
import { getConfig } from "@/server/config"
import { allowRequest, readJson, sameOrigin } from "@/server/http"
import { synthesizeLocally } from "@/server/local-speech"
import { synthesize } from "@/server/speech"
import { verifySpeech } from "@/server/speech-token"

export const runtime = "nodejs"
const noStore = { "Cache-Control": "no-store" }

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ code: "invalid_input" }, { status: 403, headers: noStore })
  const config = getConfig()
  const parsed = await (async () => {
    try {
      return SpeechRequestSchema.safeParse(JSON.parse(await readJson(request, 16_000)))
    } catch {
      return null
    }
  })()
  if (!parsed?.success) return Response.json({ code: "invalid_input" }, { status: 400, headers: noStore })
  if (!config.speechProvider || !config.speechKey) {
    return Response.json({ code: "unavailable" }, { status: 503, headers: noStore })
  }
  if (!verifySpeech(config.speechKey, parsed.data)) {
    return Response.json({ code: "invalid_input" }, { status: 403, headers: noStore })
  }
  if (!allowRequest("speech", 40)) {
    return Response.json({ code: "busy" }, { status: 429, headers: { ...noStore, "Retry-After": "60" } })
  }
  const local = config.speechProvider === "local"
  const timeout = AbortSignal.timeout(local ? 60_000 : 12_000)
  try {
    const signal = AbortSignal.any([request.signal, timeout])
    const audio = local ? await synthesizeLocally(parsed.data.text, signal) : await synthesize(parsed.data.text, signal)
    return new Response(audio, { headers: { ...noStore, "Content-Type": local ? "audio/wav" : "audio/mpeg", "X-Content-Type-Options": "nosniff" } })
  } catch {
    return Response.json({ code: timeout.aborted ? "timeout" : "unavailable" }, {
      status: timeout.aborted ? 504 : 502, headers: noStore,
    })
  }
}
