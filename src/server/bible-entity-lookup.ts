import { parse, type DefaultTreeAdapterTypes } from "parse5"
import type { ChatRequest } from "@/lib/contracts"
import { bibleReferences, type BibleRef } from "@/lib/research/bible"
import type { BibleEntityLookup } from "./bible-entities"
import { passageSource, type LocalAnswer } from "./local-answer"

type Node = DefaultTreeAdapterTypes.Node
type Verse = { number: number; text: string; heading: string }
type Match = { ref: BibleRef; text: string; heading: string }
const officialSearch = "https://www.bskorea.or.kr/bible/search.ajax.php"

function children(node: Node) {
  return "childNodes" in node ? node.childNodes : []
}

function hasClass(node: Node, name: string) {
  return "attrs" in node && Boolean(node.attrs.find((attribute) => attribute.name === "class")?.value.split(/\s+/u).includes(name))
}

function plainText(node: Node): string {
  if (node.nodeName === "#text" && "value" in node) return node.value
  if (["script", "style"].includes(node.nodeName) || ["number", "comment", "D2"].some((name) => hasClass(node, name))) return ""
  return children(node).map(plainText).join("")
}

function* elements(node: Node): Generator<Node> {
  yield node
  for (const item of children(node)) yield* elements(item)
}

function chapterVerses(html: string) {
  const verses = new Map<number, Verse>()
  let heading = ""
  for (const node of elements(parse(html))) {
    if (hasClass(node, "smallTitle")) heading = plainText(node).replace(/\s+/gu, " ").trim()
    const marker = children(node).find((item) => hasClass(item, "number"))
    if (!marker) continue
    const number = Number(children(marker).map(plainText).join("").trim())
    const text = plainText(node).replace(/\s+/gu, " ").trim()
    if (number > 0 && text && !verses.has(number)) verses.set(number, { number, text, heading })
  }
  return verses
}

async function officialHtml(url: URL, signal: AbortSignal) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(4_000)]) })
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => undefined)
    throw new Error("Bible publisher request failed")
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let content = ""
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return content + decoder.decode()
      size += value.byteLength
      if (size > 250_000) {
        await reader.cancel()
        throw new Error("Bible publisher response too large")
      }
      content += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

export async function officialPassage(ref: BibleRef, signal: AbortSignal) {
  const start = ref.verse
  if (start === null || ref.endChapter !== ref.chapter) return []
  const verses = chapterVerses(await officialHtml(new URL(ref.url), signal))
  const end = ref.endVerse ?? start
  if (!verses.has(start) || !verses.has(end)) return []
  return [...verses.values()].filter(({ number }) => number >= start && number <= end).slice(0, 12)
}

async function findMentions(name: string, question: string, signal: AbortSignal) {
  const url = new URL(officialSearch)
  url.search = new URLSearchParams({ version: "GAE", keyword: name }).toString()
  const html = await officialHtml(url, signal)
  const refs = bibleReferences([...html.matchAll(/>\[([가-힣\d\s:–-]+)\]<\/span>/gu)].map((match) => match[1]).join(", "))
    .filter(({ verse }) => verse !== null)
  const mentionedBook = ({ label }: BibleRef) => question.includes(label.split(" ")[0])
  const ordered = [...refs.filter(mentionedBook), ...refs.filter((ref) => !mentionedBook(ref))]
  const chapters = new Map<string, BibleRef[]>()
  for (const ref of ordered) {
    const key = ref.book + ":" + ref.chapter
    const same = chapters.get(key)
    if (same) same.push(ref)
    else if (chapters.size < 4) chapters.set(key, [ref])
  }
  const namePattern = name.replace(/\s+/gu, "\\s*")
  const named = new RegExp("(?<![\\p{L}\\p{N}])" + namePattern +
    "(?:에게서|이라고|이라는|이라|에게|에서|으로|부터|와|과|은|는|이|가|을|를|의|에|로|도|라)?(?![\\p{L}\\p{N}])", "u")
  const found = await Promise.all([...chapters.values()].map(async (chapter): Promise<Match | undefined> => {
    try {
      const first = chapter[0]
      const verses = chapterVerses(await officialHtml(new URL(first.url), signal))
      for (const ref of chapter) {
        const verse = ref.verse === null ? undefined : verses.get(ref.verse)
        if (verse && named.test(verse.text)) return { ref, text: verse.text.slice(0, 270), heading: verse.heading.slice(0, 90) }
      }
    } catch {
      signal.throwIfAborted()
    }
  }))
  return { matches: found.flatMap((item) => item ? [item] : []), foundCandidates: chapters.size > 0 }
}

