import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { bibleReferences, overlaps } from "./bible"
import { parseResearch, ResearchIndexSchema, researchHash, INDEX_VERSION, type ResearchChunk, type ResearchIndex } from "./chunks"

const commonWords = new Set([
  "대한", "대해", "관련", "관계", "무슨", "무엇", "어떤", "어떻게", "언제", "누가", "누구", "의미", "설명", "해석", "내용", "이야기",
  "알려", "말해", "말씀", "주세요", "있나", "있을까", "있나요", "인가요", "인가", "예수", "예수님", "성경", "기독교",
  "그런데", "그럼", "그러면", "그러니까", "이유", "왜요", "정리", "최신", "지금", "현재", "오늘", "이번", "최근", "올해",
  "저는", "제가", "개인", "고민", "다니", "해설", "개요", "관련해", "알려주세요", "말씀해주세요",
  "차이", "차이점", "다른", "다른가요", "뜻", "무슨일", "중심", "필요", "정보", "있었나요", "말해줘", "설명해줘",
  "가장", "왜", "뭐", "뭐였나요", "예수님의", "예수님께서", "성경의",
])
const generalTopics = new Set(["교회", "역사", "사건", "가르침", "사람", "본문", "연구", "발표", "장절", "때문", "주요"])
const fixedTerms = new Set(["십자가", "빌라도", "여호와", "유대교", "천로역정"])

function words(input: string) {
  return input.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

function stemWord(word: string) {
  if (fixedTerms.has(word)) return word
  const stem = word.replace(/(?:에서는|에서의|이란|란|인가요|인가|인데요|이에요|예요|이었나요|했나요|하나요|였나요|였는지|에서|에는|보다|에게|까지|부터|처럼|하고|이며|이라|인데|[은는이가을를와과도로에])$/u, "")
  return /[가-힣]/.test(word) && stem.length >= 2 ? stem : word
}

export function questionTerms(input: string) {
  return [...new Set(words(input).map(stemWord).filter((word) =>
    !commonWords.has(word) && /\p{L}/u.test(word) && word.length >= 2))]
}

function indexedWords(input: string) {
  const tokens = words(input)
  return new Set([...tokens, ...tokens.map(stemWord)])
}

export function matchText(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")
}

export function rankResearch(chunks: readonly ResearchChunk[], question: string) {
  const expanded = /평양\s*대부흥/.test(question) ? question + " 1907년 장대현교회 원산"
    : /유아\s*세례/.test(question) ? question + " 유아세례" : question
  const terms = questionTerms(expanded).filter((term) => !generalTopics.has(term)).slice(0, 20)
  const requested = bibleReferences(question)
  return chunks.filter(({ section }) => !section.startsWith("39.") && !section.startsWith("42.")).map((chunk) => {
    const title = indexedWords(chunk.title)
    const body = indexedWords(chunk.text)
    const exact = Math.max(0, ...chunk.refs.flatMap((ref) => requested.map((target) => {
      if (ref.id === target.id) return 4
      if (!overlaps(ref, target)) return 0
      if (ref.verse !== null && ref.endChapter === ref.chapter) return 3
      return target.verse === null ? 2 : 1
    })))
    const titleHits = terms.filter((term) => title.has(term)).length
    const hits = terms.filter((term) => body.has(term) || title.has(term)).length
    const score = terms.reduce((total, term) => total + (title.has(term) ? 6 : body.has(term) ? 2 : 0), 0)
    return { chunk, exact, hits, titleHits, score }
  }).filter((row) => row.exact > 0 || row.hits > 0)
    .sort((a, b) => b.exact - a.exact || b.score - a.score)
}

let cached: Promise<ResearchIndex> | undefined

async function readResearch(): Promise<ResearchIndex> {
  const markdown = await readFile(join(process.cwd(), "research.md"), "utf8")
  const hash = researchHash(markdown)
  try {
    const raw = await readFile(join(process.cwd(), ".generated", "research-index.json"), "utf8")
    const index = ResearchIndexSchema.safeParse(JSON.parse(raw))
    if (index.success && index.data.hash === hash) return index.data
  } catch {
    // The source document can be used when the generated index is unavailable.
  }
  return ResearchIndexSchema.parse({ version: INDEX_VERSION, hash, chunks: parseResearch(markdown) })
}

export function loadResearch(): Promise<ResearchIndex> {
  if (process.env.NODE_ENV === "development") return readResearch()
  cached ??= readResearch().catch((error) => {
    cached = undefined
    throw error
  })
  return cached
}
