import type { Answer, EvidenceSource } from "@/lib/contracts"
import type { SpeechState } from "@/components/avatar/use-speech"

const originLabel = {
  research: "연구 자료",
  "research-and-web": "연구 자료 · 웹 검색",
  web: "웹 검색",
  insufficient: "근거 확인 안내",
}

function Citation({ source }: { source: EvidenceSource }) {
  if (source.kind === "research" && !source.url) return <span className="cite" title={source.title}>연구 {source.section}장</span>
  const label = source.kind === "bible" ? source.passage : source.title
  const detail = source.kind === "bible" ? source.edition
    : source.kind === "web" ? source.title + " · " + source.retrievedOn + " 조회" : source.title
  return (
    <a className="cite" href={source.url} target="_blank" rel="noopener noreferrer" title={detail}>
      {label}<span aria-hidden="true"> ↗</span>
    </a>
  )
}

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
  const sources = new Map(answer.sources.map((source) => [source.id, source]))

  return (
    <section className="answer">
      <div className="answer-byline"><span aria-hidden="true" className="answer-mark">✦</span> {answer.paragraphs.some((item) => item.kind === "dialogue") ? "말씀을 바탕으로" : "연구와 출처 안내"}</div>
      <div className="answer-body">
        {answer.paragraphs.map((paragraph, index) => (
          <div className="answer-paragraph" key={index}>
            <p>{paragraph.text}</p>
            {paragraph.sourceIds.length > 0 && (
              <div className="citations" aria-label="이 문단의 근거">
                {paragraph.sourceIds.map((id) => {
                  const source = sources.get(id)
                  return source ? <Citation key={id} source={source} /> : null
                })}
              </div>
            )}
          </div>
        ))}
        <div className="answer-actions">
          <span>{originLabel[answer.origin]}</span>
          {available && (
            <button type="button" onClick={listen} disabled={mode === "loading"}>
              <span aria-hidden="true">{mode === "playing" ? "Ⅱ" : "▷"}</span> {label}
            </button>
          )}
        </div>
        {answer.outcome !== "declined" && !available && <p className="voice-note">사용 가능한 한국어 남성 음성이 연결되어 있지 않아요.</p>}
        {active && state.detail && <p className="voice-note" role="status">{state.detail}</p>}
      </div>
    </section>
  )
}
