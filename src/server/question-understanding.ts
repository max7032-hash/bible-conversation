import type { ChatRequest } from "@/lib/contracts"
import { bibleReferences, books, expandBibleAbbreviations } from "@/lib/research/bible"
import { bibleEntityMentions } from "./bible-entities"
import { isChristianQuestion, isContextualFollowup, isScriptureReferenceFollowup } from "./web-question"

const aliases = new Map(books.flatMap(({ name, aliases }) => aliases.map((alias) => [alias.toLowerCase(), name] as const)))
const bookSpellings = books.map(({ name }) => ({ name, letters: name.normalize("NFD") }))
const bookMention = new RegExp("(?<![\\p{L}\\p{N}])(" + books.map(({ name }) => name)
  .filter((name) => name !== "아가").sort((left, right) => right.length - left.length).join("|") +
  ")(?=$|[\\s,?.!은는이가의을를에과와도])", "gu")
const meaningfulNames = ["하나님", "하느님", "예수님", "성경", ...books.map(({ name }) => name).filter((name) => name.length >= 3)]
const spacedNames = new RegExp("(?<![\\p{L}\\p{N}])(?:" + meaningfulNames.map((name) => [...name].join("\\s*")).join("|") + ")", "gu")
const userSpelling = {
  예슈님: "예수님", 예수닝: "예수님", 예수닙: "예수님", 하나남: "하나님", 하나닝: "하나님",
  하나넴: "하나님", 하느남: "하느님", 셩경: "성경", 성겅: "성경", 구젤: "구절",
  베들래헴: "베들레헴", 사도행젼: "사도행전", 부훨: "부활", 상탐: "상담",
  오셧: "오셨", 하셧: "하셨", 태여나: "태어나", 태어낫: "태어났", 어떻개: "어떻게",
  어떻케: "어떻게", 주새요: "주세요", 알려쥬: "알려줘",
  요한1서: "요한일서", 요한2서: "요한이서", 요한3서: "요한삼서",
}
const replacements = new Map(Object.entries(userSpelling))
const spellingPattern = new RegExp([...replacements.keys()].join("|"), "gu")
const chapter = "\\d{1,3}(?:\\s*:\\s*\\d{1,3}|[장편](?:\\s*\\d{1,3}절)?)"
const range = "(?:\\s*[-–—~]\\s*\\d{1,3}(?:\\s*:\\s*\\d{1,3}|절)?)?"
const namedPassage = new RegExp("(?<![\\p{L}\\p{N}])([가-힣]{2,10})\\.?\\s*(" + chapter + range + ")", "gu")
const genericBookPrefix = /^(?:성경(?:의|에서)?\s+)?\(?/u
const barePassage = new RegExp(genericBookPrefix.source + "(" + chapter + range + ")(?=$|[\\s)?,!.은는이의에을를])", "u")
const bookLike = /(?<![\p{L}\p{N}])[가-힣]{2,6}(?:[복보북][음금엄슴](?:서)?|계시록|게시록)/gu
const attemptedBook = /복음|보금|북음|서|전|기|계시록|게시록|시편|잠언/u
const ambiguity = [
  { name: "요한", choices: ["세례 요한", "사도 요한"] },
  { name: "마리아", choices: ["예수님의 어머니 마리아", "막달라 마리아"] },
  { name: "야고보", choices: ["세베대의 아들 야고보", "예수님의 형제 야고보"] },
  { name: "요셉", choices: ["야곱의 아들 요셉", "마리아의 남편 요셉", "아리마대 요셉"] },
  { name: "사울", choices: ["이스라엘의 사울 왕", "다소의 사울"] },
  { name: "엘리에셀", choices: ["다메섹 사람 엘리에셀", "모세의 아들 엘리에셀"] },
  { name: "안디옥", choices: ["수리아 안디옥", "비시디아 안디옥"] },
]
const vagueReference = /(?:^(?:(?:그럼|그러면)\s*)?(?:그분|그\s*(?:말씀|사건|사람|이야기|구절|다음)|그것|그게|그건)|(?:왜|어떻게)\s*(?:그러셨어요|그러셨나요|그랬나요)|(?:예수님|하나님)(?:이|은)?\s*왜\s*그(?:런|렇게|러|랬|\s*(?:일|말씀|행동|선택)))/u
const requestWithoutTopic = /^(?:안녕하세요[.!]?\s*)?(?:질문(?:이\s*있어요|해도\s*될까요)|알려\s*(?:줘|주세요)|무슨\s*말(?:이에요|인가요)|(?:어떻게|뭐|왜)(?:요|죠)?|(?:예수님|하나님|성경)(?:은|이|의|는)?)[?!.…]*$/u

type QuestionReading = { kind: "ready"; input: ChatRequest } | { kind: "clarification"; text: string }

function plainQuestion(text: string) {
  return text.normalize("NFKC").replace(/[\u200B\uFEFF]/gu, "").replace(/\s+/gu, " ").trim()
    .replace(spacedNames, (name) => name.replace(/\s+/gu, ""))
    .replace(spellingPattern, (match) => replacements.get(match) ?? match)
    .replace(/(\d)\s+([장편절])/gu, "$1$2")
    .replace(/(\d)\s*:\s*(?=\d)/gu, "$1:")
}

function jamoDistance(left: string, right: string) {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let i = 1; i <= left.length; i++) {
    const row = [i]
    for (let j = 1; j <= right.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, previous[j] + 1, previous[j - 1] + Number(left[i - 1] !== right[j - 1]))
    }
    previous = row
  }
  return previous[right.length]
}

