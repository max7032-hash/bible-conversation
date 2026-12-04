import { z } from "zod"
import type { EvidenceSource } from "@/lib/contracts"
import { bibleReferences } from "@/lib/research/bible"
import { matchText } from "@/lib/research/retrieve"
import type { WebTopic } from "./web-question"

type WebSource = Extract<EvidenceSource, { kind: "web" }>
type WikiPage = z.infer<typeof wikiPage>
type Evidence = { source: WebSource; text: string; direct: boolean; passageId?: string }

const wikiHost = "https://ko.wikipedia.org"
const wikiPage = z.object({
  pageid: z.int(),
  index: z.int().optional(),
  title: z.string(),
  extract: z.string().optional(),
  pageprops: z.object({ disambiguation: z.string().optional() }).optional(),
})
const wikiResponse = z.object({
  query: z.object({ pages: z.array(wikiPage).optional() }).optional(),
  error: z.object({ code: z.string() }).optional(),
})
const wikiAgent = "BibleConversation/0.2 (http://localhost:3000/) Node.js/24"
const cache = new Map<string, { expires: number; pages: WikiPage[] }>()
let retryAt = 0

async function findPages(query: string, signal: AbortSignal) {
  signal.throwIfAborted()
  const now = Date.now()
  const saved = cache.get(query)
  if (saved && saved.expires > now) return saved.pages
  if (retryAt > now) throw new Error("Public search is rate limited")

  const url = new URL("/w/api.php", wikiHost)
  url.search = new URLSearchParams({
    action: "query", generator: "search", gsrsearch: query, gsrnamespace: "0", gsrlimit: "5",
    prop: "extracts|pageprops", ppprop: "disambiguation",
    exintro: "1", explaintext: "1", exlimit: "5", exchars: "520",
    format: "json", formatversion: "2",
  }).toString()
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": wikiAgent },
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(5500)]),
  })
  if (response.status === 429) {
    const header = response.headers.get("retry-after")
    const seconds = header && /^\d+$/.test(header) ? Number(header) * 1000
      : header ? Date.parse(header) - Date.now() : Number.NaN
    retryAt = Date.now() + (Number.isFinite(seconds) ? Math.max(1000, seconds) : 60_000)
  }
  if (!response.ok) throw new Error("Public search unavailable")
  const data = wikiResponse.parse(await response.json())
  if (data.error) throw new Error("Public search rejected")
  const pages = data.query?.pages ?? []
  if (cache.size >= 80) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(query, { expires: Date.now() + (pages.length ? 30 * 60_000 : 60_000), pages })
  return pages
}

const sentences = new Intl.Segmenter("ko", { granularity: "sentence" })
const religiousContext = /사도|성경|성서|복음|기독교|그리스도|이스라엘|예언자|선지자|교회|신학|하나님|수도원|장로교|구약|신약/
const describesWork = /(?:그린|그려진)\s*(?:회화|그림)|(?:서신|영화|회화|소설|뮤지컬|연극|드라마|음반)(?:으로|이다|이었다|다[.])/

function leadSentences(extract: string) {
  const text = extract.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim()
  if (!text) return ""
  const complete = [...sentences.segment(text)].map(({ segment }) => segment.trim())
    .filter((sentence) => /[.!?]$/.test(sentence) && /[가-힣]/u.test(sentence))
  const lead = complete.slice(0, 2).join(" ")
  if (lead && lead.length <= 490) return lead
  const first = complete[0]
  return first && first.length <= 490 ? first : ""
}

function relevantPages(pages: WikiPage[], topic: WebTopic) {
  const target = topic.passage
  const terms = topic.terms.map(matchText)
  const titleTopic = terms.join("")
  return pages.flatMap((page) => {
    const lead = leadSentences(page.extract ?? "")
    if (!lead || page.pageprops?.disambiguation !== undefined || /동음이의/.test(page.title)) return []
    const title = matchText(page.title)
    const body = matchText(lead)
    const biblical = religiousContext.test(page.title + " " + lead)
    const titleHits = terms.filter((term) => title.includes(term)).length
    const hits = terms.filter((term) => title.includes(term) || body.includes(term)).length

    if (target) {
      const canonical = page.title.replace(/(\S+)의\s+복음서/g, "$1복음")
      const matched = bibleReferences(canonical).find((ref) => ref.book === target.book && ref.chapter === target.chapter)
      if (!matched || (matched.verse !== null && matched.verse !== target.verse)) return []
      const direct = target.verse === matched.verse && target.endChapter === target.chapter && target.endVerse === target.verse
      return [{ page, lead, score: direct ? 20 : 10, direct }]
    }
    if (title !== titleTopic && describesWork.test(lead.slice(0, 230))
      && !/(?:영화|회화|그림|작품|서신|소설|음반|뮤지컬|드라마)/.test(topic.query)) return []
    if (!hits || (hits < Math.min(2, terms.length) && !titleHits)) return []
    if ((topic.kind === "faith" || topic.kind === "history") && !biblical && title !== titleTopic) return []
    if (topic.kind === "person" && !titleHits && !biblical) return []
    if (!titleHits && hits < 2 && !biblical) return []
    const alias = topic.kind === "person" && terms.length === 1 && body.slice(0, 95).includes(terms[0]) && biblical
    const score = (title === titleTopic ? 15 : 0) + titleHits * 4 + hits * 2 + (biblical ? 3 : 0) + (alias ? 5 : 0)
      + (page.index === 1 ? 2 : 0)
    return [{ page, lead, score, direct: hits === terms.length }]
  }).sort((a, b) => b.score - a.score || (a.page.index ?? 99) - (b.page.index ?? 99))
}

export async function searchWebEvidence(topics: WebTopic[], signal: AbortSignal) {
  const found: Evidence[] = []
  const missing: string[] = []
  let unavailable = false
  const retrievedOn = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date())
  for (const topic of topics) {
    let pages: WikiPage[]
    try {
      pages = await findPages(topic.query, signal)
    } catch {
      signal.throwIfAborted()
      unavailable = true
      missing.push(topic.query)
      continue
    }
    const best = relevantPages(pages, topic)[0]
    if (!best) {
      missing.push(topic.query)
      continue
    }
    found.push({
      source: {
        id: "web:wikipedia:" + best.page.pageid, kind: "web", title: best.page.title + " · 한국어 위키백과", retrievedOn,
        url: new URL("/wiki/" + encodeURIComponent(best.page.title.replaceAll(" ", "_")), wikiHost).href,
      },
      text: topic.passage && !best.direct ? "해당 장의 배경이에요. " + best.lead : best.lead,
      direct: best.direct,
      passageId: topic.passage?.id,
    })
  }
  return { found: [...new Map(found.map((item) => [item.source.id, item])).values()], missing, unavailable }
}