function verifiedDescription(lookup: BibleEntityLookup, matches: readonly Match[], topic: string) {
  const name = lookup.name.replace(/\s+/gu, "\\s*")
  const relation = new RegExp("([가-힣]{2,12})의\\s*(아들|딸|아내|남편|손자|누이|동생)\\s*" + name, "u")
  const role = new RegExp("(?:^|\\s)(여선지자|선지자|사도|제사장|총독|왕)\\s*" + name, "u")
  const fellow = new RegExp("(?:신실하고\\s*사랑을\\s*받는|사랑을\\s*받는|신실한)\\s*형제\\s*" + name, "u")
  const stayed = new RegExp("(?<![\\p{L}])([가-힣]{2,8})(?:이|가|은|는)\\s+[^.!?]{0,32}?" + name
    + "(\\s+(?:요새|광야|성읍|동굴))?(?:에서는|에서|에)\\s*(?:머물|머무|숨)", "u")
  const ending = (word: string) => (word.charCodeAt(word.length - 1) - 0xac00) % 28
  const asRole = (word: string) => word + ([0, 8].includes(ending(word)) ? "로" : "으로")
  for (const match of matches) {
    const book = match.ref.label.split(" ")[0]
    if (lookup.hint === "place") {
      const location = stayed.exec(match.text)
      if (location) {
        const visitor = location[1] + (ending(location[1]) ? "이" : "가")
        return { text: topic + " " + book + "에서 " + visitor + " 머물렀던 곳으로 나와요.", id: match.ref.id }
      }
    } else {
      const relative = relation.exec(match.text)
      if (relative) return { text: topic + " " + book + "에서 " + relative[1] + "의 " + asRole(relative[2]) + " 소개돼요.", id: match.ref.id }
      const title = role.exec(match.text)?.[1]
      if (title) return { text: topic + " " + book + "에서 " + asRole(title) + " 소개돼요.", id: match.ref.id }
      if (fellow.test(match.text)) return { text: topic + " " + book + "에서 신실한 믿음의 형제로 소개돼요.", id: match.ref.id }
    }
  }
}

export async function answerBibleEntity(lookup: BibleEntityLookup, input: ChatRequest, signal: AbortSignal): Promise<LocalAnswer> {
  if (lookup.known) {
    const groups = lookup.known.map(({ passages, description }) => ({
      sources: bibleReferences(passages).map(passageSource), description,
    }))
    return {
      outcome: "answered", sources: groups.flatMap(({ sources }) => sources),
      paragraphs: groups.map(({ sources, description }) => ({
        kind: "biblical", text: description, sourceIds: sources.map(({ id }) => id),
      })),
    }
  }

  function insufficient(text: string): LocalAnswer {
    return { outcome: "insufficient", sources: [], paragraphs: [{ kind: "context", text, sourceIds: [] }] }
  }
  let matches: Match[]
  try {
    const result = await findMentions(lookup.name, input.question, signal)
    matches = result.matches
    if (!matches.length) {
      return insufficient(result.foundCandidates
        ? "검색 결과에 후보가 있었지만 ‘" + lookup.name + "’이 나오는 절을 확인하지 못했어요. 알고 계신 성경 책이나 다른 표기를 알려 주시겠어요?"
        : "개역개정에서 ‘" + lookup.name + "’이라는 이름을 찾지 못했어요. 다른 이름으로도 불렸는지, 또는 어느 성경 책에서 보셨는지 알려 주시겠어요?")
    }
  } catch {
    signal.throwIfAborted()
    return insufficient("지금 대한성서공회의 검색에 연결하기 어려워요. 알고 계신 성경 책이나 이야기의 단서를 알려 주시면 살펴볼게요.")
  }

  const sources = matches.map(({ ref }) => passageSource(ref))
  const books = [...new Set(matches.map(({ ref }) => ref.label.split(" ")[0]))]
  const headings = [...new Set(matches.map(({ heading }) => heading).filter(Boolean))].slice(0, 2)
  const particle = (lookup.name.charCodeAt(lookup.name.length - 1) - 0xac00) % 28 === 0 ? "는" : "은"
  const topic = "‘" + lookup.name + "’" + particle
  const fact = verifiedDescription(lookup, matches, topic)
  const fallback = topic + " " + books.join(", ") + "에 나와요."
    + (headings.length ? " " + headings.map((heading) => "‘" + heading + "’").join(", ") + " 대목에서 그 이름을 확인할 수 있어요." : "")
  return {
    outcome: fact ? "answered" : "partial",
    sources,
    paragraphs: [{
      kind: "biblical", text: fact?.text ?? fallback,
      sourceIds: fact ? [fact.id] : sources.map(({ id }) => id),
    }],
  }
}
