import { ChatRequestSchema, type ChatEvent } from "@/lib/contracts"
import { resolveAnswer } from "@/server/answer"
import { allowRequest, readJson, sameOrigin } from "@/server/http"

export const runtime = "nodejs"
const noStore = { "Cache-Control": "no-store" }

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ code: "invalid_input" }, { status: 403, headers: noStore })
  const input = await (async () => {
    try {
      return ChatRequestSchema.safeParse(JSON.parse(await readJson(request, 36_000)))
    } catch {
      return null
    }
  })()
  if (!input?.success) return Response.json({ code: "invalid_input" }, { status: 400, headers: noStore })
  if (!allowRequest("chat", 25)) {
    return Response.json({ code: "busy" }, { status: 429, headers: { ...noStore, "Retry-After": "60" } })
  }

  const cancelled = new AbortController()
  const timeout = AbortSignal.timeout(45_000)
  const signal = AbortSignal.any([request.signal, cancelled.signal, timeout])
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const stopped = () => cancelled.signal.aborted || request.signal.aborted
      const send = (event: ChatEvent) => {
        if (!stopped()) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"))
      }
      try {
        const answer = await resolveAnswer(input.data, (phase) => send({ type: "phase", value: phase }), signal)
        send({ type: "answer", answer })
      } catch {
        send({ type: "error", code: timeout.aborted ? "timeout" : "unavailable" })
      } finally {
        if (!stopped()) controller.close()
      }
    },
    cancel() { cancelled.abort() },
  })
  return new Response(stream, {
    headers: { ...noStore, "Content-Type": "application/x-ndjson; charset=utf-8", "X-Content-Type-Options": "nosniff" },
  })
}
