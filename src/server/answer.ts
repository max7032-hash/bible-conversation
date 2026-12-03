import { randomUUID } from "node:crypto"
import { ParagraphSchema, type Answer, type AnswerParagraph, type ChatRequest, type EvidenceSource } from "@/lib/contracts"
import { bibleReferences, type BibleRef } from "@/lib/research/bible"
import type { ResearchChunk } from "@/lib/research/chunks"
import { loadResearch, rankResearch } from "@/lib/research/retrieve"
import { getConfig } from "./config"
import { demoBibleRefs, demoDraft } from "./demo"
import { assessResearch, composeWithEvidence, embedQuestion, type Draft } from "./openai"
import { signSpeech } from "./speech-token"
import { searchWebEvidence, type WebEvidence } from "./web-evidence"

function passageSource(ref: BibleRef): EvidenceSource {
  return { id: ref.id, kind: "bible", passage: ref.label, edition: "개역개정", usage: "reference", url: ref.url }
}
function researchSource(chunk: ResearchChunk): EvidenceSource {
  return { id: chunk.id, kind: "research", section: chunk.section, title: chunk.title }
}
function evidenceSources(chunks: readonly ResearchChunk[]) {
  return chunks.flatMap((chunk) => [researchSource(chunk), ...chunk.refs.map(passageSource)])
}
function evidenceText(chunks: readonly ResearchChunk[]) {
  return JSON.stringify(chunks.map((chunk) => ({
    id: chunk.id, title: chunk.title, text: chunk.text.slice(0, 1550),
    references: chunk.refs.map((ref) => ({ id: ref.id, passage: ref.label })),
  })))
}

const insufficient = "연구 자료에서 이 질문에 직접 답할 만한 근거를 확인하기 어려웠어요. 관련 구절이나 질문의 범위를 조금 더 구체적으로 알려주시겠어요?"
const webUnavailable = "현재는 웹 자료를 확인하기 어려웠어요. 연구 자료에서 확인할 수 있는 범위로 안내해 드립니다."
const webEmpty = "웹에서도 추가로 뒷받침할 근거를 확인하지 못했어요."

export function finalizeAnswer(draft: Draft, allowed: readonly EvidenceSource[], fallback = insufficient): Answer {
  const catalogue = new Map(allowed.map((item) => [item.id, item]))
  const paragraphs: AnswerParagraph[] = []
  let count = 0
  for (const item of draft.paragraphs.slice(0, 4)) {
    const text = item.text.trim()
    const usable = [...new Set(item.sourceIds)].filter((id) => catalogue.has(id)).slice(0, 12)
    if (!text || !usable.length || count + text.length > 1600 || /https?:\/\/|\]\(/.test(text)) continue
    const checked = ParagraphSchema.safeParse({ kind: item.kind, text, sourceIds: usable })
    if (!checked.success) continue
    paragraphs.push(checked.data)
    count += text.length
  }
  const chosen = [...new Set(paragraphs.flatMap((item) => item.sourceIds))]
  const sources = chosen.flatMap((id) => {
    const source = catalogue.get(id)
    return source ? [source] : []
  })
  const hasLocal = sources.some((item) => item.kind !== "web")
  const hasWeb = sources.some((item) => item.kind === "web")
  const origin = hasWeb ? hasLocal ? "research-and-web" : "web" : hasLocal ? "research" : "insufficient"
  const outcome = paragraphs.length === 0 ? "insufficient"
    : draft.outcome === "answered" && paragraphs.length === draft.paragraphs.length ? "answered" : "partial"
  if (!paragraphs.length) paragraphs.push({ kind: "context", text: fallback, sourceIds: [] })
  else if (outcome === "partial" && paragraphs.length < 4 && count + fallback.length <= 1600) {
    paragraphs.push({ kind: "context", text: fallback, sourceIds: [] })
  }

  return withSpeech({ messageId: randomUUID(), origin, outcome, paragraphs, sources, speech: null })
}

function withSpeech(answer: Answer): Answer {
  const config = getConfig()
  if (!config.speechEnabled || !config.SPEECH_SIGNING_SECRET || answer.outcome === "declined") return answer
  const text = answer.paragraphs.map((item) => item.text).join("\n\n")
  return { ...answer, speech: signSpeech(config.SPEECH_SIGNING_SECRET, answer.messageId, text) }
}
function noteAnswer(outcome: "clarification" | "declined", text: string): Answer {
  return withSpeech({
    messageId: randomUUID(), outcome, origin: "insufficient",
    paragraphs: [{ kind: "context", text, sourceIds: [] }], sources: [], speech: null,
  })
}

export async function resolveAnswer(input: ChatRequest, emit: (phase: "research" | "web") => void, signal: AbortSignal) {
  const config = getConfig()
  emit("research")
  if (!config.demo && !config.OPENAI_API_KEY) throw new Error("OpenAI configuration unavailable")
  const index = await loadResearch(process.env.NODE_ENV === "development")
  const previous = input.history.filter((item) => item.role === "user").at(-1)?.text ?? ""
  const lookup = /^(그|그러면|좀 더|왜요|어떤 뜻)/.test(input.question) && previous
    ? input.question + " " + previous : input.question
  const vector = index.embeddingModel && !config.demo
    ? await embedQuestion(lookup, signal).catch(() => undefined) : undefined
  signal.throwIfAborted()
  const chunks = rankResearch(index.chunks, lookup, vector)
  const allowed = evidenceSources(chunks)
  if (config.demo) {
    return finalizeAnswer(demoDraft(input, chunks), [...allowed, ...demoBibleRefs.map(passageSource)],
      "미리보기에서는 연구 문서의 예시와 근거를 탐색할 수 있어요. 이 질문에 대한 실제 AI 답변이나 최신 웹 확인은 OpenAI 연결이 필요합니다.")
  }
  const research = evidenceText(chunks)
  const local = await assessResearch(input, research, signal)
  if (local.kind === "refused") return noteAnswer("declined", "이 요청에 답변을 제공할 수 없어요. 성경 본문이나 가르침에 관한 다른 질문을 해 주세요.")
  if (local.kind === "clarify") return noteAnswer("clarification", local.clarification.trim().slice(0, 400) || "어떤 본문이나 인물을 말씀하시나요?")
  if (local.kind === "ready") {
    const answer = finalizeAnswer(local.draft, allowed)
    if (answer.outcome === "answered") return answer
    // A plausible local answer whose citations failed validation still needs evidence.
  }

  const query = local.publicQuery
  emit("web")
  let web: WebEvidence[]
  try {
    web = await searchWebEvidence(query, signal)
  } catch {
    signal.throwIfAborted()
    return finalizeAnswer({ ...local.draft, outcome: "partial" }, allowed, webUnavailable)
  }
  if (!web.length) return finalizeAnswer({ ...local.draft, outcome: "partial" }, allowed, webEmpty)
  const draft = await composeWithEvidence(input, research, JSON.stringify(web), signal)
  const combined = finalizeAnswer(draft, [...allowed, ...web.map((entry) => entry.source)])
  if (combined.origin === "insufficient" && local.draft.paragraphs.length) {
    return finalizeAnswer({ ...local.draft, outcome: "partial" }, allowed, webEmpty)
  }
  return combined
}
