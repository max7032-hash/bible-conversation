import { randomUUID } from "node:crypto"
import { type Answer, type AnswerParagraph, type ChatRequest, type EvidenceSource, type SongRecommendation } from "@/lib/contracts"
import { answerSpeechText } from "@/lib/answer-speech"
import { bibleNameInQuestion, bibleReferences, expandBibleAbbreviations, withoutBibleReferenceNumbers } from "@/lib/research/bible"
import { loadResearch } from "@/lib/research/retrieve"
import { bibleEntityLookup, bibleEntityMentions } from "./bible-entities"
import { answerBibleEntity } from "./bible-entity-lookup"
import { prioritizeBiblicalAnswer } from "./biblical-foundation"
import { getConfig } from "./config"
import { searchGeneralWeb, type GeneralEvidence } from "./general-web"
import { answerGeography, findGeographyQuestion } from "./geography/lookup"
import { answerAboutGod, focusesOnGod, verifyGodPassages } from "./god-questions"
import { greetingIn } from "./greetings"
import { answerFromResearch, needsRecentEvidence, passageSource, type LocalAnswer } from "./local-answer"
import { rewriteSearch, writeGroundedAnswer } from "./local-language-model"
import { recommendSongs } from "./music/recommendations"
import { answerFromNewTestament, answerFromOfficialPassages, exactNewTestamentPassages } from "./new-testament"
import { pastoralResponse } from "./pastoral-response"
import { understandQuestion } from "./question-understanding"
import { signSpeech } from "./speech-token"
import { searchWebEvidence } from "./web-evidence"
import {
  asksForDiscipleNames, birthQuestion, contextualSubject, isChristianQuestion, isContextualFollowup, isEvidenceSourceFollowup,
  isScriptureReferenceFollowup, publicSearchAllowed, requestsEvidenceSources, requestsScriptureReferences, wantsWeb, webSearchTopics,
  withoutLeadingAddress,
} from "./web-question"

const insufficient = "질문하신 내용을 직접 뒷받침할 근거를 찾지 못했어요."
const outOfScope: LocalAnswer = {
  outcome: "declined", sources: [], paragraphs: [{
    kind: "context",
    text: "이곳에서는 하나님, 예수님, 성경에 관한 질문에 답해 드려요. 마음에 걸리는 일이 있다면 그 이야기도 편하게 나눠 주세요.",
    sourceIds: [],
  }],
}
const recentNotice = "위 자료는 배경을 살펴보는 데 쓸 수 있어요. 최신 발표나 현재 상황은 확인하지 못했어요."
const recentEvidence = new Map<string, { sources: EvidenceSource[]; expires: number }>()

function priorEvidence(id?: string) {
  const item = id ? recentEvidence.get(id) : undefined
  if (item && item.expires > Date.now()) return item.sources
  return []
}

function finalizeAnswer(
  christian: boolean, showBibleReferences: boolean, local: LocalAnswer,
  notice?: string, recommendations: SongRecommendation[] = [], greetingOpening?: string,
): Answer {
  const ordered = christian ? prioritizeBiblicalAnswer(local.paragraphs, local.sources) : local.paragraphs
  const paragraphs = ordered.map((paragraph) => ({
    ...paragraph,
    text: christian && !showBibleReferences
      ? withoutBibleReferenceNumbers(paragraph.text).trim()
      : expandBibleAbbreviations(paragraph.text),
  })).filter(({ text }) => text.length > 0)
  const guidance = notice ?? (paragraphs.length === 0 ? insufficient : undefined)
  const finalParagraphs = paragraphs.slice(0, guidance ? 3 : 4)
  if (guidance) finalParagraphs.push({ kind: "context", text: guidance, sourceIds: [] })
  if (greetingOpening && finalParagraphs[0]) {
    finalParagraphs[0].text = (greetingOpening + " " + finalParagraphs[0].text).slice(0, 1600).trimEnd()
  }
  const sourceIds = new Set(finalParagraphs.flatMap((paragraph) => paragraph.sourceIds))
  const indexedSources = new Map(local.sources.map((source) => [source.id, source]))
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
  const speech = local.outcome !== "declined" && config.speechProvider && config.speechKey
    ? signSpeech(config.speechKey, messageId, text)
    : null
  return { messageId, origin, outcome: local.outcome, paragraphs: finalParagraphs, sources, showBibleReferences, recommendations, speech }
}

async function generalResults(query: string, signal: AbortSignal, subject = query): Promise<GeneralEvidence[] | null> {
  try {
    return await searchGeneralWeb(query, signal, subject)
  } catch {
    signal.throwIfAborted()
    return null
  }
}

