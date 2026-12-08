import { bibleReferences, books } from "@/lib/research/bible"
import type { ResearchChunk } from "@/lib/research/chunks"
import { officialPassage } from "./bible-entity-lookup"
import { needsRecentEvidence, type LocalAnswer } from "./local-answer"
import { answerReviewedTopic, reviewedAnswer } from "./new-testament"
import { isChristianQuestion, withoutLeadingAddress } from "./web-question"

const generalQuestion = /^(?:(?:성경(?:에서는|에서|에\s*나오는)|기독교(?:에서|의))\s+)?하나님(?:은|이|의|는|이란)?[?!.]*$|하나님(?:은|이|는)?\s*(?:어떤\s*분|무슨\s*분|누구(?:인가|이신|세요|예요|입니까|신가|[?!.]|$)|무엇(?:인가|이신|입니까|[?!.]|$))/u
const overview = /하나님(?:에\s*(?:대해|관해)|을)\s*(?:설명|소개|알려)|하나님의\s*(?:성품|성격)/u
const missingSubjectParticle = /^하나님\s+(?=어떤\s*분|무슨\s*분|누구(?:인가|이신|세요|예요|입니까|신가|[?!.]|$)|사랑이신|어디(?:에)?\s*계|정말\s*계|실제로\s*계)/u
const focus = /^(?:(?:성경|구약|신약)(?:에서|의)?\s+)?(?:하나님|하느님)(?:께서는|께서|은|이|의|는|을|에게|께|이란|\s|$)/u
const excluded = /날씨|맛집|주가|로또|코드\s*작성|(?:찬양|찬송가|CCM).{0,20}추천|기도(?:를)?\s*(?:해\s*줘|해\s*주세요)/iu
const contextName = /^(?:(?:그럼|그러면)\s*,?\s*)?그\s*분(?:은|는|이|께서|의)?\s*(?:이름|어디|왜|어떻게|성품|사랑|용서|심판)/u

export function focusesOnGod(question: string) {
  return focus.test(question) && isChristianQuestion(question) && !excluded.test(question)
}

const aliases = books.flatMap((book) => [book.name, ...book.aliases.filter((name) => /^(?:요나서|오바댜서|미가서|아모스서|이사야서|요엘서|나훔서|호세아서|말라기서|여호수아기|아가서)$/u.test(name))]
  .map((name) => ({ name, id: book.id }))).sort((a, b) => b.name.length - a.name.length)
const booksInQuestion = new RegExp("(?<![\\p{L}\\p{N}])(?:" + aliases.map(({ name }) => name).join("|") + ")(?=$|[\\s,.?!]|(?:에서는|에서|은|는|의|에|과|와)(?=[\\s,.?!]|$))", "gu")

export function answerAboutGod(input: string, chunks: readonly ResearchChunk[], previousQuestion?: string) {
  const before = withoutLeadingAddress(input.replaceAll("하느님", "하나님").replace(missingSubjectParticle, "하나님은 "))
  const question = previousQuestion && focusesOnGod(previousQuestion) && contextName.test(before)
    ? before.replace(/그\s*분/u, "하나님")
    : before
  if (excluded.test(question) || needsRecentEvidence.test(question) || !isChristianQuestion(question)) return

  const matches = [...new Set([...question.matchAll(booksInQuestion)].map(([name]) => aliases.find((book) => book.name === name)?.id))]
  const book = matches.length === 1 ? books.find(({ id }) => id === matches[0]) : undefined
  const passages = bibleReferences(question)
  if ((generalQuestion.test(question) || overview.test(question)) && !passages.some(({ verse }) => verse !== null)) {
    const passage = passages[0]
    const profile = book && chunks.find(({ section, cells, refs }) => section === "42.1" && cells?.[0] === book.name
      && (!passage || refs.some((ref) => ref.chapter === passage.chapter && ref.endChapter === passage.endChapter)))
    if (profile?.cells?.[1]) return reviewedAnswer(profile, profile.cells[1])
    if (!matches.length && !passage && generalQuestion.test(question)) {
      const general = chunks.find(({ section, cells }) => section === "42.2" && cells?.[0] === "하나님은 어떤 분인가")
      if (general?.cells?.[1]) return reviewedAnswer(general, general.cells[1])
    }
  }
  return answerReviewedTopic(question, chunks, "42.2", book?.id)
}

export async function verifyGodPassages(answer: LocalAnswer, signal: AbortSignal) {
  const passages = answer.sources.flatMap((source) => source.kind === "bible" ? bibleReferences(source.passage) : [])
    .filter(({ verse, chapter, endChapter }) => verse !== null && chapter === endChapter).slice(0, 2)
  const checks = await Promise.allSettled(passages.map((ref) => officialPassage(ref, signal)))
  signal.throwIfAborted()
  return checks.some((check) => check.status === "fulfilled" && check.value.length)
}
