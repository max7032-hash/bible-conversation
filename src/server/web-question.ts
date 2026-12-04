import type { ChatRequest } from "@/lib/contracts"
import { bibleReferences, books, type BibleRef } from "@/lib/research/bible"
import { questionTerms } from "@/lib/research/retrieve"

type TopicKind = "passage" | "person" | "faith" | "history" | "topic"
export type WebTopic = { kind: TopicKind; query: string; terms: string[]; passage?: BibleRef }

const personal = /(?:^|[\s,])(?:저는|저의|저희|제|제가|내가|나는|나의|우리|나한테|저한테)(?=$|[\s,])|(?:^|\s)내\s*(?:가족|친구|아이|주소|번호|교회|남편|아내|고민)|고민|치료|약물|진단|자살|자해|죽고\s*싶|주민등록|휴대폰|연락처|주소|실명|개인정보/u
const history = /교회사|공의회|수도원|교황|교단|선교|종교\s*개혁|초기\s*교회|교회\s*분열/u
const faith = /예수|주님|하나님|하느님|성경|성서|구약|신약(?!(?:은|의)?\s*(?:개발|임상|후보|물질|허가))|기독교|그리스도(?!\s*(?:의\s*백작|백작))|개신교|가톨릭|천주교|정교회|교회|신앙|신학|율법|예배|칭의|성화(?!\s*봉송)|속죄|부활절|성탄|성찬|세례(?!\s*(?:폭탄|포화))|침례|삼위일체|성령|십자가|십일조|유월절|안식일|복음|회개|영생|재림|주기도문|사도신경|찬송|찬양|\bCCM\b|천국|지옥|선한\s*사마리아|탕자.{0,5}비유|누가.{0,12}이웃|믿음(?:이\s*흔들|으로\s*살)|구원(?:을\s*받|받|의\s*확신)/iu
const faithConcept = /^(?:부활|구원|은혜|믿음)(?:이란|의\s*(?:뜻|의미)|(?:은|이|가)\s*(?:무엇|뭐|가능))/u
const startingFaith = /처음.{0,16}(?:신앙생활|교회에|하나님을\s*믿|예수님을\s*믿)|(?:신앙생활|교회\s*생활|믿기|교회에\s*다니기)\s*(?:를\s*)?시작/u
const prayer = /(?<![\p{L}\p{N}])기도(?!(?:가|는|를|의)?\s*(?:폐쇄|삽관|확보|이물질|막히|막혔|막힘|내시경|감염|관리))(?:를|는|가|에|와|하|문|란|[\s?.!]|$)/u
const bibleBook = new RegExp("(?<![\\p{L}\\p{N}])(?:" + books.filter(({ id }) => id !== "SNG").map(({ name }) => name).join("|") + ")", "u")
const contextWords = /(?:^|\s)(?:누구|무엇|뭐|어떤\s+(?:사람|인물|일|뜻|왕|선지자)|무슨\s+(?:뜻|일|사람)|알려\s*줘|설명해|말해\s*줘|가르쳐|의미(?:는|가)|뜻(?:은|이)|언제(?:부터)?[\s?!.]).*$/u
const weakWord = /^(?:발표|발간|언급|현황|기관|뉴스|보도|속보|대해|대해서|알려줘|설명해|무엇인가요|들어가지|못했|되지|했던|사람|인물|들어간|때문|지금|결국|어떤|어떻게|왜|것이|전해|몇\s*년|예수님|예수님은|하셨는지|죽으셨|되어|죽었)$/u
const compareQuestion = /^(.{2,64}?)(?:이랑|하고|와|과|및|대)\s+(.{2,64}?)(?:\s*(?:의\s*)?(?:차이|비교|다른\s*점|어떻게\s*다))/u
const factualQuestion = /누구|무엇|뭐|의미|어떤|무슨|뜻|차이|비교|언제|어디|역사|유래|정의|왜|설명|알려|몇\s*년|이야기/
const contextualQuestion = /^(?:그건|그게|그것|그\s*(?:분|사람|글|이야기|말|구절|곳|다음)|그럼|그러면|좀\s*더|왜요|어떤\s*뜻)(?:.{0,120})$/u
export const wantsWeb = /(?:인터넷|웹|출처|검색).{0,12}(?:찾|검색|확인|알려)|최신|속보|오늘.{0,30}(?:발표|뉴스|현황)/u

