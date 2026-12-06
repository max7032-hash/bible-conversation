const catalogue = [
  "GEN|창세기|창 Genesis Gen|50", "EXO|출애굽기|출 탈출기 Exodus Exod|40", "LEV|레위기|레 Leviticus Lev|27",
  "NUM|민수기|민 Numbers Num|36", "DEU|신명기|신 Deuteronomy Deut|34", "JOS|여호수아|수 여호수아기 Joshua Josh|24",
  "JDG|사사기|삿 Judges Judg|21", "RUT|룻기|룻 Ruth|4", "1SA|사무엘상|삼상 사무엘기상 1Samuel 1Sam|31",
  "2SA|사무엘하|삼하 사무엘기하 2Samuel 2Sam|24", "1KI|열왕기상|왕상 1Kings 1Kgs|22", "2KI|열왕기하|왕하 2Kings 2Kgs|25",
  "1CH|역대상|대상 역대기상 1Chronicles 1Chr|29", "2CH|역대하|대하 역대기하 2Chronicles 2Chr|36", "EZR|에스라|스 에스라기 Ezra|10",
  "NEH|느헤미야|느 느헤미야기 Nehemiah Neh|13", "EST|에스더|에 에스더기 Esther Esth|10", "JOB|욥기|욥 Job|42",
  "PSA|시편|시 Psalms Ps|150", "PRO|잠언|잠 Proverbs Prov|31", "ECC|전도서|전 Ecclesiastes Eccl|12", "SNG|아가|아 SongofSongs Song|8",
  "ISA|이사야|사 이사야서 Isaiah Isa|66", "JER|예레미야|렘 예레미야서 Jeremiah Jer|52", "LAM|예레미야애가|애 애가 Lamentations Lam|5",
  "EZK|에스겔|겔 에스겔서 Ezekiel Ezek|48", "DAN|다니엘|단 다니엘서 Daniel Dan|12", "HOS|호세아|호 호세아서 Hosea Hos|14",
  "JOL|요엘|욜 요엘서 Joel|3", "AMO|아모스|암 아모스서 Amos|9", "OBA|오바댜|옵 오바댜서 Obadiah Obad|1",
  "JON|요나|욘 요나서 Jonah Jon|4", "MIC|미가|미 미가서 Micah Mic|7", "NAM|나훔|나 나훔서 Nahum Nah|3",
  "HAB|하박국|합 하박국서 Habakkuk Hab|3", "ZEP|스바냐|습 스바냐서 Zephaniah Zeph|3", "HAG|학개|학 학개서 Haggai Hag|2",
  "ZEC|스가랴|슥 스가랴서 Zechariah Zech|14", "MAL|말라기|말 말라기서 Malachi Mal|4",
  "MAT|마태복음|마 마태 Matthew Matt Mt|28", "MRK|마가복음|막 마가 Mark Mk|16", "LUK|누가복음|눅 누가 Luke Lk|24",
  "JHN|요한복음|요 John Jn|21", "ACT|사도행전|행 Acts|28", "ROM|로마서|롬 Romans Rom|16",
  "1CO|고린도전서|고전 1Corinthians 1Cor|16", "2CO|고린도후서|고후 2Corinthians 2Cor|13", "GAL|갈라디아서|갈 Galatians Gal|6",
  "EPH|에베소서|엡 Ephesians Eph|6", "PHP|빌립보서|빌 Philippians Phil|4", "COL|골로새서|골 Colossians Col|4",
  "1TH|데살로니가전서|살전 1Thessalonians 1Thess|5", "2TH|데살로니가후서|살후 2Thessalonians 2Thess|3",
  "1TI|디모데전서|딤전 1Timothy 1Tim|6", "2TI|디모데후서|딤후 2Timothy 2Tim|4", "TIT|디도서|딛 Titus Tit|3",
  "PHM|빌레몬서|몬 Philemon Phlm|1", "HEB|히브리서|히 Hebrews Heb|13", "JAS|야고보서|약 James Jas|5",
  "1PE|베드로전서|벧전 1Peter 1Pet|5", "2PE|베드로후서|벧후 2Peter 2Pet|3", "1JN|요한일서|요일 1John 1Jn|5",
  "2JN|요한이서|요이 2John 2Jn|1", "3JN|요한삼서|요삼 3John 3Jn|1", "JUD|유다서|유 Jude|1", "REV|요한계시록|계 계시록 Revelation Rev|22",
]

