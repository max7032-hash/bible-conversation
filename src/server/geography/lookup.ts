import type { ChatRequest, EvidenceSource } from "@/lib/contracts"
import { bibleReferences, books, type BibleRef } from "@/lib/research/bible"
import { bibleEntityMentionForPlace } from "../bible-entities"
import { answerBibleEntity } from "../bible-entity-lookup"
import { passageSource, type LocalAnswer } from "../local-answer"
import { geographyArticles, type GeographyArticle } from "./articles"
import catalogue from "./catalogue.json"

type IndexPlace = (typeof catalogue.places)[number]
type KoreanPlace = (typeof catalogue.korean)[number]
type Place = { name: string; article?: GeographyArticle; korean?: KoreanPlace; indexed?: readonly IndexPlace[] }
export type GeographyQuestion = { places: Place[]; modern: boolean; wordMeaning: boolean; question: string }

const key = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")
const oldDirectory = catalogue.credit.koreanDirectory
const generic = new Set(["있다", "어디", "누구", "성경", "지명", "장소", "하늘", "하나님", "하나", "산", "강", "문", "못", "물", "땅", "연못", "광야"])
const koreanNames = new Map(catalogue.korean.filter(({ name }) => !generic.has(key(name))).map((place) => [key(place.name), place]))
const authored = new Map(geographyArticles.flatMap((article) => [article.name, ...article.aliases].map((name) => [key(name), article] as const)))
const englishNames = new Map<string, IndexPlace[]>()
for (const place of catalogue.places) {
  for (const label of new Set([key(place.name), key(place.name.replace(/\s+\d+$/u, ""))])) {
    const existing = englishNames.get(label)
    if (existing) existing.push(place)
    else englishNames.set(label, [place])
  }
}

const bibleBookNumbers = new Map(books.map(({ id }, index) => [id, index + 1]))
const geographyKinds: Record<string, string> = {
  settlement: "성읍", region: "지역", island: "섬", river: "강", mountain: "산",
  sea: "바다", pool: "못", well: "우물", spring: "샘", valley: "골짜기",
  wilderness: "광야", gate: "성문", temple: "성전", cave: "동굴", plain: "평야",
}
const tribalLandPassages = [
  [13, 15, 23, "르우벤"], [13, 24, 28, "갓"], [13, 29, 31, "므낫세의 절반"],
  [15, 1, 12, "유다"], [15, 20, 62, "유다"], [16, 5, 10, "에브라임"],
  [17, 7, 13, "므낫세"], [18, 11, 28, "베냐민"],
  [19, 1, 9, "시므온"], [19, 10, 16, "스불론"], [19, 17, 23, "잇사갈"],
  [19, 24, 31, "아셀"], [19, 32, 39, "납달리"], [19, 40, 48, "단"],
] as const
const biblicalPrefix = /^(?:성경|성서|구약(?:성경)?|신약(?:성경)?)(?:\s*속(?:의|에)?|의|에서는?|에)?\s*(?:(?:나오는|등장하는|나온)\s*)?/u
const postposition = /(?:에서는|에서의|으로는|까지는|이라면|에서는|에는|께서|에서|으로|까지|부터|인데|이란|이요|예요|이에요|[은는이가을를의에와과랑도요])$/u
const placeEnding = /(?:연못|못|호수|바다|골짜기|계곡|골|광야|산맥|산|우물|샘|동산|강|시내|섬|성읍|성문|마을|도시|평야|평지|유적)$/u
const modernQuestion = /오늘날|현대|현재|지금.{0,8}어디|유적|지도|좌표|정확한\s*위치/u
const wordMeaning = /(?:이름|지명)(?:의)?\s*(?:뜻|의미)|어원|무슨\s*뜻/u
const intent = /어디|위치|나오|등장|어떤\s*(?:곳|장소|나라|지역|도시)|어느\s*(?:곳|장소|나라|지역|도시|구절|장절|책)|무슨\s*(?:곳|장소|일|뜻)|지명|의미|상징|소개|설명|대해|알려|비교|차이|찾아|중요/u
const unrelated = /날씨|맛집|카페|식당|숙소|호텔|항공편|주가|교통편|현지\s*뉴스|정치\s*뉴스|여행\s*코스|여행\s*일정|주차장/u
const differentIntent = /(?:어떤|무슨)\s*책|찬송가|CCM|찬양.{0,8}추천|기도(?:를)?\s*(?:해\s*줘|해주세요)/iu
const samePlaceQuestions: Record<string, string> = {
  "가나": "갈릴리의 가나, 에브라임과 므낫세의 경계에 있는 가나 시내, 아셀 지파의 가나 중 어느 곳인가요?",
  "안디옥": "제자들이 처음 그리스도인으로 불린 수리아 안디옥인가요, 바울과 바나바가 들른 비시디아 안디옥인가요?",
  "아마나": "나아만이 말한 다메섹의 아마나 강인가요, 아가에 나오는 아마나 산인가요?",
}

