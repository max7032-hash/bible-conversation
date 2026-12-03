import { SpeechRequestSchema } from "@/lib/contracts"
import { getConfig } from "@/server/config"
import { allowRequest, readJson, sameOrigin } from "@/server/http"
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
  if (!config.speechEnabled || !config.SPEECH_SIGNING_SECRET) {
    return Response.json({ code: "unavailable" }, { status: 503, headers: noStore })
  }
  if (!verifySpeech(config.SPEECH_SIGNING_SECRET, parsed.data)) {
    return Response.json({ code: "invalid_input" }, { status: 403, headers: noStore })
  }
  if (!allowRequest("speech", 40)) {
    return Response.json({ code: "busy" }, { status: 429, headers: { ...noStore, "Retry-After": "60" } })
  }
  const timeout = AbortSignal.timeout(12_000)
  try {
    const audio = await synthesize(parsed.data.text, AbortSignal.any([request.signal, timeout]))
    return new Response(audio, { headers: { ...noStore, "Content-Type": "audio/mpeg", "X-Content-Type-Options": "nosniff" } })
  } catch {
    return Response.json({ code: timeout.aborted ? "timeout" : "unavailable" }, {
      status: timeout.aborted ? 504 : 502, headers: noStore,
    })
  }
}