export const books = catalogue.map((entry) => {
  const [id, name, aliases, chapters] = entry.split("|")
  return { id, name, aliases: [name, ...aliases.split(" ")], chapters: Number(chapters) }
})
const byAlias = new Map(books.flatMap((book) => book.aliases.map((alias) => [alias.toLowerCase(), book] as const)))
const aliases = [...byAlias.keys()].sort((a, b) => b.length - a.length)
const aliasPattern = aliases.map((alias) => alias.replace(/^(\d)/, "$1\\s*")).join("|")
const pattern = new RegExp(
  "(?<![\\p{L}\\p{N}])(" + aliasPattern + ")\\s*(\\d{1,3})" +
  "(?:(?::\\s*|장\\s*|편\\s*)(\\d{1,3})절?)?" +
  "(?:\\s*[–—~-]\\s*(\\d{1,3})(?::(\\d{1,3}))?\\s*절?)?(?:장|편)?(?!\\d)", "giu",
)

const koreanNames = new Map(books.flatMap((book) => book.aliases
  .filter((alias) => alias !== book.name && /^[가-힣]+$/u.test(alias))
  .map((alias) => [alias, book.name] as const)))
const shortNames = [...koreanNames.keys()].sort((a, b) => b.length - a.length).join("|")
const shortCitation = new RegExp(
  "(?<![\\p{L}\\p{N}])(" + shortNames + ")\\.?\\s*(?=\\d{1,3}\\s*(?:[:장편절]|[–—~-]\\s*\\d{1,3}\\s*[장편]|(?=[),;]|$)))", "gu",
)
const shortParenthesis = new RegExp("\\(\\s*(" + shortNames + ")\\s*\\)", "gu")
const shortNameQuestion = new RegExp(
  "^(?:성경(?:의)?\\s*(?:약어|줄임말)?\\s*)?[('‘“\"]?(" + shortNames + ")[)'’”\"]?(?:은|는|이|가)?\\s*" +
  "(?:(?:무슨\\s*(?:책|뜻)|(?:어느|어떤)\\s*책|뭐(?:야|예요)?|무엇(?:인가요)?|뜻|의미|약어|줄임말)[\\p{L}\\s]*)?[?!.]*$", "u",
)

export function expandBibleAbbreviations(text: string) {
  return text.replace(shortCitation, (entry: string, alias: string) => {
    const name = koreanNames.get(alias)
    return name ? name + " " : entry
  }).replace(shortParenthesis, (entry: string, alias: string) => {
    const name = koreanNames.get(alias)
    return name ? "(" + name + ")" : entry
  })
}

export function bibleNameInQuestion(question: string) {
  const alias = shortNameQuestion.exec(question.trim())?.[1]
  return alias ? koreanNames.get(alias) : undefined
}

const referenceWithParticle = new RegExp(pattern.source + "([은는이가을를과와])?", pattern.flags)
const particlePairs = ["은는", "이가", "을를", "과와"]

export function withoutBibleReferenceNumbers(text: string) {
  return expandBibleAbbreviations(text)
    .replace(/\s*\(([^()]+)\)/gu, (entry: string, content: string) => {
      const refs = content.split(/[,;·]/u)
      return refs.every((ref) => {
        const item = ref.trim()
        const match = [...item.matchAll(pattern)][0]
        return (match?.[0] === item && /[:장편절]/u.test(item.slice(match[1].length)))
          || /^\d{1,3}(?::\d{1,3}|[장편절])(?:\s*[-–—~]\s*\d{1,3}(?::\d{1,3}|[장편절])?)?$/u.test(item)
      }) ? "" : entry
    })
    .replace(referenceWithParticle, (
      entry: string, alias: string, _chapter: string, _verse?: string, _end?: string, _endVerse?: string, particle?: string,
    ) => {
      if (!/[:장편절]/u.test(entry.slice(alias.length))) return entry
      const name = byAlias.get(alias.toLowerCase().replace(/\s/g, ""))?.name
      if (!name) return entry
      const pair = particle && particlePairs.find((candidate) => candidate.includes(particle))
      const endsWithConsonant = (name.charCodeAt(name.length - 1) - 0xac00) % 28 !== 0
      return name + (pair ? pair[endsWithConsonant ? 0 : 1] : "")
    })
}

