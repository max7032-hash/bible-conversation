import type { Answer } from "@/lib/contracts"
import type { SpeechState } from "@/components/avatar/use-speech"

export function AnswerCard({ answer, state, canTryLocal, listen }: {
  answer: Answer
  state: SpeechState
  canTryLocal: boolean
  listen: () => void
}) {
  const active = state.id === answer.messageId
  const mode = active ? state.status : "idle"
  const label = mode === "playing" ? "일시정지" : mode === "paused" ? "이어서 듣기"
    : mode === "ended" ? "다시 듣기" : mode === "error" ? "음성 재시도"
      : mode === "loading" ? "음성 준비 중…" : "음성으로 듣기"
  const available = answer.outcome !== "declined" && Boolean(answer.speech || canTryLocal)
  const references = answer.sources.filter((source) => source.kind === "bible")
    .filter((source) => answer.showBibleReferences || (answer.showPlainBibleReferences && /\d+:\d+/u.test(source.passage)))
  const usedSources = new Map<string, { title: string; url?: string }>()
  if (answer.showEvidenceSources) {
    for (const source of answer.sources) {
      if (source.kind === "bible") {
        if (!usedSources.has("bible")) usedSources.set("bible", { title: "대한성서공회 개역개정", url: source.url })
      } else {
        usedSources.set(source.url ?? source.id, { title: source.title, url: source.url })
      }
    }
  }

  return (
    <section className="answer">
      <div className="answer-byline"><span aria-hidden="true" className="answer-mark">✦</span> 답변</div>
      <div className="answer-body">
        {answer.paragraphs.map((paragraph, index) => (
          <div className="answer-paragraph" key={index}>
            <p>{paragraph.text}</p>
          </div>
        ))}
        {references.length > 0 && (
          <div className="citations" aria-label="관련 성경 구절">
            {references.map((source) => answer.showBibleReferences ? (
              <a className="cite" key={source.id} href={source.url} title={source.edition} target="_blank" rel="noopener noreferrer">
                {source.passage}
              </a>
            ) : <span className="cite" key={source.id}>{source.passage}</span>)}
          </div>
        )}
        {usedSources.size > 0 && (
          <section className="answer-sources" aria-label="자료 출처">
            <h3>자료 출처</h3>
            <ul>
              {[...usedSources].map(([id, source]) => (
                <li key={id}>{source.url
                  ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                  : source.title}</li>
              ))}
            </ul>
          </section>
        )}
        {answer.recommendations.length > 0 && (
          <section className="song-recommendations" aria-label="찬양 추천">
            <h3>함께 들을 찬양</h3>
            <ul>
              {answer.recommendations.map((song) => (
                <li key={song.title}>
                  <a href={song.url} target="_blank" rel="noopener noreferrer">
                    {song.title} <span className="song-destination">YouTube에서 듣기<span aria-hidden="true"> ↗</span></span>
                  </a>
                  <small>{song.kind === "hymn" ? "새찬송가 " + song.number + "장" : "CCM · " + song.artist}</small>
                  <p>{song.reason}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        {available && (
          <div className="answer-actions">
            <button type="button" onClick={listen} disabled={mode === "loading"}>
              <span aria-hidden="true">{mode === "playing" ? "Ⅱ" : "▷"}</span> {label}
            </button>
          </div>
        )}
        {answer.outcome !== "declined" && !available && <p className="voice-note">사용 가능한 한국어 남성 음성이 연결되어 있지 않아요.</p>}
        {active && state.detail && <p className="voice-note" role="status">{state.detail}</p>}
      </div>
    </section>
  )
}