export async function resolveAnswer(request: ChatRequest, emit: (phase: "research" | "web") => void, signal: AbortSignal) {
  emit("research")
  const greeting = greetingIn(request.question)
  if (greeting && !greeting.rest) {
    return {
      ...finalizeAnswer(false, false, {
        outcome: "answered", sources: [], paragraphs: [{ kind: "context", text: greeting.reply, sourceIds: [] }],
      }),
      greetingOnly: true,
    }
  }
  const question = greeting?.rest ?? request.question
  const history: ChatRequest["history"] = []
  let skipReply = false
  for (const turn of request.history) {
    if (turn.role === "user") {
      const earlierGreeting = greetingIn(turn.text)
      skipReply = earlierGreeting?.rest === ""
      if (!skipReply) history.push({ ...turn, text: earlierGreeting?.rest ?? turn.text })
    } else {
      if (!skipReply) history.push(turn)
      skipReply = false
    }
  }
  const reading = understandQuestion({ ...request, question, history })
  if (reading.kind === "clarification") {
    return finalizeAnswer(false, false, { outcome: "clarification", sources: [], paragraphs: [] },
      reading.text, undefined, greeting?.opening)
  }
  const input = reading.input
  const answer = await answerInterpretedQuestion(input, emit, signal, greeting?.opening)
  if (answer.sources.length) {
    if (recentEvidence.size >= 256) {
      const first = recentEvidence.keys().next().value
      if (first) recentEvidence.delete(first)
    }
    recentEvidence.set(answer.messageId, { sources: answer.sources, expires: Date.now() + 60 * 60_000 })
  }
  return !answer.interpretedQuestion && input.question !== request.question && input.question.length <= 1000 && answer.outcome !== "declined"
    ? { ...answer, interpretedQuestion: input.question }
    : answer
}

