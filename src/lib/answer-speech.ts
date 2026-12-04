import type { AnswerParagraph, EvidenceSource, SongRecommendation } from "./contracts"
import { biblePassagesForSpeech, bibleReferences } from "./research/bible.ts"

export function answerSpeechText(
  paragraphs: readonly AnswerParagraph[],
  songs: readonly SongRecommendation[],
  sources: readonly EvidenceSource[] = [],
) {
  const bible = new Map(sources.flatMap((source) => source.kind === "bible" ? [[source.id, source.passage] as const] : []))
  const readInline = new Set(paragraphs.flatMap(({ text }) => bibleReferences(text).map(({ id }) => id)))
  const answer = paragraphs.map(({ text, sourceIds }) => {
    const body = biblePassagesForSpeech(text)
    const added = sourceIds.flatMap((id) => {
      const passage = bible.get(id)
      if (!passage || readInline.has(id)) return []
      readInline.add(id)
      return [biblePassagesForSpeech(passage)]
    })
    return added.length ? body + " 관련 성경은 " + added.join(", ") + "입니다." : body
  }).join("\n\n")
  if (!songs.length) return answer.slice(0, 2400)
  const titles = songs.map((song) => song.kind === "hymn"
    ? "새찬송가 " + song.number + "장 " + song.title : song.artist + "의 " + song.title)
  const music = "함께 들을 찬양을 추천해 드려요. " + titles.join(", ") + "."
  return answer.length + music.length + 2 <= 2400 ? answer + "\n\n" + music : answer.slice(0, 2400)
}
