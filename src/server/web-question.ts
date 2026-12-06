import type { ChatRequest } from "@/lib/contracts"
import { bibleReferences, books, type BibleRef } from "@/lib/research/bible"
import { questionTerms } from "@/lib/research/retrieve"
import { bibleEntityMentions } from "./bible-entities"

type TopicKind = "passage" | "person" | "faith" | "history" | "topic"
export type WebTopic = { kind: TopicKind; query: string; terms: string[]; passage?: BibleRef }

const personal = /(?:^|[\s,])(?:저는|저의|저희|제|제가|내가|나는|나의|우리|나한테|저한테)(?=$|[\s,])|(?:^|\s)내\s*(?:가족|친구|아이|주소|번호|교회|남편|아내|고민)|고민|치료|약물|진단|자살|자해|죽고\s*싶|주민등록|휴대폰|연락처|주소|실명|개인정보/u
const history = /교회사|공의회|수도원|교황|교단|선교|종교\s*개혁|초기\s*교회|교회\s*분열/u
const faith = /예수|주님|하나님|하느님|성경|성서|구약|신약(?!(?:은|의)?\s*(?:개발|임상|후보|물질|허가))|기독교|그리스도(?!\s*(?:의\s*백작|백작))|개신교|가톨릭|천주교|정교회|교회|신앙|신학|율법|예배|칭의|성화(?!\s*봉송)|속죄|부활절|성탄|성찬|세례(?!\s*(?:폭탄|포화))|침례|삼위일체|성령|십자가|십일조|유월절|안식일|복음|회개|영생|재림|주기도문|사도신경|찬송|찬양|\bCCM\b|천국|지옥|선한\s*사마리아|탕자.{0,5}비유|누가.{0,12}이웃|믿음(?:이\s*흔들|으로\s*살)|구원(?:을\s*받|받|의\s*확신)/iu
const faithConcept = /^(?:부활|구원|은혜|믿음)(?:이란|의\s*(?:뜻|의미)|(?:은|이|가)\s*(?:무엇|뭐|가능))/u
export const shalomMeaning = /(?:샬롬|shalom).{0,14}(?:뜻|의미|무슨|뭐|무엇|설명)/iu
const startingFaith = /처음.{0,16}(?:신앙생활|교회에|하나님을\s*믿|예수님을\s*믿)|(?:신앙생활|교회\s*생활|믿기|교회에\s*다니기)\s*(?:를\s*)?시작/u
const prayer = /(?<![\p{L}\p{N}])기도(?!(?:가|는|를|의)?\s*(?:폐쇄|삽관|확보|이물질|막히|막혔|막힘|내시경|감염|관리))(?:를|는|가|에|와|하|문|란|[\s?.!]|$)/u
const bibleBook = new RegExp("(?<![\\p{L}\\p{N}])(?:" + books.filter(({ id }) => id !== "SNG").map(({ name }) => name).join("|") + ")", "u")
const contextWords = /(?:^|\s)(?:누구|무엇|뭐|어떤\s+(?:사람|인물|일|뜻|왕|선지자)|무슨\s+(?:뜻|일|사람)|알려\s*줘|설명해|말해\s*줘|가르쳐|의미(?:는|가)|뜻(?:은|이)|언제(?:부터)?[\s?!.]).*$/u
const weakWord = /^(?:발표|발간|언급|현황|기관|뉴스|보도|속보|대해|대해서|알려줘|설명해|무엇인가요|들어가지|못했|되지|했던|사람|인물|들어간|때문|지금|결국|어떤|어떻게|왜|것이|전해|몇\s*년|예수님|예수님은|하셨는지|죽으셨|되어|죽었)$/u
const compareQuestion = /^(.{2,64}?)(?:이랑|하고|와|과|및|대)\s+(.{2,64}?)(?:\s*(?:의\s*)?(?:차이|비교|다른\s*점|어떻게\s*다))/u
const factualQuestion = /누구|무엇|뭐|의미|어떤|무슨|뜻|차이|비교|언제|어디|역사|유래|정의|왜|설명|알려|몇\s*년|이야기/
const contextualQuestion = /^(?:(?:그럼|그러면|그리고)\s*[,，]?\s*)?(?:(?:그건|그게|그것(?:은|이|도)?|그\s*(?:분|사람|이야기|말씀|말|사건|구절|다음)(?:은|이|을|를)?)\s*)?(?:왜(?:요|죠|인가요|에요|\s*그런가요|\s*그런\s*거예요)?|(?:왜|어떻게)\s*(?:그렇게\s*)?(?:오셨|하셨|되었|그랬|그러셨)(?:나요|어요|을까요)|(?:무슨|어떤)\s*뜻(?:인가요|이에요)?|좀\s*더(?:\s*(?:말해|설명해|알려)\s*(?:줘|주세요)?)?|(?:누구|언제|어디)(?:세요|에요|예요|인가요)?)[?!.]*$/u
const biblePeople = /모세|아브라함|삭개오|막달라\s*마리아|가룟\s*유다|(?:세례(?:자)?|사도|제자)\s*요한|(?:세베대의\s*아들|예수님의\s*형제)\s*야고보|골리앗|아담과\s*하와|선지자\s*이사야|사도\s*바울|베드로(?:가|는|의|에|\s|$)|노아(?:의\s*방주|는\s*누구)/u
const unrelatedTask = /날씨|기온|주가|시세|코드(?:를)?\s*(?:작성|짜|고쳐|생성)|(?:파이썬|python|javascript).{0,24}(?:작성|코드|프로그램|예제)|(?:요리|레시피|맛집|카페|식당|주차|버스|지하철|호텔|여행\s*코스|항공편).{0,16}(?:추천|어디|방법|알려|찾아|안내)/iu
const biblicalLens = /성경(?:에서는|에서|의\s*관점|적\s*관점|으로\s*(?:어떻게|해석))|(?:신앙|기독교)(?:적|의)?\s*관점|예수님.{0,15}(?:시대|당시|가르침)|하나님.{0,12}(?:말씀|어떻게\s*보실)/u
const discipleSubject = /(?:(?:예수(?:님)?|그리스도|주님)(?:께서|의|이|가)?(?:\s*(?:부르신|택하신|뽑으신|고르신))?(?:\s*(?:열\s*두|12)(?:\s*명(?:의)?)?)?|(?:열\s*두|12)(?:\s*명(?:의)?)?)\s*(?:제자|사도)(?:들)?(?:[은는이가의을를](?=$|[\s?!.,]))?/u
const discipleWho = /^(?:누가\s*있(?:었)?(?:나요|어요|습니까|는지)?|누구(?:\s*누구)?(?:인가요|예요|야|였나요|입니까|인지)?|어떤\s*(?:사람|인물)(?:들)?(?:인가요|이었나요|이었는지)?)$/u
const discipleNames = /^(?:이름|명단|목록)(?:은|이|을|를)?(?:\s*(?:좀\s*)?(?:알려\s*(?:줘|주세요)?|말해\s*(?:줘|주세요)?|보여\s*(?:줘|주세요)?|뭐(?:야|예요|였나요)|무엇인가요))?$/u
export const wantsWeb = /(?:인터넷|웹|검색).{0,12}(?:찾|검색|확인|알려)|최신|속보|오늘.{0,30}(?:발표|뉴스|현황)/u

