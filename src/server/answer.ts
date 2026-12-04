import { randomUUID } from "node:crypto"
import { type Answer, type AnswerParagraph, type ChatRequest, type SongRecommendation } from "@/lib/contracts"
import { answerSpeechText } from "@/lib/answer-speech"
import { bibleNameInQuestion, bibleReferences, expandBibleAbbreviations, withoutBibleReferenceNumbers } from "@/lib/research/bible"
import { loadResearch } from "@/lib/research/retrieve"
import { prioritizeBiblicalAnswer } from "./biblical-foundation"
import { getConfig } from "./config"
import { searchGeneralWeb, type GeneralEvidence } from "./general-web"
import { answerFromResearch, needsRecentEvidence, passageSource, type LocalAnswer } from "./local-answer"
import { rewriteSearch, writeGroundedAnswer } from "./local-language-model"
import { pastoralResponse } from "./pastoral-response"
import { signSpeech } from "./speech-token"
import { searchWebEvidence } from "./web-evidence"
import {
  birthQuestion, contextualSubject, isChristianQuestion, isScriptureReferenceFollowup, publicSearchAllowed,
  requestsScriptureReferences, wantsWeb, webSearchTopics, withoutLeadingAddress,
} from "./web-question"

const insufficient = "질문하신 내용은 지금 확인한 것만으로 답하기 어려워요. 궁금한 인물이나 이야기를 조금 더 알려주시면 살펴볼게요."
const generalInsufficient = "지금 확인한 정보만으로는 답하기 어려워요. 어떤 상황인지나 궁금한 범위를 조금 더 알려주시면 살펴볼게요."
const recentNotice = "위 자료는 배경을 살펴보는 데 쓸 수 있어요. 최신 발표나 현재 상황은 확인하지 못했어요."

function finalizeAnswer(
  question: string, christian: boolean, showBibleReferences: boolean, local: LocalAnswer,
  notice?: string, recommendations: SongRecommendation[] = [],
): Answer {
  const primary = christian ? prioritizeBiblicalAnswer(question, local.paragraphs, local.sources) : local
  const guidance = notice ?? (local.paragraphs.length === 0 ? christian ? insufficient : generalInsufficient : undefined)
  const paragraphs = primary.paragraphs.slice(0, guidance ? 3 : 4)
  if (guidance) paragraphs.push({ kind: "context", text: guidance, sourceIds: [] })
  const finalParagraphs = paragraphs.map((paragraph) => ({
    ...paragraph,
    text: christian && !showBibleReferences
      ? withoutBibleReferenceNumbers(paragraph.text).trim() || "질문하신 말씀의 앞뒤를 함께 살펴보면 좋겠어요."
      : expandBibleAbbreviations(paragraph.text),
  }))
  const sourceIds = new Set(finalParagraphs.flatMap((paragraph) => paragraph.sourceIds))
  const indexedSources = new Map(primary.sources.map((source) => [source.id, source]))
  const sources = [...sourceIds].flatMap((id) => {
    const source = indexedSources.get(id)
    if (!source) return []
    return [source.kind === "bible" ? source : { ...source, title: expandBibleAbbreviations(source.title) }]
  })
  const hasLocal = sources.some((source) => source.kind !== "web")
  const hasWeb = sources.some((source) => source.kind === "web")
  const limited = local.outcome === "insufficient" || local.outcome === "clarification"
  const origin = hasWeb ? hasLocal ? "research-and-web" : "web" : limited ? "insufficient" : hasLocal ? "research" : "direct"
  const messageId = randomUUID()
  const config = getConfig()
  const text = answerSpeechText(finalParagraphs, recommendations, showBibleReferences ? sources : [])
  const speech = config.speechProvider && config.speechKey
    ? signSpeech(config.speechKey, messageId, text)
    : null
  return { messageId, origin, outcome: local.outcome, paragraphs: finalParagraphs, sources, showBibleReferences, recommendations, speech }
}

async function generalResults(query: string, signal: AbortSignal): Promise<GeneralEvidence[] | null> {
  try {
    return await searchGeneralWeb(query, signal)
  } catch {
    signal.throwIfAborted()
    return null
  }
}