function identify(name: string, question: string): Place | undefined {
  const label = key(name)
  if (!label || generic.has(label)) return
  let article = authored.get(label)
  if (label === "가나") {
    if (/갈릴리|혼인|예수|요한복음/u.test(question)) article = authored.get("갈릴리가나")
    else if (/시내|므낫세|에브라임/u.test(question)) article = authored.get("가나시내")
    else if (/아셀/u.test(question)) article = authored.get("아셀지파의가나")
  }
  if (label === "아마나") {
    if (/강|다메섹|나아만|열왕기하/u.test(question)) article = authored.get("아마나강")
    else if (/산|꼭대기|아가/u.test(question)) article = authored.get("아마나산")
  }
  const korean = koreanNames.get(label) ?? (article ? [article.name, ...article.aliases].map((alias) => koreanNames.get(key(alias))).find(Boolean) : undefined)
  const indexed = article?.english ? englishNames.get(key(article.english)) : englishNames.get(label)
  if (!article && !korean && !indexed) return
  return { name: article?.name ?? korean?.name ?? (indexed?.length === 1 ? indexed[0].name : name), article, korean, indexed }
}

export function findGeographyQuestion(question: string): GeographyQuestion | undefined {
  if (unrelated.test(question) || differentIntent.test(question)) return
  const modern = modernQuestion.test(question)
  const asksMeaning = wordMeaning.test(question)
  const core = question.replace(biblicalPrefix, "").replace(/[ ?!.“”‘’"']+$/gu, "").trim()
  const asked = modern || asksMeaning || intent.test(question)
  const direct = identify(core, question) ?? (core.length > 1 ? identify(core.replace(postposition, ""), question) : undefined)
  if (direct) return { places: [direct], modern, wordMeaning: asksMeaning, question }
  if (asked) {
    const tokens = [...core.matchAll(/[\p{L}\p{N}]+/gu)].slice(0, 35)
    const hits: Place[] = []
    for (let i = 0; i < tokens.length && hits.length < 3; i++) {
      for (let j = Math.min(i + 5, tokens.length - 1); j >= i; j--) {
        const name = core.slice(tokens[i].index, tokens[j].index + tokens[j][0].length)
        if (!/^[\p{L}\p{N}\s'’\-]+$/u.test(name)) continue
        const place = identify(name, question) ?? (name.length > 1 ? identify(name.replace(postposition, ""), question) : undefined)
        if (!place || (j === i && [...key(name)].length < 2)) continue
        if (!hits.some((item) => key(item.name) === key(place.name))) hits.push(place)
        i = j
        break
      }
    }
    if (hits.length) return { places: hits, modern, wordMeaning: asksMeaning, question }
  }
  const short = core.split(/(?:은|는|이|가)?\s*(?:어디|성경\s*어디|어떤\s*(?:곳|장소)|무슨\s*곳|에\s*대해|알려|위치)/u)[0].trim()
  if (placeEnding.test(short) || (biblicalPrefix.test(question) && /어디|장소|지명/u.test(question))) {
    const name = short.replace(placeEnding, "").trim() || short
    if (/^[가-힣]{2,15}(?:\s+[가-힣]{2,12}){0,2}$/u.test(name) && !generic.has(key(name))) {
      return { places: [{ name }], modern, wordMeaning: asksMeaning, question }
    }
  }
}

function verseKey(ref: BibleRef) {
  const number = bibleBookNumbers.get(ref.book)
  return number && ref.verse !== null ? String(number).padStart(2, "0") + String(ref.chapter).padStart(3, "0") + String(ref.verse).padStart(3, "0") : undefined
}

function indexedReferences(place: IndexPlace, question: string) {
  const bookHint = books.find(({ name }) => question.includes(name))
  const bookNumber = bookHint ? bibleBookNumbers.get(bookHint.id) : undefined
  const codes = bookNumber ? place.refs.filter((ref) => Number(ref.slice(0, 2)) === bookNumber) : place.refs
  const byChapter = [...new Map((codes.length ? codes : place.refs)
    .map((ref) => [ref.slice(0, 5), ref])).values()].slice(0, 5)
  return bibleReferences(byChapter.map((ref) => {
    const book = books[Number(ref.slice(0, 2)) - 1]
    return book ? book.name + " " + Number(ref.slice(2, 5)) + ":" + Number(ref.slice(5)) : ""
  }).join(", "))
}

function indexFor(lookup: Place, refs: readonly BibleRef[]) {
  if (lookup.indexed?.length === 1) return lookup.indexed[0]
  const refKeys = new Set(refs.map(verseKey))
  if (refKeys.size < 2) return
  const candidates = catalogue.places.map((place) => ({
    place, score: place.refs.filter((code) => refKeys.has(code)).length,
  })).filter(({ score }) => score >= 2).sort((a, b) => b.score - a.score)
  if (candidates[0] && (!candidates[1] || candidates[0].score >= candidates[1].score * 2)) return candidates[0].place
}

const hasFinalConsonant = (word: string) => /[가-힣]$/u.test(word) && (word.charCodeAt(word.length - 1) - 0xac00) % 28 !== 0
const particle = (name: string) => hasFinalConsonant(name) ? "은" : "는"
const koreanBook = (ref: BibleRef) => books.find(({ id }) => id === ref.book)?.name
const directoryUrl = (item: KoreanPlace) => oldDirectory + "?" + new URLSearchParams({
  idx: String(item.id), kind2: "1", s: item.name,
}).toString()

function indexedSource(place: IndexPlace): EvidenceSource {
  return {
    kind: "research", id: "geography:" + place.id, section: "38",
    title: "OpenBible.info 성경 지명 자료 · " + place.name,
    url: "https://www.openbible.info/geo/ancient/" + place.id + "/" + encodeURIComponent(place.slug),
  }
}

function contextDescription(name: string, refs: BibleRef[], korean?: KoreanPlace, index?: IndexPlace) {
  const citedBooks = [...new Set(refs.map(koreanBook).filter(Boolean))].slice(0, 3).join(", ")
  const kinds = korean?.kinds.length ? korean.kinds : index?.kinds.map((kind) => geographyKinds[kind]).filter(Boolean) ?? []
  const kind = kinds.length === 1 ? kinds[0] === "물" ? "물길" : kinds[0] : "장소"
  const context = korean?.contexts.length === 1 ? korean.contexts[0] : undefined
  const region = korean?.regions.length === 1 ? korean.regions[0] : undefined
  const title = "‘" + name + "’" + particle(name)
  if (!korean && index && citedBooks) {
    return title + " 공개 지명 색인에서 " + citedBooks + "에 나오는 " + kind + "로 분류돼요. 개역개정의 표기는 해당 절에서 확인할 수 있어요."
  }
  const tribes = [...new Set(tribalLandPassages.filter(([chapter, first, last]) =>
    refs.some((ref) => ref.book === "JOS" && ref.chapter === chapter && ref.endChapter === chapter && ref.verse !== null && ref.verse >= first
      && (ref.endVerse ?? ref.verse) <= last)).map(([, , , tribe]) => tribe))]
  if (tribes.length === 1) {
    const tribalName = tribes[0] === "므낫세의 절반" ? "므낫세 지파의 절반" : tribes[0] + " 지파"
    return title + " 여호수아에서 " + tribalName + "에 돌아간 땅을 설명할 때 나와요. 이 대목은 이스라엘의 각 지파가 어느 땅을 받았는지 보여 줘요."
  }
  const kindEnding = kind + (hasFinalConsonant(kind) ? "이에요." : "예요.")
  const first = citedBooks ? title + " " + citedBooks + "에 나오는 " + kindEnding : title + " 공개 지명 색인에서 확인되는 " + kindEnding
  const detail = context && region ? "본문은 " + region + " 일대와 " + context + "의 문맥을 함께 살펴볼 수 있어요."
    : context ? "관련 구절에서는 " + context + "과 관련해 언급돼요."
    : region ? "성서 지명 자료에서는 " + region + " 일대와 관련된 이름으로 소개해요." : ""
  return detail ? first + " " + detail : first
}

function modernDescription(place?: IndexPlace) {
  const candidates = place?.modern.slice(0, 3) ?? []
  if (!candidates.length) return "오늘날의 정확한 위치는 확인하기 어려워요."
  if (candidates[0].score >= 700 && (!candidates[1] || candidates[0].score - candidates[1].score >= 350)) {
    return "오늘날의 유력한 위치 후보는 " + candidates[0].name + "이에요."
  }
  return "오늘날의 정확한 위치는 확정되지 않았어요. 위치 후보로 " + candidates.map(({ name }) => name).join(", ") + " 등이 제시돼요."
}

function clarification(text: string): LocalAnswer {
  return { outcome: "clarification", sources: [], paragraphs: [{ kind: "context", text, sourceIds: [] }] }
}

export async function answerGeography(lookup: GeographyQuestion, input: ChatRequest, signal: AbortSignal, allowWeb: boolean): Promise<LocalAnswer> {
  const groups = await Promise.all(lookup.places.map(async (place): Promise<LocalAnswer> => {
    const { article, korean, indexed, name } = place
    const existingPlace = article ? undefined : bibleEntityMentionForPlace(name)
    const definedBook = books.find(({ name: book }) => lookup.question.includes(book))
    if (!article && samePlaceQuestions[name]) return clarification(samePlaceQuestions[name])
    if (!article && (korean?.senses ?? 0) > 1 && !definedBook && !/북쪽|남쪽|지역|에서|요단|지파/u.test(lookup.question)) {
      return clarification("성경에 ‘" + name + "’이라는 이름이 여러 뜻으로 나와요. 어느 지역이나 성경 이야기에 나오는 곳인지 알려 주시겠어요?")
    }
    if (!korean && !article && (indexed?.length ?? 0) > 1) {
      return clarification("이름이 같은 장소가 여럿 있어요. " + indexed?.map((item) => item.name).slice(0, 4).join(", ") + " 중 어느 곳인지 알려 주세요.")
    }
    let refs = bibleReferences(article?.refs ?? existingPlace?.passages ?? korean?.refs.join(", ") ?? "")
    const geographicalRecord = indexFor(place, refs)
    if (!refs.length && geographicalRecord) refs = indexedReferences(geographicalRecord, lookup.question)
    if (definedBook && !article) {
      const inBook = refs.filter(({ book }) => book === definedBook.id)
      if (inBook.length) refs = inBook
    }
    const sources: EvidenceSource[] = refs.slice(0, 5).map(passageSource)
    if (korean && !article) sources.push({
      kind: "research", id: "korean-geography:" + korean.id, section: "38", title: "대한성서공회 성서 지명 · " + korean.name, url: directoryUrl(korean),
    })
    if (geographicalRecord && (lookup.modern || !korean && !article)) sources.push(indexedSource(geographicalRecord))
    if (article?.background && (lookup.modern || lookup.wordMeaning)) {
      sources.push(...article.background.map(({ title, url }, i): EvidenceSource => ({
        kind: "research", id: "geography-background:" + name + ":" + i, section: "38", title, url,
      })))
    }
    if (sources.length || article) {
      const text = article?.text ?? existingPlace?.description ?? contextDescription(name, refs, korean, geographicalRecord)
      const meaning = lookup.wordMeaning ? article?.nameMeaning ?? "이름의 뜻을 본문에서 바로 확인하기는 어려워요." : article?.meaning
      const modern = lookup.modern ? article?.modern ?? modernDescription(geographicalRecord) : undefined
      const summary = lookup.modern ? [modern, text, meaning] : lookup.wordMeaning ? [meaning, text] : [text, meaning]
      return {
        outcome: sources.length && refs.length ? "answered" : "partial", sources,
        paragraphs: [{ kind: "biblical", text: summary.filter(Boolean).join(" "), sourceIds: sources.map(({ id }) => id) }],
      }
    }
    if (allowWeb) return answerBibleEntity({ name, hint: "place", explicit: true }, input, signal)
    return clarification("어느 성경 책이나 이야기에서 ‘" + name + "’이라는 지명을 보셨나요?")
  }))
  return {
    outcome: groups.every(({ outcome }) => outcome === "answered") ? "answered"
      : groups.some(({ sources }) => sources.length) ? "partial" : groups[0].outcome,
    paragraphs: groups.flatMap(({ paragraphs }) => paragraphs),
    sources: groups.flatMap(({ sources }) => sources),
  }
}
