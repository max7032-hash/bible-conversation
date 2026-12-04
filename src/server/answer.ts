import { randomUUID } from "node:crypto"
import { type Answer, type AnswerParagraph, type ChatRequest } from "@/lib/contracts"
import { bibleReferences } from "@/lib/research/bible"
import { loadResearch } from "@/lib/research/retrieve"
import { getConfig } from "./config"
import { searchGeneralWeb, type GeneralEvidence } from "./general-web"
import { answerFromResearch, needsRecentEvidence, type LocalAnswer } from "./local-answer"
import { rewriteSearch, writeGroundedAnswer } from "./local-language-model"
import { signSpeech } from "./speech-token"
import { searchWebEvidence } from "./web-evidence"
import { birthQuestion, contextualSubject, publicSearchAllowed, wantsWeb, webSearchTopics } from "./web-question"

const insufficient = "연구 자료에서 이 질문에 바로 답할 근거를 찾기 어려웠어요. 관련 성경 구절이나 인물, 사건을 알려주시면 다시 살펴볼게요."
const recentNotice = "위 자료는 배경을 살펴보는 데 쓸 수 있어요. 최신 발표나 현재 상황은 확인하지 못했어요."

function finalizeAnswer(local: LocalAnswer, notice?: string): Answer {
  const paragraphs = [...local.paragraphs]
  if (notice || !paragraphs.length) {
    paragraphs.push({ kind: "context", text: notice ?? insufficient, sourceIds: [] })
  }
  const sourceIds = new Set(paragraphs.flatMap((paragraph) => paragraph.sourceIds))
  const sources = [...new Map(local.sources.filter((source) => sourceIds.has(source.id)).map((source) => [source.id, source])).values()]
  const hasLocal = sources.some((source) => source.kind !== "web")
  const hasWeb = sources.some((source) => source.kind === "web")
  const origin = hasWeb ? hasLocal ? "research-and-web" : "web" : hasLocal ? "research" : "insufficient"
  const messageId = randomUUID()
  const config = getConfig()
  const text = paragraphs.map((paragraph) => paragraph.text).join("\n\n")
  const speech = config.speechProvider && config.speechKey
    ? signSpeech(config.speechKey, messageId, text)
    : null
  return { messageId, origin, outcome: local.outcome, paragraphs, sources, speech }
}

async function generalResults(query: string, signal: AbortSignal): Promise<GeneralEvidence[] | null> {
  try {
    return await searchGeneralWeb(query, signal)
  } catch {
    signal.throwIfAborted()
    return null
  }
}