async function answerInterpretedQuestion(
  input: ChatRequest, emit: (phase: "research" | "web") => void, signal: AbortSignal, greetingOpening?: string,
) {
  const subject = contextualSubject(input).normalize("NFKC")
  const previousQuestion = input.history.findLast(({ role }) => role === "user")?.text
  const questionBody = withoutLeadingAddress(input.question)
  const chunks = (await loadResearch()).chunks
  const godAnswer = answerAboutGod(subject, chunks, previousQuestion)
  const reviewed = godAnswer ?? answerFromNewTestament(withoutLeadingAddress(subject), chunks)
  const exactNewTestament = exactNewTestamentPassages(input.question)
  const lookup = bibleEntityLookup(questionBody)
  const placeFollowup = /^(?:그\s*(?:곳|장소|지역)|거기)(?:은|는|가|의)?\s*.*(?:위치|어디|현대|오늘날|뜻|의미)/u.test(questionBody)
  const previousPlace = placeFollowup ? input.history.findLast(({ role, text }) => role === "user" && findGeographyQuestion(text))?.text : undefined
  const geography = findGeographyQuestion(questionBody) ?? (previousPlace ? findGeographyQuestion(previousPlace + " " + questionBody) : undefined)
  const christianSubject = Boolean(reviewed || geography) || isChristianQuestion(subject)
    || Boolean(isContextualFollowup(input.question) && previousQuestion && isChristianQuestion(previousQuestion))
  const referenceFollowup = isScriptureReferenceFollowup(input.question)
  const showBibleReferences = requestsScriptureReferences(input.question) &&
    (christianSubject || Boolean(lookup) || (referenceFollowup && (/성경|구절|장절|말씀/u.test(input.question)
      || Boolean(input.previousBiblePassages?.length) || Boolean(previousQuestion && isChristianQuestion(previousQuestion)))))
  const christian = christianSubject || showBibleReferences
  const question = subject
  const entityQuestion = Boolean(geography || lookup || bibleEntityMentions(question).length || asksForDiscipleNames(question)
    || /^(?:예수(?:님)?|그리스도)(?:은|는|이|가|의)?\s*(?:어떤\s*분|누구|일생|생애)/u.test(question))
  const showEvidenceSources = requestsEvidenceSources(input.question)
  const previousSources = priorEvidence(input.previousAnswerId)
  const finish = (answer: LocalAnswer, notice?: string, recommendations?: SongRecommendation[]) =>
    ({
      ...finalizeAnswer(christian, showBibleReferences, answer, notice, recommendations, greetingOpening),
      ...(entityQuestion && (answer.outcome === "answered" || answer.outcome === "partial") ? { showPlainBibleReferences: true } : {}),
      ...(showEvidenceSources && answer.sources.length ? { showEvidenceSources: true } : {}),
    })
  if (isEvidenceSourceFollowup(input.question)) {
    let sources = previousSources
    if (!sources.length && previousQuestion && !isEvidenceSourceFollowup(previousQuestion)) {
      const earlierPlace = findGeographyQuestion(previousQuestion)
      const earlierLookup = bibleEntityLookup(previousQuestion)
      const earlierResearch = answerAboutGod(previousQuestion, chunks)
        ?? answerFromNewTestament(withoutLeadingAddress(previousQuestion), chunks)
      if (earlierResearch) {
        sources = earlierResearch.sources
      } else if (earlierPlace) {
        sources = (await answerGeography(earlierPlace, { question: previousQuestion, history: [] }, signal, false)).sources
      } else if (earlierLookup?.known) {
        sources = (await answerBibleEntity(earlierLookup, { question: previousQuestion, history: [] }, signal)).sources
      }
    }
    return finish({
      outcome: sources.length ? "answered" : "clarification", sources,
      paragraphs: [{
        kind: "context",
        text: sources.length ? "앞서 답변에 사용한 자료예요." : "어떤 답변의 출처가 궁금하신가요? 확인하고 싶은 주제를 알려 주세요.",
        sourceIds: sources.slice(0, 12).map(({ id }) => id),
      }],
    })
  }
  if (showBibleReferences && referenceFollowup && !geography && !bibleReferences(input.question).length) {
    let passages = bibleReferences(input.previousBiblePassages?.join(", ") ?? "")
    if (!passages.length) passages = bibleReferences(previousSources.flatMap((source) => source.kind === "bible" ? [source.passage] : []).join(", "))
    if (!passages.length && previousQuestion && !isScriptureReferenceFollowup(previousQuestion)) {
      const earlier: ChatRequest = { question: previousQuestion, history: [] }
      const earlierPlace = findGeographyQuestion(previousQuestion)
      const earlierLookup = bibleEntityLookup(previousQuestion)
      const answered = answerAboutGod(previousQuestion, chunks)
        ?? answerFromNewTestament(withoutLeadingAddress(previousQuestion), chunks)
        ?? (earlierPlace ? await answerGeography(earlierPlace, earlier, signal, false)
        : earlierLookup?.known ? await answerBibleEntity(earlierLookup, earlier, signal)
          : isChristianQuestion(previousQuestion) ? pastoralResponse(earlier, true) ?? answerFromResearch(earlier, chunks) : undefined)
      passages = bibleReferences(answered?.sources.flatMap((source) => source.kind === "bible" ? [source.passage] : []).join(", ") ?? "")
    }
    if (!passages.length) {
      return finalizeAnswer(false, false, { outcome: "clarification", paragraphs: [], sources: [] },
        "어떤 이야기에 관한 성경 구절을 찾고 계신가요? 궁금한 주제를 알려주세요.", undefined, greetingOpening)
    }
    const sources = passages.slice(0, 8).map(passageSource)
    if (showEvidenceSources) {
      sources.push(...previousSources.filter((source) => source.kind !== "bible").slice(0, 12 - sources.length))
    }
    return finish({ outcome: "answered", sources, paragraphs: [{
      kind: "context", text: "함께 읽어 볼 성경 구절이에요.", sourceIds: sources.map(({ id }) => id),
    }] })
  }
  const requestedName = bibleNameInQuestion(input.question)
  if (requestedName && !/^누가[?!.]*$/u.test(input.question)) {
    const sources = bibleReferences(requestedName + " 1장").map(passageSource)
    return finish({ outcome: "answered", sources, paragraphs: [{
      kind: "context", text: "그 성경 약어의 전체 이름은 " + requestedName + "이에요.",
      sourceIds: sources.map(({ id }) => id),
    }] })
  }
  const pastoral = pastoralResponse(input, christian)
  if (pastoral) {
    const music = pastoral.music
    if (!music) return finish(pastoral)
    const recommendations = await recommendSongs(input.question, music.previousQuestion, music.themes, input.previousSongUrls ?? [], signal)
    const notice = music.requested && !recommendations.length ? "지금 확인한 곡 중 이 요청에 맞는 YouTube 영상을 찾지 못했어요." : undefined
    const answer = finish(pastoral, notice, recommendations)
    return music.contextQuestion && music.contextQuestion.length <= 1000
      ? { ...answer, interpretedQuestion: music.contextQuestion } : answer
  }
  if (reviewed && !wantsWeb.test(input.question)) return finish(reviewed)
  if (geography && !reviewed && !exactNewTestament.length) {
    const allowWeb = process.env.WEB_SEARCH_ENABLED !== "0" && publicSearchAllowed(input.question)
    if (allowWeb && geography.places.some(({ article, korean, indexed }) => !article && !korean && !indexed)) emit("web")
    return finish(await answerGeography(geography, input, signal, allowWeb))
  }
  if (lookup && !reviewed && !exactNewTestament.length && (lookup.known || !focusesOnGod(questionBody))
    && (!bibleReferences(input.question).length || !lookup.known)) {
    const allowed = process.env.WEB_SEARCH_ENABLED !== "0" && publicSearchAllowed(input.question)
    if (lookup.known || allowed) {
      if (!lookup.known) emit("web")
      const result = await answerBibleEntity(lookup, input, signal)
      if (!lookup.known && !lookup.explicit && !christianSubject && !result.sources.length) return finish(outOfScope)
      return finish(result)
    }
  }
  if (!christian) return finish(outOfScope)
  let local = reviewed ?? answerFromResearch(input, chunks)
  signal.throwIfAborted()
  if (local.outcome === "clarification") return finish(local, "어떤 본문이나 인물을 말씀하시는지 알려주시면 이어서 살펴볼게요.")
  if (!reviewed && focusesOnGod(questionBody) && !bibleReferences(questionBody).length
    && local.sources.some(({ kind }) => kind === "research")) {
    local = { outcome: "insufficient", paragraphs: [], sources: [] }
  }

  const latest = needsRecentEvidence.test(input.question)
  const birth = birthQuestion(question)
  const requestedWeb = wantsWeb.test(input.question)
  if (local.outcome === "answered" && !requestedWeb) return finish(local)
  const allowed = process.env.WEB_SEARCH_ENABLED !== "0" && publicSearchAllowed(input.question)
  const checkGodPassages = allowed && requestedWeb && godAnswer && !latest
  if (checkGodPassages) {
    emit("web")
    if (await verifyGodPassages(godAnswer, signal)) return finish(godAnswer, "대한성서공회 개역개정 본문과 대조했어요.")
  }
  const checkOfficial = allowed && exactNewTestament.length > 0 && local.outcome !== "answered" && !requestedWeb
  if (checkOfficial) {
    emit("web")
    const official = await answerFromOfficialPassages(input, exactNewTestament, signal)
    if (official?.outcome === "answered") return finish(official)
    if (official) local = official
  }
  const topics = allowed ? webSearchTopics(question) : []
  if (!topics.length) return finish(local, latest && local.paragraphs.length ? recentNotice : undefined)

  if (!checkOfficial && !checkGodPassages) emit("web")
  const explanatory = /왜|어떻게|원리|원인|이유|어디서|어디에|언제|관련|차이|방법/u.test(input.question)
  const broad = birth || requestedWeb || latest || explanatory || topics.some(({ kind }) => kind === "topic")
  const generalQuery = birth ? topics[0].query : question
  const [wiki, general] = await Promise.all([
    searchWebEvidence(topics, signal),
    broad ? generalResults(generalQuery, signal) : Promise.resolve([]),
  ])
  let additional: GeneralEvidence[] | null = []
  if (!birth && !general?.some(({ direct }) => direct) && (broad || !wiki.found.length) && (!wiki.found.some(({ direct }) => direct) || latest)) {
    const semantic = await rewriteSearch(question, signal)
    const alternative = semantic ?? topics.map(({ query }) => query).join(" ").slice(0, 110)
    if (alternative && alternative !== question) additional = await generalResults(alternative, signal, generalQuery)
  }
  const generalEvidence = [...(general ?? []), ...(additional ?? [])].map((item) => {
    const references = bibleReferences(item.source.title + " " + item.text)
    const target = topics.find(({ passage }) => passage && references.some(({ id }) => id === passage.id))?.passage
    return target ? { ...item, passageId: target.id, direct: true } : item
  })
  const ordered = explanatory && topics.every(({ kind }) => kind === "topic")
    ? [...generalEvidence, ...wiki.found] : [...wiki.found, ...generalEvidence]
  const aboutJesus = /(?:예수(?:님)?|그리스도)(?:께서|은|는|이|가|의)(?=\s|[,?!]|$)/u.test(question)
  const relevant = ordered.filter(({ direct, passageId, source, text }) =>
    Boolean(passageId) || (direct && (!aboutJesus || /예수|그리스도/u.test(source.title + " " + text))))
  const found = [...new Map(relevant.map((item) => [item.source.url, item])).values()].slice(0, 5)
  if (!found.length) {
    if (latest && local.paragraphs.length) return finish(local, recentNotice)
    if (local.outcome === "answered") return finish(local)
    if (wiki.unavailable && (!broad || general === null) && !additional?.length) return finish(local, local.paragraphs.length
      ? "웹 검색에 연결할 수 없어 확인한 연구 자료를 보여 드려요."
      : "웹 검색에 연결할 수 없어요. 잠시 뒤 같은 질문을 다시 보내면 검색을 다시 시도해요.")
    return finish(local)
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
