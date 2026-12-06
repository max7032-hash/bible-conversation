"use client"

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react"
import { JesusAvatar } from "@/components/avatar/jesus-avatar"
import { useSpeech } from "@/components/avatar/use-speech"
import type { ChatError } from "@/lib/contracts"
import { siteTitle } from "@/lib/site-title"
import { findLocalKoreanMaleVoice } from "@/lib/voice-profile"
import { AnswerCard } from "./answer-card"
import { useChat } from "./use-chat"

const questions = [
  { topic: "하나님", text: "하나님은 어떤 분이신가요?" },
  { topic: "탄생", text: "예수님은 어떻게 태어나셨나요?" },
  { topic: "오신 목적", text: "예수님은 왜 이 땅에 오셨나요?" },
  { topic: "마음", text: "마음이 불안할 때 어떻게 하면 좋을까요?" },
]

const errors: Record<ChatError, string> = {
  invalid_input: "질문은 1자에서 1,000자 사이로 입력해 주세요.",
  busy: "잠시 뒤 다시 질문해 주세요.",
  timeout: "답변을 준비하는 데 시간이 오래 걸렸어요.",
  unavailable: "지금은 답변을 불러오지 못했어요.",
}

function storePreference(key: string, value: boolean) {
  try { localStorage.setItem(key, value ? "on" : "off") } catch { /* Storage is optional. */ }
}