export function publicSearchAllowed(question: string) {
  return !personal.test(question) && !/https?:|[@\\/]|(?:\d[ .-]?){6}/iu.test(question)
}

export function withoutLeadingAddress(question: string) {
  return question.replace(/^(?:안녕하세요\s*[,!.]?\s*)?(?:예수님|주님)\s*[,!，]\s*/u, "")
}

export function isChristianQuestion(question: string) {
  const subject = withoutLeadingAddress(question)
  if (bibleReferences(subject).length) return true
  if (/(?:성경|신앙|종교)(?:적(?:인)?)?\s*(?:관점(?:은)?\s*)?(?:없이|빼고|제외하고|말고)/u.test(subject)) return false
  return faith.test(subject) || history.test(subject) || prayer.test(subject) || bibleBook.test(subject) || faithConcept.test(subject) || startingFaith.test(subject) ||
    (subject !== question && /당신.{0,12}(?:태어|나셨|부활|십자가)|어떻게\s*태어나셨|(?:저|나)를.{0,10}(?:용서해|구원해)/u.test(subject))
}

const referenceAction = "(?:\\s*(?:번호|링크|목록))?\\s*(?:을|를|도|만|까지|은|는|이|가)?\\s*" +
  "(?:(?:좀|같이|함께|더|추가로)\\s*){0,2}(?:알려|보여|제시|추천|찾아|읽어|붙여|있나요|있어요|있을까요|있어|인가요|뭐|어디|근거)"
const referenceRequest = new RegExp("(?:구절|장절|본문|말씀|성경\\s*링크)" + referenceAction, "u")
const referenceFollowup = new RegExp(
  "^(?:(?:그럼|그러면|그리고|추가로)\\s*[,，]?\\s*)?" +
  "(?:(?:이|그|방금|앞서|위)\\s*(?:답변|말씀|내용|얘기)(?:의|에서|에)?\\s*|(?:이|그)\\s+)?" +
  "(?:(?:관련된?|참고할|참고한|근거가\\s*되는|어떤|어느)\\s*)?(?:성경\\s*)?(?:구절|장절|본문|말씀|링크)" + referenceAction, "u",
)

export function requestsScriptureReferences(question: string) {
  return referenceRequest.test(question)
    || /(?:어느|어떤|몇)\s*(?:성경\s*)?(?:장|절|구절)(?:절|인가요|에\s*나와)|성경\s*어디(?:에|서)/u.test(question)
    || (bibleReferences(question).length > 0 && /(?:보여|읽어|인용해|링크)/u.test(question))
}

export function isScriptureReferenceFollowup(question: string) {
  return referenceFollowup.test(question) || /^성경\s*어디(?:에|서)/u.test(question)
}

export function contextualSubject(input: ChatRequest) {
  if (!contextualQuestion.test(input.question)) return input.question
  const independent = input.question.replace(/^(?:그럼|그러면)[,\s]+/u, "")
    .replace(/(?:같은|그런)\s*이유로\s*/u, "왜 ")
  if (independent !== input.question && !/^(?:그(?:건|게|것|때|\s)|어떤\s*뜻)/u.test(independent)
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
  const normalized = question.normalize("NFKC").trim()
  const christian = isChristianQuestion(normalized)
  const clean = christian ? normalized : withoutLeadingAddress(normalized)
  if (clean.length > 300 || !publicSearchAllowed(clean)) return []

  if (christian && birthQuestion(clean)) return [{ kind: "faith", terms: ["예수", "탄생"], query: "예수 탄생 베들레헴 마태복음 누가복음" }]

  const refs = bibleReferences(clean)
  if (refs.length) return refs.slice(0, 2).map((passage) => {
    const name = passage.label.split(" ")[0]
    const query = name + " " + passage.chapter + "장" + (passage.verse === null ? "" : " " + passage.verse + "절")
    return { kind: "passage", terms: [name], query, passage }
  })

  const kind = christian && history.test(clean) ? "history" : /누구|어떤\s*(?:인물|사람)|왕이었|선지자였/.test(clean) ? "person"
    : christian ? "faith" : "topic"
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