const chapterVerse = "[1-9]\\d{0,2}\\s*[:：]\\s*[1-9]\\d{0,2}절?"
const rangeMark = "[-–—~]"
const spokenRef = new RegExp(
  "(?<![\\p{L}\\p{N}:/])(?:(" + books.map(({ name }) => name).join("|") + ")\\s*|(?=" + chapterVerse + "\\s*" + rangeMark + "))" +
  "([1-9]\\d{0,2})\\s*[:：]\\s*([1-9]\\d{0,2})절?(?:\\s*" + rangeMark +
  "\\s*([1-9]\\d{0,2})(?:\\s*[:：]\\s*([1-9]\\d{0,2}))?절?)?(?![\\d:/])", "gu",
)

export function biblePassagesForSpeech(text: string) {
  return expandBibleAbbreviations(text).replace(spokenRef, (
    match: string, book: string | undefined, chapter: string, verse: string, rangeEnd?: string, endVerse?: string,
  ) => {
    if (!book && !rangeEnd) return match
    const unit = book === "시편" ? "편 " : "장 "
    const start = (book ? book + " " : "") + chapter + unit + verse + "절"
    if (!rangeEnd) return start
    return start + "에서 " + (endVerse ? rangeEnd + unit + endVerse : rangeEnd) + "절"
  })
}

export type BibleRef = {
  id: string
  book: string
  chapter: number
  verse: number | null
  endChapter: number
  endVerse: number | null
  label: string
  url: string
}

export function bibleReferences(text: string): BibleRef[] {
  const found = new Map<string, BibleRef>()
  const citations = expandBibleAbbreviations(text)
  for (const match of citations.matchAll(pattern)) {
    const book = byAlias.get(match[1].toLowerCase().replace(/\s/g, ""))
    const chapter = Number(match[2])
    const verse = match[3] ? Number(match[3]) : null
    const endChapter = match[5] || (verse === null && match[4]) ? Number(match[4]) : chapter
    const endVerse = match[5] ? Number(match[5]) : verse !== null && match[4] ? Number(match[4]) : verse
    const following = citations.slice(match.index + match[0].length)
    if (match[1] === "약" && verse === null && /^(?:\s*[\p{L}%]|[.,]\d)/u.test(following)) continue
    if (match[1] === "누가" && verse === null && !/[장편]/u.test(match[0])
      && !/^\s*(?:$|[),;.!?]|요약|본문|보여|읽어|설명|해석)/u.test(following)) continue
    if (!book || chapter < 1 || endChapter < chapter || endChapter > book.chapters) continue
    if (verse === 0 || endVerse === 0 || (endChapter === chapter && verse !== null && endVerse !== null && endVerse < verse)) continue
    const start = verse === null ? String(chapter) : chapter + ":" + verse
    const end = endChapter !== chapter ? endChapter + (endVerse === null ? "" : ":" + endVerse) : endVerse !== verse ? endVerse : null
    const range = end === null ? start : start + "–" + end
    const label = book.name + " " + range + (verse === null ? (book.id === "PSA" ? "편" : "장") : "")
    const id = "bible:" + book.id + ":" + range
    const publisherBook = book.id === "JON" ? "jnh" : book.id.toLowerCase()
    const query = new URLSearchParams({ version: "GAE", book: publisherBook, chap: String(chapter), sec: String(verse ?? 1) })
    found.set(id, { id, book: book.id, chapter, verse, endChapter, endVerse, label,
      url: "https://www.bskorea.or.kr/bible/korbibReadpage.php?" + query })
  }
  return [...found.values()]
}

export function overlaps(a: BibleRef, b: BibleRef) {
  if (a.book !== b.book || a.chapter > b.endChapter || b.chapter > a.endChapter) return false
  if (a.endChapter !== a.chapter || b.endChapter !== b.chapter) return true
  return a.verse === null || b.verse === null || (
    a.verse <= (b.endVerse ?? b.verse) && b.verse <= (a.endVerse ?? a.verse)
  )
}