export async function resolveAnswer(input: ChatRequest, emit: (phase: "research" | "web") => void, signal: AbortSignal) {
  emit("research")
  const index = await loadResearch()
  signal.throwIfAborted()
  const local = answerFromResearch(input, index.chunks)
  if (local.outcome === "clarification") return finalizeAnswer(local, "어떤 본문이나 인물을 말씀하시는지 알려주시면 이어서 살펴볼게요.")

  const question = contextualSubject(input).normalize("NFKC")
  const latest = needsRecentEvidence.test(input.question)
  const birth = birthQuestion(question)
  const requestedWeb = wantsWeb.test(input.question)
  if (local.outcome === "answered" && !birth && !requestedWeb) return finalizeAnswer(local)
  const allowed = process.env.WEB_SEARCH_ENABLED !== "0" && publicSearchAllowed(input.question)
  const topics = allowed ? webSearchTopics(question) : []
  if (!topics.length) return finalizeAnswer(local, latest && local.paragraphs.length ? recentNotice : undefined)

  emit("web")
  const explanatory = /왜|어떻게|원리|원인|이유|어디서|어디에|언제|관련|차이|방법/u.test(input.question)
  const broad = birth || requestedWeb || latest || explanatory || topics.some(({ kind }) => kind === "topic")
  const lunarShape = /^달(?:은|이|도|의)?\s.+(?:둥글|둥근|구형)/u.test(question)
  const generalQuery = birth ? topics[0].query : lunarShape ? "달 둥근 이유 천체 구형 중력" : question
  const [wiki, general] = await Promise.all([
    searchWebEvidence(topics, signal),
    broad ? generalResults(generalQuery, signal) : Promise.resolve([]),
  ])
  let additional: GeneralEvidence[] | null = []
  if (!birth && !general?.length && (broad || !wiki.found.length) && (!wiki.found.some(({ direct }) => direct) || latest)) {
    const semantic = await rewriteSearch(question, signal)
    const alternative = semantic ?? topics.map(({ query }) => query).join(" ").slice(0, 110)
    if (alternative && alternative !== question) additional = await generalResults(alternative, signal)
  }
  const generalEvidence = [...(general ?? []), ...(additional ?? [])].map((item) => {
    const references = bibleReferences(item.source.title + " " + item.text)
    const target = topics.find(({ passage }) => passage && references.some(({ id }) => id === passage.id))?.passage
    return target ? { ...item, passageId: target.id, direct: true } : item
  })
  const ordered = explanatory && topics.every(({ kind }) => kind === "topic")
    ? [...generalEvidence, ...wiki.found] : [...wiki.found, ...generalEvidence]
  const found = [...new Map(ordered.map((item) => [item.source.url, item])).values()].slice(0, 5)
  if (!found.length) {
    if (latest && local.paragraphs.length) return finalizeAnswer(local, recentNotice)
    if (local.outcome === "answered") return finalizeAnswer(local)
    if (wiki.unavailable && (!broad || general === null) && !additional?.length) return finalizeAnswer(local, local.paragraphs.length
      ? "웹 검색에 연결할 수 없어 확인한 연구 자료를 보여 드려요."
      : "웹 검색에 연결할 수 없어요. 잠시 뒤 같은 질문을 다시 보내면 검색을 다시 시도해요.")
    return finalizeAnswer(local, local.paragraphs.length ? undefined
      : "지금 확인한 자료만으로는 답을 확정하기 어려워요. 궁금한 대상이나 범위를 조금 더 알려주시면 다시 찾아볼게요.")
  }

  const localNotes = local.outcome === "partial" && local.sources.length > 0 && local.sources.every(({ kind }) => kind === "bible")
    && local.sources.every(({ id }) => found.some((item) => item.passageId === id)) ? [] : local.paragraphs
  const webParagraphs: AnswerParagraph[] = found.map(({ text, source, passageId }) => ({
    kind: "context", text,
    sourceIds: [source.id, ...local.sources.filter(({ id }) => id === passageId).map(({ id }) => id)],
  }))
  const notice = latest ? recentNotice
    : topics.length > 1 && wiki.missing.length && !generalEvidence.length
      ? "위 내용은 확인할 수 있었던 부분이에요. 나머지 대상은 설명할 근거를 찾지 못했어요."
      : undefined
  const sources = [...local.sources, ...found.map(({ source }) => source)]
  if (local.outcome === "answered" && (birth || requestedWeb)) {
    const supportingIds = [found[0].source.id]
    const paragraphs = local.paragraphs.map((paragraph, index) =>
      index === 0 ? { ...paragraph, sourceIds: [...paragraph.sourceIds, ...supportingIds].slice(0, 12) } : paragraph)
    return finalizeAnswer({ ...local, paragraphs, sources }, notice)
  }

  const exactPassageMissing = topics.some(({ passage }) => passage && passage.verse !== null
    && !found.some(({ direct, passageId }) => direct && passageId === passage.id))
  const directContext = localNotes.filter(({ sourceIds }) => sourceIds.length)
  const preferred = exactPassageMissing ? wiki.found.map(({ source }) => source.id) : []
  const fallback = preferred.length
    ? webParagraphs.filter(({ sourceIds }) => preferred.some((id) => sourceIds.includes(id)))
    : webParagraphs
  const composed = !exactPassageMissing
    ? await writeGroundedAnswer(input, [...fallback, ...directContext].slice(0, 6), signal)
    : []
  const bibleIds = local.sources.filter(({ kind }) => kind === "bible").map(({ id }) => id)
  const paragraphs = composed.length
    ? composed.map((paragraph, index) => index === 0
      ? { ...paragraph, sourceIds: [...new Set([...paragraph.sourceIds, ...bibleIds])].slice(0, 12) } : paragraph)
    : [...fallback, ...localNotes].slice(0, 3)
  return finalizeAnswer({
    outcome: notice || exactPassageMissing || (!composed.length && found.every(({ direct }) => !direct)) ? "partial" : "answered",
    paragraphs,
    sources,
  }, notice)
}
