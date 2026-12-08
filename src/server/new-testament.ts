import type { ChatRequest, EvidenceSource } from "@/lib/contracts"
import { bibleReferences, books, type BibleRef } from "@/lib/research/bible"
import type { ResearchChunk } from "@/lib/research/chunks"
import { officialPassage } from "./bible-entity-lookup"
import { needsRecentEvidence, passageSource, type LocalAnswer } from "./local-answer"
import { writeGroundedAnswer } from "./local-language-model"

const newTestamentBooks = books.slice(39)
const bookIds = new Set(newTestamentBooks.map(({ id }) => id))
const topicEnding = "(?=$|[\\s,.?!’”]|(?:에서는|에서|이라면|이라고|이라는|이란|으로|에게|께서|[은는이가을를의에도와과로])(?=$|[\\s,.?!’”]))"
const overviewIntent = /^(?:(?:에서는|에서|은|는|이|가|의|에|을|를)?\s*)?(?:(?:전체|주요|핵심|간단히|간단하게|쉽게)\s*)?(?:(?:의\s*)?(?:개요|요약|줄거리|내용|구성|소개|핵심|주제)(?:은|는|을|를)?\s*(?:좀\s*)?(?:이\s*뭐|뭐|무엇|설명|정리|알려|말해|소개)?.*|(?:어떤|무슨)\s*(?:책|내용|이야기)(?:이에요|인가요|이지|이야|예요)?|(?:설명|정리|알려|소개)(?:\s*해)?(?:\s*(?:줘|주세요))?)?[?!.]*$/u
const specificIntent = /왜|어떻게|누구|어디|언제|[‘“"']|(?:단어|이름|표현).{0,8}(?:뜻|의미)/u
const ordinaryRequest = /날씨|맛집|식당|주가|전화번호|항공편|영화\s*추천|복권|로또|파이썬|코드\s*작성/u

type ReviewedTopic = { chunk: ResearchChunk; matches: { pattern: RegExp; size: number }[] }
const topicCache = new WeakMap<readonly ResearchChunk[], ReviewedTopic[]>()

function topics(chunks: readonly ResearchChunk[]) {
  const cached = topicCache.get(chunks)
  if (cached) return cached
  const result = chunks.filter(({ section, cells }) => (section === "39.3" || section === "42.2") && Boolean(cells?.[3])).map((chunk) => ({
    chunk,
    matches: (chunk.cells?.[3] ?? "").split(", ").map((phrase) => {
      const stem = phrase.endsWith("~")
      const label = stem ? phrase.slice(0, -1) : phrase
      const escaped = label.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&").replace(/\s+/gu, "\\s*")
      return { pattern: new RegExp("(?<![\\p{L}\\p{N}])" + escaped + (stem ? "" : topicEnding), "u"), size: label.length }
    }),
  }))
  topicCache.set(chunks, result)
  return result
}

export function reviewedAnswer(chunk: ResearchChunk, text: string, refs = chunk.refs): LocalAnswer {
  const sources: EvidenceSource[] = [
    ...refs.slice(0, 8).map(passageSource),
    { id: chunk.id, kind: "research", section: chunk.section, title: chunk.title },
    ...chunk.links.slice(0, 3).map((link, i): EvidenceSource => ({
      ...link, id: chunk.id + ":source:" + i, kind: "research", section: chunk.section,
    })),
  ]
  return { outcome: "answered", sources, paragraphs: [{ kind: "biblical", text, sourceIds: sources.map(({ id }) => id) }] }
}

function requestedIsCovered(target: BibleRef, supporting: BibleRef) {
  return target.book === supporting.book && target.chapter === supporting.chapter
    && target.endChapter === supporting.endChapter && (target.verse === null
      || supporting.verse !== null && supporting.verse <= target.verse
        && (supporting.endVerse ?? supporting.verse) >= (target.endVerse ?? target.verse))
}

export function answerReviewedTopic(question: string, chunks: readonly ResearchChunk[], section: string, bookId?: string) {
  const refs = bibleReferences(question)
  const candidates = topics(chunks).filter(({ chunk }) => chunk.section === section &&
    (refs.length ? refs.every((ref) => chunk.refs.some((candidate) => requestedIsCovered(ref, candidate)))
      : !bookId || chunk.refs.some((ref) => ref.book === bookId)))
    .map(({ chunk, matches }) => ({ chunk, size: Math.max(0, ...matches.filter(({ pattern }) => pattern.test(question)).map(({ size }) => size)) }))
    .filter(({ size }) => size > 0).sort((left, right) => right.size - left.size)
  const best = candidates[0]?.chunk
  if (best?.cells?.[1]) return reviewedAnswer(best, best.cells[1], [...new Map([...refs, ...best.refs].map((ref) => [ref.id, ref])).values()])
}

export function answerFromNewTestament(input: string, chunks: readonly ResearchChunk[]): LocalAnswer | undefined {
  if (needsRecentEvidence.test(input) || ordinaryRequest.test(input)) return
  const question = input.replace(/[.!?]?\s+(?:(?:그리고|또)\s+)?(?:자료(?:의)?\s*)?출처(?:를|도|는)?\s*(?:함께\s*)?(?:알려|보여|말해)[가-힣\s]*[.!?]*$/u, "").trim()
  const refs = bibleReferences(question)
  const book = newTestamentBooks.find(({ name }) => question.includes(name))
  const remainder = book ? question.replace(book.name, "").trim() : ""
  const wholeTestament = /^(?:신약(?:\s*성경)?)(?:\s*(?:은|는|이|가|의|을|를))?\s*(?:이란|뭐(?:야|예요|죠)|무엇(?:인가요|이죠))?[?!.]*$/u.test(question)
    || /^신약(?:\s*성경)?(?:은|이|의|을)?\s+/u.test(question)
      && overviewIntent.test(question.replace(/^신약(?:\s*성경)?/u, "").trim()) && !specificIntent.test(question)
  if (!refs.length && wholeTestament) {
    const overview = chunks.find(({ section }) => section === "39.1")
    if (overview?.cells?.[1]) return reviewedAnswer(overview, overview.cells[1])
  }
  if (book && !refs.length && overviewIntent.test(remainder) && !specificIntent.test(remainder)) {
    const outline = chunks.find(({ section, title }) => section === "3.8" && title.endsWith(" " + book.name))
    const firstChapter = chunks.find(({ section, refs: anchors }) => section === "39.2" && anchors[0]?.book === book.id)
    if (outline && firstChapter?.cells?.[1]) {
      const [, structure] = outline.text.split(" · ")
      const summary = book.name + "의 큰 흐름은 다음과 같아요. " + (structure ?? "") + ". " + firstChapter.cells[1]
      return reviewedAnswer(outline, summary)
    }
  }
  if (book && refs.length === 1 && refs[0].verse === null && !specificIntent.test(remainder)) {
    const tail = remainder.replace(/^\d{1,3}(?:\s*[-–—~]\s*\d{1,3})?\s*장?\s*/u, "")
    if (overviewIntent.test(tail)) {
      const ref = refs[0]
      const chapters = chunks.filter(({ section, refs: anchors }) => section === "39.2" && anchors.some((anchor) =>
        anchor.book === ref.book && anchor.chapter >= ref.chapter && anchor.chapter <= ref.endChapter))
      if (chapters.length && chapters.length <= 4) {
        const results = chapters.map((chapter) => reviewedAnswer(chapter,
          (chapters.length === 1 ? book.name + "에서는 " : (chapter.cells?.[0] ?? "") + "에서는 ") + (chapter.cells?.[1] ?? "")))
        return { outcome: "answered", sources: results.flatMap(({ sources }) => sources), paragraphs: results.flatMap(({ paragraphs }) => paragraphs) }
      }
    }
  }

  return answerReviewedTopic(question, chunks, "39.3", book?.id)
}

export function exactNewTestamentPassages(question: string) {
  const refs = bibleReferences(question)
  return refs.length > 0 && refs.length <= 3
    && refs.every(({ book, verse, chapter, endChapter }) => bookIds.has(book) && verse !== null && chapter === endChapter) ? refs : []
}

export async function answerFromOfficialPassages(input: ChatRequest, refs: readonly BibleRef[], signal: AbortSignal): Promise<LocalAnswer | undefined> {
  const checked = await Promise.all(refs.map(async (ref) => {
    try {
      return { ref, verses: await officialPassage(ref, signal) }
    } catch {
      signal.throwIfAborted()
      return { ref, verses: [] }
    }
  }))
  if (checked.some(({ verses }) => !verses.length)) return
  const sources = checked.map(({ ref }) => passageSource(ref))
  if (/(?:읽어|보여|링크|인용)/u.test(input.question) && !/뜻|의미|무슨|설명|왜|어떻게/u.test(input.question)) {
    return { outcome: "answered", sources, paragraphs: [{
      kind: "biblical", text: "요청하신 개역개정 성경 구절이에요.", sourceIds: sources.map(({ id }) => id),
    }] }
  }
  const materials = checked.map(({ ref, verses }) => ({
    text: verses.map(({ text }) => text).join(" "),
    sourceIds: [ref.id],
  }))
  const composed = await writeGroundedAnswer(input, materials, signal, "scripture")
  if (composed.length) return { outcome: "answered", sources, paragraphs: composed }
  return {
    outcome: "partial", sources, paragraphs: checked.map(({ ref, verses }) => {
      const titles = [...new Set(verses.map(({ heading }) => heading).filter(Boolean))]
      const context = titles.length ? "요청하신 절은 " + titles.map((title) => "‘" + title + "’").join(", ") + " 대목에 있어요. " : ""
      return { kind: "biblical", text: context + "질문하신 세부 내용의 뜻은 지금 확인한 근거만으로 설명하기 어려워요.", sourceIds: [ref.id] }
    }),
  }
}
