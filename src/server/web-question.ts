import type { ChatRequest } from "@/lib/contracts"
import { bibleReferences, type BibleRef } from "@/lib/research/bible"
import { questionTerms } from "@/lib/research/retrieve"

type TopicKind = "passage" | "person" | "faith" | "history" | "topic"
export type WebTopic = { kind: TopicKind; query: string; terms: string[]; passage?: BibleRef }

const personal = /(?:^|[\s,])(?:저는|저의|저희|제|제가|내가|나는|나의|우리|나한테|저한테)(?=$|[\s,])|(?:^|\s)내\s*(?:가족|친구|아이|주소|번호|교회|남편|아내|고민)|고민|치료|약물|진단|자살|자해|죽고\s*싶|주민등록|휴대폰|연락처|주소|실명|개인정보/u
const history = /교회사|공의회|수도원|교황|교단|선교|개혁|초기\s*교회|교회\s*분열/
const faith = /예수|하나님|성경|성서|구약|신약|기독교|그리스도|개신교|가톨릭|정교회|율법|기도|예배|교리|칭의|성화|속죄|부활|성찬|세례|삼위일체|믿음|구원|비유|십자가/
const contextWords = /(?:^|\s)(?:누구|무엇|뭐|어떤\s+(?:사람|인물|일|뜻|왕|선지자)|무슨\s+(?:뜻|일|사람)|알려\s*줘|설명해|말해\s*줘|가르쳐|의미(?:는|가)|뜻(?:은|이)|언제(?:부터)?[\s?!.]).*$/u
const weakWord = /^(?:발표|발간|언급|현황|기관|뉴스|보도|속보|대해|대해서|알려줘|설명해|무엇인가요|들어가지|못했|되지|했던|사람|인물|들어간|때문|지금|결국|어떤|어떻게|왜|것이|전해|몇\s*년|예수님|예수님은|하셨는지|죽으셨|되어|죽었)$/u
const compareQuestion = /^(.{2,64}?)(?:이랑|하고|와|과|및|대)\s+(.{2,64}?)(?:\s*(?:의\s*)?(?:차이|비교|다른\s*점|어떻게\s*다))/u
const factualQuestion = /누구|무엇|뭐|의미|어떤|무슨|뜻|차이|비교|언제|어디|역사|유래|정의|왜|설명|알려|몇\s*년|이야기/
const contextualQuestion = /^(?:그건|그게|그것|그\s*(?:분|사람|글|이야기|말|구절|곳|다음)|그럼|그러면|좀\s*더|왜요|어떤\s*뜻)(?:.{0,120})$/u
export const wantsWeb = /(?:인터넷|웹|출처|검색).{0,12}(?:찾|검색|확인|알려)|최신|속보|오늘.{0,30}(?:발표|뉴스|현황)/u

export function publicSearchAllowed(question: string) {
  return !personal.test(question) && !/https?:|[@\\/]|(?:\d[ .-]?){6}/iu.test(question)
}

export function contextualSubject(input: ChatRequest) {
  if (!contextualQuestion.test(input.question)) return input.question
  const independent = input.question.replace(/^(?:그럼|그러면)[,\s]+/u, "")
    .replace(/(?:같은|그런)\s*이유로\s*/u, "왜 ")
  if (independent !== input.question && !/^(?:그|왜|어떻게|언제|어디)/u.test(independent)
    && questionTerms(independent).length >= 2) return independent
  const previous = input.history.findLast(({ role }) => role === "user")?.text
  return previous && publicSearchAllowed(previous) ? previous + " " + input.question : input.question
}

export function birthQuestion(question: string) {
  return /예수|그리스도|주님/.test(question)
    && /태어나|태어났|태어난|탄생|출생|나셨|나신|생일|성탄/.test(question)
}

function makeTopic(subject: string, kind: TopicKind): WebTopic[] {
  const concise = subject.replace(contextWords, "").replace(/[?!.,]+$/u, "")
  const normalized = concise.replace(/[가-힣]{2,}의(?=\s|$)/gu, (word) =>
    /(?:칭의|정의|회의|주의|의의|논의)$/.test(word) ? word : word.slice(0, -1))
  const terms = questionTerms(normalized).filter((term) => term.length < 24 && !weakWord.test(term)).slice(0, 4)
  if (!terms.length) return []

  const query = terms.join(" ")
  return [{ kind, terms, query: query === "성화" ? "성화 기독교" : query }]
}

export function webSearchTopics(question: string): WebTopic[] {
  const clean = question.normalize("NFKC").trim()
  if (clean.length > 300 || !publicSearchAllowed(clean)) return []

  if (birthQuestion(clean)) return [{ kind: "faith", terms: ["예수", "탄생"], query: "예수 탄생 베들레헴 마태복음 누가복음" }]

  const refs = bibleReferences(clean)
  if (refs.length) return refs.slice(0, 2).map((passage) => {
    const name = passage.label.split(" ")[0]
    const query = name + " " + passage.chapter + "장" + (passage.verse === null ? "" : " " + passage.verse + "절")
    return { kind: "passage", terms: [name], query, passage }
  })

  const kind = history.test(clean) ? "history" : /누구|어떤\s*(?:인물|사람)|왕이었|선지자였/.test(clean) ? "person"
    : faith.test(clean) ? "faith" : "topic"
  const comparison = clean.match(compareQuestion)
  if (comparison) return comparison.slice(1).flatMap((item) => makeTopic(item, kind))
  if (kind === "topic" && !factualQuestion.test(clean) && !clean.endsWith("?")
    && !/^[\p{L}\p{N}·-]{2,20}(?:\s+[\p{L}\p{N}·-]{2,16})?[?!.]*$/u.test(clean)) return []
  const topics = makeTopic(clean, kind)
  if (topics.length) return topics
  const explicitSubject = /예수|그리스도/.test(clean) ? "예수 그리스도" : clean.replace(/[?!.]+$/u, "").trim()
  return explicitSubject.length >= 2 && explicitSubject.length <= 30
    ? [{ kind, terms: explicitSubject.split(/\s+/u), query: explicitSubject }]
    : []
}
