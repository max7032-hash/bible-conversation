import { SpeechRequestSchema } from "@/lib/contracts"
import { encodeSpeechFrame, speechStreamType } from "@/lib/speech-frames"
import { getConfig } from "@/server/config"
import { allowRequest, readJson, sameOrigin } from "@/server/http"
import { synthesizeLocally } from "@/server/local-speech"
import { splitSpeech } from "@/server/speech-chunks"
import { synthesize } from "@/server/speech"
import { verifySpeech } from "@/server/speech-token"

export const runtime = "nodejs"
export const maxDuration = 120
const noStore = { "Cache-Control": "no-store" }
type WaveSynthesizer = (text: string, signal: AbortSignal) => Promise<Uint8Array<ArrayBuffer>>

function streamSpeech(text: string, requestSignal: AbortSignal, timeout: AbortSignal, synthesizeClip: WaveSynthesizer) {
  const chunks = splitSpeech(text)
  const cancelled = new AbortController()
  const signal = AbortSignal.any([requestSignal, timeout, cancelled.signal])
  let position = 0
  const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller) {
      if (position >= chunks.length) {
        controller.close()
        return
      }
      try {
        const audio = await synthesizeClip(chunks[position], signal)
        signal.throwIfAborted()
        controller.enqueue(encodeSpeechFrame(audio))
        position++
      } catch (error) {
        if (!cancelled.signal.aborted) controller.error(error)
      }
    },
    cancel() { cancelled.abort() },
  })
  return new Response(body, {
    headers: { "Cache-Control": "no-store, no-transform", "Content-Type": speechStreamType, "X-Content-Type-Options": "nosniff" },
  })
}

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
  const hosted = config.speechProvider === "hosted"
  const wave = hosted || config.speechProvider === "local"
  const synthesizeClip: WaveSynthesizer = hosted
    ? async (text, signal) => (await import("@/server/hosted-speech")).synthesizeHosted(text, signal)
    : synthesizeLocally
  const timeout = AbortSignal.timeout(hosted ? 115_000 : wave ? 60_000 : 12_000)
  if (wave && parsed.data.stream) return streamSpeech(parsed.data.text, request.signal, timeout, synthesizeClip)
  try {
    const signal = AbortSignal.any([request.signal, timeout])
    const audio = wave ? await synthesizeClip(parsed.data.text, signal) : await synthesize(parsed.data.text, signal)
    return new Response(audio, { headers: { ...noStore, "Content-Type": wave ? "audio/wav" : "audio/mpeg", "X-Content-Type-Options": "nosniff" } })
  } catch {
    return Response.json({ code: timeout.aborted ? "timeout" : "unavailable" }, {
      status: timeout.aborted ? 504 : 502, headers: noStore,
    })
  }
}