function possibleBooks(word: string) {
  if (aliases.has(word) || word.length < 3) return []
  const letters = word.normalize("NFD")
  const candidates = bookSpellings.map(({ name, letters: target }) => ({ name, cost: jamoDistance(letters, target) }))
    .filter(({ cost }) => cost <= (word.length >= 4 ? 2 : 1)).sort((left, right) => left.cost - right.cost)
  return candidates.filter(({ cost }) => cost === candidates[0].cost).map(({ name }) => name)
}

function readBooks(text: string) {
  let unclear = ""
  let unclearBook = ""
  function read(word: string) {
    const candidates = word === "요한서" ? ["요한일서", "요한이서", "요한삼서"]
      : word === "요한" ? ["요한복음", "요한일서", "요한이서", "요한삼서"] : possibleBooks(word)
    if (candidates.length > 1 && !unclear) {
      unclearBook = word
      unclear = "‘" + word + "’가 어느 성경 책을 뜻하나요? " + candidates.slice(0, 3).join(", ") + " 중에 말씀하신 책이 있나요?"
    }
    return candidates.length === 1 ? candidates[0] : word
  }
  const corrected = text
    .replace(namedPassage, (entry: string, word: string) => read(word) + entry.slice(word.length))
    .replace(bookLike, (word) => read(word))
  return { text: expandBibleAbbreviations(corrected), unclear, unclearBook }
}

function normalizeQuestion(text: string) {
  return readBooks(plainQuestion(text))
}

function standaloneBook(text: string) {
  return aliases.get(text.replace(/[.!?]+$/u, "").replace(/(?:이요|이에요|예요|입니다|요)$/u, "").trim().toLowerCase())
}

function namedPerson(text: string) {
  if (/세례(?:자)?\s*요한/u.test(text)) return "세례 요한"
  if (/(?:사도|제자)\s*요한/u.test(text)) return "사도 요한"
  const mentioned = bibleEntityMentions(text)
  return ambiguity.flatMap(({ choices }) => choices).find((choice) => text.includes(choice) || mentioned.some(({ name }) => name === choice))
}