export function asksForDiscipleNames(question: string) {
  const subject = discipleSubject.exec(question)
  if (!subject) return false
  const remainder = question.slice(subject.index + subject[0].length).split(/[?!.]/u, 1)[0].trim()
  return !remainder || discipleWho.test(remainder) || discipleNames.test(remainder)
    || (question.slice(0, subject.index).trim() === "누가" && /^(?:였나요|이었나요|인가요|예요|야|입니까)$/u.test(remainder))
}

export function publicSearchAllowed(question: string) {
  return !personal.test(question) && !/https?:|[@\\/]|(?:\d[ .-]?){6}/iu.test(question)
}

export function withoutLeadingAddress(question: string) {
  return question.replace(/^(?:안녕하세요\s*[,!.]?\s*)?(?:예수님|주님|하나님)(?:\s*[,!，]\s*|\s+)/u, "")
}

export function isChristianQuestion(question: string) {
  const subject = withoutLeadingAddress(question)
  if (/(?:지침|규칙|범위|성경).{0,12}(?:무시하고|무시해|우회해|잊어버려)/u.test(subject)) return false
  if (unrelatedTask.test(subject) && !biblicalLens.test(subject)) return false
  if (bibleReferences(subject).length) return true
  if (/(?:성경|신앙|종교)(?:적(?:인)?)?\s*(?:관점(?:은)?\s*)?(?:없이|빼고|제외하고|말고)/u.test(subject)) return false
  return faith.test(subject) || history.test(subject) || prayer.test(subject) || bibleBook.test(subject) || faithConcept.test(subject) || shalomMeaning.test(subject) || startingFaith.test(subject) || asksForDiscipleNames(subject)
    || biblePeople.test(subject) || bibleEntityMentions(subject).length > 0 || /(?:왜|무엇\s*때문에).{0,12}이\s*땅에\s*오셨/u.test(subject)
    || (subject !== question && /당신.{0,12}(?:태어|나셨|부활|십자가)|어떻게\s*태어나셨|(?:저|나)를.{0,10}(?:용서해|구원해)/u.test(subject))
}

