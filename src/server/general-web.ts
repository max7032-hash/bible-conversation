import { createHash } from "node:crypto"
import { parse, type DefaultTreeAdapterTypes } from "parse5"
import type { EvidenceSource } from "@/lib/contracts"
import { matchText, questionTerms } from "@/lib/research/retrieve"
import { publicSearchAllowed } from "./web-question"

type HtmlNode = DefaultTreeAdapterTypes.Node
type WebSource = Extract<EvidenceSource, { kind: "web" }>
export type GeneralEvidence = { source: WebSource; text: string; direct: boolean; passageId?: string }

const searchOrigin = "https://html.duckduckgo.com"
const resultCache = new Map<string, { expires: number; results: GeneralEvidence[] }>()
const limit = 450_000
const segmenter = new Intl.Segmenter("ko", { granularity: "sentence" })
const shortNoun = /^(달|해|빛|물|땅|별|불|숨)(?:은|는|이|가|도|의|을|를|에)?(?=\s|$)/u

function attribute(node: HtmlNode, name: string) {
  if ("attrs" in node) return node.attrs.find((attr) => attr.name === name)?.value
}

function children(node: HtmlNode): HtmlNode[] {
  return "childNodes" in node ? node.childNodes : []
}

function collect(node: HtmlNode, className: string): HtmlNode[] {
  if (attribute(node, "class")?.split(/\s+/u).includes(className)) return [node]
  return children(node).flatMap((child) => collect(child, className))
}

function nodeText(node: HtmlNode): string {
  if ("value" in node) return node.value
  return children(node).map(nodeText).join("")
}

function sourceExcerpt(snippet: HtmlNode) {
  const text = nodeText(snippet).replace(/\s+/gu, " ").trim()
    .replace(/^\d{1,2}(?:\.\d{1,2})+[.)]?\s+(?=[가-힣]{2,}\s)/u, "")
  const sentences = [...segmenter.segment(text)].map(({ segment }) => segment.trim())
    .filter((sentence) => sentence.length >= 20 && !/[?？]$/u.test(sentence)
      && !/(?:알아보겠습니다|살펴보겠습니다|소개합니다|설명드리겠습니다)[.!]?$/u.test(sentence))
  const excerpt = sentences.slice(0, 2).join(" ")
  return excerpt.length > 330 ? excerpt.slice(0, 327).replace(/\s+\S*$/u, "") + "…" : excerpt
}

function resultTerms(query: string) {
  return questionTerms(query).slice(0, 14).map((term) => {
    const short = term.replace(/(?:인가요|는가요|인가|가요|나요|해요|도|는|은|이|가)$/u, "")
    return short !== term && (short.length >= 2 || /^(?:달|해|빛|물|땅|별|불|숨)$/u.test(short))
      ? [matchText(term), matchText(short)] : [matchText(term)]
  })
}
function validDestination(value: string) {
  try {
    const link = new URL(value, searchOrigin)
    const redirected = /(?:^|\.)duckduckgo\.com$/iu.test(link.hostname) && link.pathname === "/l/"
      ? link.searchParams.get("uddg") : null
    const url = redirected ? new URL(redirected) : link
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")
      || /^[\d.]+$/.test(url.hostname) || /(?:^|\.)(?:localhost|local|duckduckgo\.com)$/i.test(url.hostname)) return
    url.hash = ""
    return url
  } catch {
    return
  }
}

async function boundedHtml(response: Response) {
  const reader = response.body?.getReader()
  if (!reader) return ""
  const decoder = new TextDecoder()
  let output = ""
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return output + decoder.decode()
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        throw new Error("Search response too large")
      }
      output += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

export async function searchGeneralWeb(query: string, signal: AbortSignal, subject = query): Promise<GeneralEvidence[]> {
  const clean = query.normalize("NFKC").replace(/[^\p{L}\p{N}\s·:–-]/gu, " ").replace(/\s+/gu, " ").trim().slice(0, 150)
  if (clean.length < 2 || !publicSearchAllowed(query)) return []
  signal.throwIfAborted()
  const cacheKey = clean + "\n" + subject
  const cached = resultCache.get(cacheKey)
  if (cached && cached.expires > Date.now()) return cached.results
  const url = new URL("/html/", searchOrigin)
  url.search = new URLSearchParams({ q: clean, kl: "kr-kr" }).toString()
  const response = await fetch(url, {
    headers: { Accept: "text/html", "User-Agent": "BibleConversation/0.3 (http://localhost:3000/)" },
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(6400)]),
  })
  if (response.status !== 200) {
    await response.body?.cancel().catch(() => undefined)
    throw new Error("General web search unavailable")
  }
  const tree = parse(await boundedHtml(response))
  const retrievedOn = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date())
  const terms = resultTerms(subject)
  const focus = shortNoun.exec(subject)?.[1]
  const exactNoun = focus ? new RegExp("(?<![\\p{L}])" + focus +
    "(?:에서는|에서|에도|처럼|까지|은|는|이|가|도|의|을|를|에|과|와|로)?(?![\\p{L}])", "u") : null
  const seen = new Set<string>()
  const results = collect(tree, "result").flatMap((item, position) => {
    const [anchor] = collect(item, "result__a")
    const [snippet] = collect(item, "result__snippet")
    if (!anchor || !snippet) return []
    const url = validDestination(attribute(anchor, "href") ?? "")
    const title = nodeText(anchor).replace(/\s+/gu, " ").trim().slice(0, 160)
    const text = sourceExcerpt(snippet)
    if (!url || !title || text.length < 25 || seen.has(url.href)) return []
    if (exactNoun && !exactNoun.test(title + " " + text)) return []
    const content = matchText(title + " " + text)
    const hits = terms.filter((variants) => variants.some((term) => content.includes(term))).length
    if (terms.length && !hits) return []
    seen.add(url.href)
    const id = "web:search:" + createHash("sha256").update(url.href).digest("hex").slice(0, 24)
    const source: WebSource = { id, kind: "web", title, url: url.href, retrievedOn }
    const primary = /(?:^|\.)bskorea\.or\.kr$|^bible\.usccb\.org$|(?:\.gov|\.edu|\.ac\.kr)$/i.test(url.hostname)
    return [{ score: hits * 2 + (primary ? 2 : 0) - position * .15, item: { source, text, direct: hits > 0 && hits >= Math.min(2, terms.length) } }]
  }).sort((a, b) => b.score - a.score).map(({ item }) => item)
  const selected = results.slice(0, 5)
  if (resultCache.size >= 64) {
    const oldest = resultCache.keys().next().value
    if (oldest !== undefined) resultCache.delete(oldest)
  }
  resultCache.set(cacheKey, { expires: Date.now() + (selected.length ? 15 * 60_000 : 45_000), results: selected })
  return selected
}