export function understandQuestion(request: ChatRequest): QuestionReading {
  const normalized = normalizeQuestion(request.question)
  if (normalized.unclear) return { kind: "clarification", text: normalized.unclear }
  let question = normalized.text
  const history = request.history.map((turn) => turn.role === "user" ? { ...turn, text: normalizeQuestion(turn.text).text } : turn)
  const previous = history.findLast(({ role }) => role === "user")?.text ?? ""
  const book = standaloneBook(question)
  const previousUnclearBook = book && readBooks(previous).unclearBook
  if (book && barePassage.test(previous)) question = book + " " + previous.replace(genericBookPrefix, "")
  else if (book && previousUnclearBook) question = previous.replace(previousUnclearBook, book)
  else if (barePassage.test(question)) {
    const references = bibleReferences(previous).map(({ label }) => label.split(" ")[0])
    const mentions = [...previous.matchAll(bookMention)].map((match) => match[1])
    const booksInContext = [...new Set([...references, ...mentions])]
    if (booksInContext.length !== 1) return { kind: "clarification", text: "어느 성경 책의 말씀인가요? 책 이름도 함께 적어 주세요." }
    question = booksInContext[0] + " " + question.replace(genericBookPrefix, "")
  }

  for (const match of question.matchAll(namedPassage)) {
    const refs = bibleReferences(match[0])
    if (aliases.has(match[1]) && (!refs.length || refs.some(({ verse, endVerse }) => (verse ?? 0) > 176 || (endVerse ?? 0) > 176))) {
      return { kind: "clarification", text: "‘" + match[0] + "’의 장이나 절을 다시 확인해 주시겠어요?" }
    }
    if (!aliases.has(match[1]) && attemptedBook.test(match[1]) && !isChristianQuestion(question)) {
      return { kind: "clarification", text: "‘" + match[1] + "’가 어느 성경 책의 이름인지 알려 주시겠어요?" }
    }
  }

  const chosen = namedPerson(question)
  const previousPerson = namedPerson(previous)
  for (const { name, choices } of ambiguity) {
    const bareName = new RegExp("(?<![\\p{L}\\p{N}])" + name + "(?!복음|일서|이서|삼서|계시록|서)(?=$|[\\s?!.은는이의에을를가])", "u")
    if (chosen && choices.includes(chosen) && bareName.test(previous) && !previousPerson) {
      const reply = question.replace(/[.!?]+$/u, "").replace(/(?:이요|이에요|예요|입니다|요)$/u, "").trim()
      if (reply === chosen || bibleEntityMentions(reply).some((entity) => entity.name === chosen)
        || (chosen === "세례 요한" && reply === "세례자 요한")) question = previous.replace(bareName, chosen)
    } else if (!chosen && bareName.test(question) && /누구|어떤\s*(?:분|사람|인물|곳|장소)|어디|왜|무슨|무엇|뭐|구절|장절|알려|설명/u.test(question)) {
      if (previousPerson && choices.includes(previousPerson)) question = question.replace(bareName, previousPerson)
      else return { kind: "clarification", text: "어느 ‘" + name + "’을 말씀하시는지 알려 주시겠어요? " + choices.join(", ") + " 중 어느 쪽인가요?" }
    }
  }

  const contextual = isContextualFollowup(question)
  if ((contextual || vagueReference.test(question)) && !isScriptureReferenceFollowup(question)
    && !isChristianQuestion(previous) && !bibleReferences(question).length) {
    return { kind: "clarification", text: "어떤 인물이나 이야기에 대해 물으신 건가요? 말씀하신 사건이나 성경 구절을 조금 더 알려 주세요." }
  }
  if (requestWithoutTopic.test(question) || !/[\p{L}\p{N}]/u.test(question) || (!/[가-힣]/u.test(question) && /[\u1100-\u11FF\u3130-\u318F]/u.test(question))) {
    return { kind: "clarification", text: "질문의 뜻을 아직 파악하기 어려워요. 궁금한 내용을 한 문장으로 다시 적어 주시겠어요?" }
  }
  return { kind: "ready", input: { ...request, question, history } }
}