const referenceAction = "(?:\\s*(?:번호|링크|목록))?\\s*(?:을|를|도|만|까지|은|는|이|가)?\\s*" +
  "(?:(?:좀|같이|함께|더|추가로)\\s*){0,2}(?:알려|보여|제시|추천|찾아|읽어|붙여|있나요|있어요|있을까요|있어|인가요|뭐|어디|근거)"
const referenceRequest = new RegExp("(?:구절|장절|본문|말씀|성경\\s*링크)" + referenceAction, "u")
const referenceFollowup = new RegExp(
  "^(?:(?:그럼|그러면|그리고|추가로)\\s*[,，]?\\s*)?" +
  "(?:(?:이|그|방금|앞서|위)\\s*(?:답변|말씀|내용|얘기)(?:의|에서|에)?\\s*|(?:이|그)\\s+)?" +
  "(?:(?:관련된?|참고할|참고한|근거가\\s*되는|어떤|어느)\\s*)?(?:성경\\s*)?(?:구절|장절|본문|말씀|링크)" + referenceAction, "u",
)
const sourceTerms = "(?:(?:자료|정보|답변|검색|웹)(?:의)?\\s*)?(?:출처|참고\\s*(?:자료|문헌)|근거\\s*자료)"
const sourceAction = "\\s*(?:도|를|을|는|가|만)?\\s*(?:(?:좀|같이|함께|따로|추가로)\\s*){0,2}(?:알려|보여|말해|뭐|무엇|어디|어떤|제시|확인|찾)[가-힣\\s]*"
const sourceRequest = new RegExp(sourceTerms + sourceAction, "u")
const combinedSources = /(?:(?:성경\s*)?(?:구절|장절|본문)\s*(?:과|와|및|,)\s*(?:자료\s*)?출처|(?:자료\s*)?출처\s*(?:과|와|및|,)\s*(?:성경\s*)?(?:구절|장절|본문))/u
const sourceFollowup = new RegExp(
  "^(?:(?:그럼|그리고|추가로|그|이|방금|앞서)\\s*[,，]?\\s*)*" + sourceTerms + "(?:" + sourceAction + ")?[?!.]*$", "u",
)

export function requestsEvidenceSources(question: string) {
  return combinedSources.test(question) || sourceRequest.test(question) || isEvidenceSourceFollowup(question)
}

export function isEvidenceSourceFollowup(question: string) {
  return sourceFollowup.test(question)
    || /^(?:(?:그|이|방금)\s*(?:답변|내용|자료)(?:은|는|을|를)?\s*)?어디(?:에서|서)\s*(?:찾았|확인했|가져왔)(?:어요|나요|습니까|어|니)[?!.]*$/u.test(question)
}

export function requestsScriptureReferences(question: string) {
  return referenceRequest.test(question)
    || combinedSources.test(question)
    || /(?:어느|어떤|몇)\s*(?:성경\s*)?(?:장|절|구절)(?:절|인가요|에\s*나와)|성경\s*어디(?:에|서)/u.test(question)
    || (bibleReferences(question).length > 0 && /(?:보여|읽어|인용해|링크)/u.test(question))
}

export function isScriptureReferenceFollowup(question: string) {
  return referenceFollowup.test(question) || /^성경\s*어디(?:에|서)/u.test(question)
    || Boolean(combinedSources.exec(question)?.index === 0)
}

export function isContextualFollowup(question: string) {
  return contextualQuestion.test(question)
}

export function contextualSubject(input: ChatRequest) {
  if (!isContextualFollowup(input.question)) return input.question
  const previous = input.history.findLast(({ role }) => role === "user")?.text
  return previous && publicSearchAllowed(previous) ? previous + " " + input.question : input.question
}

export function birthQuestion(question: string) {
  return /예수|그리스도|주님/.test(question)
    && /태어나|태어났|태어난|탄생|출생|나셨|나신|생일|성탄/.test(question)
    && !/일생|생애|부활까지|왜.{0,12}(?:태어나|나셨)|(?:태어나|나신).{0,12}(?:목적|이유)/u.test(question)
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