export function ChatScreen() {
  const chat = useChat()
  const [draft, setDraft] = useState("")
  const [autoplay, setAutoplay] = useState(true)
  const [motion, setMotion] = useState<boolean | null>(null)
  const [osReduced, setOsReduced] = useState(false)
  const [hasLocalSpeech, setHasLocalSpeech] = useState(false)
  const [showLatest, setShowLatest] = useState(false)
  const feed = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const composing = useRef(false)
  const stickToBottom = useRef(true)
  const autoPlayed = useRef<string | null>(null)
  const voice = useSpeech()
  const fullMotion = motion ?? !osReduced
  const latest = chat.turns.at(-1)?.answer
  const canTryLocal = hasLocalSpeech

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)")
    const refresh = () => setOsReduced(media.matches)
    const detectSpeech = () => setHasLocalSpeech("speechSynthesis" in window &&
      Boolean(findLocalKoreanMaleVoice(window.speechSynthesis.getVoices())))
    refresh()
    detectSpeech()
    media.addEventListener("change", refresh)
    window.speechSynthesis?.addEventListener("voiceschanged", detectSpeech)
    try {
      setAutoplay(localStorage.getItem("jesus-voice-autoplay") !== "off")
      const savedMotion = localStorage.getItem("jesus-avatar-motion")
      if (savedMotion === "on" || savedMotion === "off") setMotion(savedMotion === "on")
    } catch { /* The UI still works without persistent settings. */ }
    return () => {
      media.removeEventListener("change", refresh)
      window.speechSynthesis?.removeEventListener("voiceschanged", detectSpeech)
    }
  }, [])

  useEffect(() => {
    const node = feed.current
    if (!node || !stickToBottom.current) return
    node.scrollTop = chat.turns.length ? node.scrollHeight : 0
  }, [chat.turns, chat.phase])

  const play = voice.play
  useEffect(() => {
    if (!latest || !autoplay || (!latest.speech && !canTryLocal) || autoPlayed.current === latest.messageId) return
    autoPlayed.current = latest.messageId
    void play(latest, canTryLocal)
  }, [latest, autoplay, canTryLocal, play])

  function submit(question: string, retryId?: string) {
    const value = question.trim()
    if (!value || value.length > 1000) return
    voice.stop()
    if (autoplay) voice.activate()
    stickToBottom.current = true
    setShowLatest(false)
    setDraft("")
    void chat.send(value, retryId)
  }

  function sendForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submit(draft)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || composing.current) return
    event.preventDefault()
    submit(draft)
  }

  function toggleVoice() {
    const next = !autoplay
    if (next) {
      autoPlayed.current = null
      voice.activate()
    } else voice.stop()
    setAutoplay(next)
    storePreference("jesus-voice-autoplay", next)
  }

  function toggleMotion() {
    const next = !fullMotion
    setMotion(next)
    storePreference("jesus-avatar-motion", next)
  }

  function scrollToLatest() {
    if (!feed.current) return
    feed.current.scrollTop = feed.current.scrollHeight
    stickToBottom.current = true
    setShowLatest(false)
  }

  function reset() {
    voice.clear()
    chat.clear()
    setDraft("")
    stickToBottom.current = true
    setShowLatest(false)
    input.current?.focus()
  }

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <a className="brand" href="/">
            <span className="brand-icon" aria-hidden="true"><span /></span>
            <span>{siteTitle}</span>
          </a>
          <p className="header-context">성경에 근거한 대화 재구성</p>
        </div>
      </header>
      <main className="shell workspace">
        <aside className="avatar-card" aria-label="예수님 아바타와 재생 설정">
          <JesusAvatar phase={chat.phase} voice={voice.state.status} mouth={voice.mouth}
            hasReply={Boolean(latest)} motion={motion === null ? "system" : motion ? "on" : "off"} />
          <div className="avatar-controls">
            <div className="avatar-label">
              <span>예수님 아바타</span>
              <small>AI 합성 음성</small>
            </div>
            <div className="switches">
              <button type="button" className="toggle" aria-pressed={autoplay} onClick={toggleVoice}
                aria-label="음성 자동 재생">
                <span className="speaker-icon" aria-hidden="true">◖))</span><span>음성</span>
              </button>
              <button type="button" className="toggle" aria-pressed={fullMotion}
                onClick={toggleMotion} aria-label="아바타 모션"
                title={motion === null && osReduced ? "모션을 누르면 고개 움직임도 켤 수 있어요." : undefined}>
                <span aria-hidden="true">≋</span><span>모션</span>
              </button>
            </div>
          </div>
        </aside>
        <section className="chat-card" aria-labelledby="chat-title">
          <div className="chat-header">
            <div>
              <h1 id="chat-title">대화</h1>
              <p>개신교 성경 66권 · 개역개정</p>
            </div>
            {chat.turns.length > 0 &&
              <button className="new-chat" type="button" onClick={reset}><span aria-hidden="true">＋</span> 새 대화</button>}
          </div>
          <div className="chat-feed" ref={feed} onScroll={() => {
            if (!feed.current) return
            const node = feed.current
            stickToBottom.current = node.scrollHeight - node.clientHeight - node.scrollTop < 100
            setShowLatest(!stickToBottom.current)
          }} role="log" aria-label="대화 기록" aria-live="polite">
            {chat.turns.length === 0 ? (
              <div className="welcome">
                <span className="welcome-mark" aria-hidden="true">✦</span>
                <h2>무엇을 묻고<br className="welcome-break" /> 싶으신가요?</h2>
                <p>하나님·예수님·성경에 대해 묻거나 마음에 걸리는 일을 나눠 보세요.</p>
                <div className="suggestions" aria-label="질문 예시">
                  {questions.map(({ topic, text }) => (
                    <button type="button" key={topic} onClick={() => submit(text)}>
                      <span className="suggestion-topic">{topic}</span>
                      <span className="suggestion-text">{text}</span>
                      <span className="suggestion-arrow" aria-hidden="true">↗</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="messages">
                {chat.turns.map((turn) => (
                  <div className="turn" key={turn.id}>
                    <p className="question-bubble">{turn.question}</p>
                    {turn.answer && <AnswerCard answer={turn.answer} state={voice.state}
                      canTryLocal={canTryLocal} listen={() => { if (turn.answer) void voice.play(turn.answer, canTryLocal) }} />}
                    {(turn.error || turn.cancelled) && (
                      <div className="retry-note">
                        <span>{turn.error ? errors[turn.error] : "답변을 중단했어요."}</span>
                        <button type="button" onClick={() => submit(turn.question, turn.id)}>다시 시도</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="chat-progress">
            {chat.phase !== "idle" && (
              <p role="status"><span className="activity" aria-hidden="true"><i /><i /><i /></span>
                {chat.phase === "web" ? "답변을 정리하는 중" : "질문을 살펴보는 중"}</p>
            )}
            {showLatest && <button className="jump" type="button" onClick={scrollToLatest}>최신 답변 ↓</button>}
          </div>
          <form onSubmit={sendForm} className="composer">
            <div className="composer-field">
              <textarea ref={input} value={draft} onChange={(event) => setDraft(event.target.value)} rows={2}
                onCompositionStart={() => { composing.current = true }} onCompositionEnd={() => { composing.current = false }}
                maxLength={1000} onKeyDown={onKeyDown} aria-label="질문 입력" placeholder="질문을 입력하세요…" />
              {chat.phase !== "idle" && !draft.trim()
                ? <button type="button" className="send" onClick={chat.cancel} aria-label="답변 중단"><span aria-hidden="true">■</span></button>
                : <button type="submit" className="send" disabled={!draft.trim()} aria-label="질문 보내기"><span aria-hidden="true">↑</span></button>}
            </div>
            <div className="composer-hint"><span>Enter 전송 · Shift + Enter 줄바꿈</span>
              {draft.length > 0 && <span>{draft.length} / 1,000</span>}</div>
          </form>
        </section>
      </main>
    </>
  )
}