export async function resolveAnswer(request: ChatRequest, emit: (phase: "research" | "web") => void, signal: AbortSignal) {
  emit("research")
  const input = { ...request, question: expandBibleAbbreviations(request.question) }
  const subject = contextualSubject(input).normalize("NFKC")
  const previousQuestion = input.history.findLast(({ role }) => role === "user")?.text
  const christianSubject = isChristianQuestion(subject)
  const showBibleReferences = requestsScriptureReferences(input.question) &&
    (christianSubject || /성경|구절|장절|말씀/u.test(input.question) || Boolean(input.previousBiblePassages?.length)
      || Boolean(previousQuestion && isChristianQuestion(previousQuestion)))
  const christian = christianSubject || showBibleReferences
  const question = christian ? subject : withoutLeadingAddress(subject)
  const finish = (answer: LocalAnswer, notice?: string, recommendations?: SongRecommendation[]) =>
    finalizeAnswer(question, christian, showBibleReferences, answer, notice, recommendations)
  if (showBibleReferences && isScriptureReferenceFollowup(input.question) && !bibleReferences(input.question).length) {
    let passages = bibleReferences(input.previousBiblePassages?.join(", ") ?? "")
    if (!passages.length && previousQuestion && isChristianQuestion(previousQuestion) && !isScriptureReferenceFollowup(previousQuestion)) {
      const earlier: ChatRequest = { question: previousQuestion, history: [] }
      const answered = pastoralResponse(earlier, true) ?? answerFromResearch(earlier, (await loadResearch()).chunks)
      passages = bibleReferences(answered.sources.flatMap((source) => source.kind === "bible" ? [source.passage] : []).join(", "))
    }
    if (!passages.length) {
      return finalizeAnswer(question, false, false, { outcome: "clarification", paragraphs: [], sources: [] },
        "어떤 이야기에 관한 성경 구절을 찾고 계신가요? 궁금한 주제를 알려주세요.")
    }
    const sources = passages.slice(0, 8).map(passageSource)
    return finish({ outcome: "answered", sources, paragraphs: [{
      kind: "context", text: "함께 읽어 볼 성경 구절이에요.", sourceIds: sources.map(({ id }) => id),
    }] })
  }
  const requestedName = bibleNameInQuestion(request.question)
  if (requestedName && !/^누가[?!.]*$/u.test(input.question)) {
    const sources = bibleReferences(requestedName + " 1장").map(passageSource)
    return finish({ outcome: "answered", sources, paragraphs: [{
      kind: "context", text: "그 성경 약어의 전체 이름은 " + requestedName + "이에요.",
      sourceIds: sources.map(({ id }) => id),
    }] })
  }
  const pastoral = pastoralResponse(input, christian)
  if (pastoral) return finish(pastoral, undefined, pastoral.recommendations)
  if (!christian && /^(?:누가|그건|그게|그것|왜요)(?:\s+왜(?:요)?)?[?!.]*$/u.test(question)) {
    return finish({ outcome: "clarification", paragraphs: [], sources: [] }, "어떤 내용이나 상황을 말씀하시는지 조금 더 알려주시면 살펴볼게요.")
  }
  const local: LocalAnswer = christian ? answerFromResearch(input, (await loadResearch()).chunks)
    : { outcome: "insufficient", paragraphs: [], sources: [] }
  signal.throwIfAborted()
  if (local.outcome === "clarification") return finish(local, "어떤 본문이나 인물을 말씀하시는지 알려주시면 이어서 살펴볼게요.")

  const latest = needsRecentEvidence.test(input.question)
  const birth = christian && birthQuestion(question)
  const requestedWeb = wantsWeb.test(input.question)
  if (local.outcome === "answered" && !birth && !requestedWeb) return finish(local)
  const allowed = process.env.WEB_SEARCH_ENABLED !== "0" && publicSearchAllowed(input.question)
  const topics = allowed ? webSearchTopics(question) : []
  if (!topics.length) return finish(local, latest && local.paragraphs.length ? recentNotice : undefined)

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
    if (latest && local.paragraphs.length) return finish(local, recentNotice)
    if (local.outcome === "answered") return finish(local)
    if (wiki.unavailable && (!broad || general === null) && !additional?.length) return finish(local, local.paragraphs.length
      ? "웹 검색에 연결할 수 없어 확인한 연구 자료를 보여 드려요."
      : "웹 검색에 연결할 수 없어요. 잠시 뒤 같은 질문을 다시 보내면 검색을 다시 시도해요.")
    return finish(local, local.paragraphs.length ? undefined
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
    const candidate = webParagraphs.find(({ sourceIds }) => sourceIds.includes(found[0].source.id))
    const limit = notice ? 2 : 3
    const paragraphs = candidate ? [...local.paragraphs.slice(0, limit), candidate] : local.paragraphs
    return finish({ ...local, paragraphs, sources }, notice)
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
  const paragraphs = composed.length ? composed : [...fallback, ...localNotes].slice(0, 3)
  return finish({
    outcome: notice || exactPassageMissing || (!composed.length && found.every(({ direct }) => !direct)) ? "partial" : "answered",
    paragraphs,
    sources,
  }, notice)
}
