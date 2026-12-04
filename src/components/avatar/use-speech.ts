"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { answerSpeechText } from "@/lib/answer-speech"
import type { Answer } from "@/lib/contracts"
import { readSpeechFrames, speechStreamType } from "@/lib/speech-frames"
import { findLocalKoreanMaleVoice, gentleKoreanVoice } from "@/lib/voice-profile"

export type MouthPose = "closed" | "half" | "open" | "timed"
export type SpeechStatus = "idle" | "loading" | "playing" | "paused" | "blocked" | "ended" | "error"
export type SpeechState = { status: SpeechStatus; id: string | null; detail?: string }
type Clips = { urls: string[]; complete: boolean }
type Playback = { id: string; status: SpeechStatus; local: boolean; position: number; clips: Clips; failed: boolean }

async function* responseChunks(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader()
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) return
      yield part.value
    }
  } finally {
    void reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}

export function mouthPose(rms: number, playing: boolean, reduced: boolean): MouthPose {
  if (!playing || reduced || rms < 0.018) return "closed"
  return rms < 0.065 ? "half" : "open"
}

export function useSpeech() {
  const [state, setState] = useState<SpeechState>({ status: "idle", id: null })
  const [mouth, setMouth] = useState<MouthPose>("closed")
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const current = useRef<Playback | null>(null)
  const controller = useRef<AbortController | null>(null)
  const savedClips = useRef(new Map<string, Clips>())
  const frame = useRef(0)
  const syllable = useRef<ReturnType<typeof setTimeout> | null>(null)

  function update(status: SpeechStatus, detail?: string) {
    if (!current.current) return
    current.current.status = status
    setState({ id: current.current.id, status, detail })
  }

  const closeMouth = useCallback(() => {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    if (syllable.current) clearTimeout(syllable.current)
    setMouth("closed")
  }, [])

  function analyse() {
    const analyser = analyserRef.current
    setMouth("timed")
    if (!analyser) return
    cancelAnimationFrame(frame.current)
    const data = new Float32Array(analyser.fftSize)
    let previous = 0
    let previousPose: MouthPose = "timed"
    let measured = false
    function sample() {
      if (!analyser || current.current?.status !== "playing") return
      analyser.getFloatTimeDomainData(data)
      const energy = data.reduce((sum, value) => sum + value ** 2, 0)
      previous = previous * 0.55 + Math.sqrt(energy / data.length) * 0.45
      measured ||= previous >= .013
      const pose = measured ? mouthPose(previous, true, false) : "timed"
      if (pose !== previousPose) {
        previousPose = pose
        setMouth(pose)
      }
      frame.current = requestAnimationFrame(sample)
    }
    frame.current = requestAnimationFrame(sample)
  }

  function currentClip(element: HTMLAudioElement) {
    const target = current.current
    return target && !target.local && target.clips.urls[target.position] === element.src ? target : null
  }

  async function startClip(target: Playback) {
    const element = audioRef.current
    if (!element || target !== current.current) return
    const url = target.clips.urls[target.position]
    if (!url) {
      if (target.failed) update("error", "다음 음성을 불러오지 못했어요. 다시 시도해 주세요.")
      else update(target.clips.complete ? "ended" : "loading")
      return
    }
    if (element.src !== url) element.src = url
    try {
      await element.play()
    } catch (error) {
      if (current.current !== target) return
      closeMouth()
      const blocked = error instanceof DOMException && error.name === "NotAllowedError"
      update(blocked ? "blocked" : "error", blocked ? "음성으로 듣기 버튼을 눌러 주세요." : "음성을 재생할 수 없었어요.")
    }
  }

  function activate() {
    if (!audioRef.current) {
      const element = new Audio()
      element.preload = "auto"
      element.onplaying = () => {
        if (!currentClip(element)) return
        update("playing")
        analyse()
      }
      element.onwaiting = () => {
        if (currentClip(element)?.status !== "playing") return
        closeMouth()
        update("loading")
      }
      element.onended = () => {
        const target = currentClip(element)
        if (!target || !element.ended) return
        closeMouth()
        target.position++
        void startClip(target)
      }
      audioRef.current = element
    }
    if (!contextRef.current && typeof AudioContext !== "undefined") {
      try {
        const context = new AudioContext()
        const source = context.createMediaElementSource(audioRef.current)
        const analyser = context.createAnalyser()
        analyser.fftSize = 512
        source.connect(analyser)
        analyser.connect(context.destination)
        contextRef.current = context
        analyserRef.current = analyser
      } catch {
        // Playback controls remain available where audio analysis is unsupported.
      }
    }
    if (contextRef.current?.state === "suspended") void contextRef.current.resume().catch(() => undefined)
  }

  const stop = useCallback(() => {
    const previous = current.current
    current.current = null
    controller.current?.abort()
    controller.current = null
    audioRef.current?.pause()
    if (previous?.local && "speechSynthesis" in window) window.speechSynthesis.cancel()
    if (previous && !previous.clips.complete) {
      for (const url of previous.clips.urls) URL.revokeObjectURL(url)
      savedClips.current.delete(previous.id)
    }
    closeMouth()
    setState({ status: "idle", id: null })
  }, [closeMouth])

  function clear() {
    stop()
    audioRef.current?.removeAttribute("src")
    audioRef.current?.load()
    for (const clips of savedClips.current.values()) {
      for (const url of clips.urls) URL.revokeObjectURL(url)
    }
    savedClips.current.clear()
  }

  useEffect(() => {
    const saved = savedClips.current
    return () => {
      current.current = null
      controller.current?.abort()
      const audio = audioRef.current
      if (audio) {
        audio.onended = null
        audio.onplaying = null
        audio.onwaiting = null
        audio.pause()
        audio.removeAttribute("src")
        audio.load()
      }
      audioRef.current = null
      void contextRef.current?.close().catch(() => undefined)
      contextRef.current = null
      analyserRef.current = null
      cancelAnimationFrame(frame.current)
      if (syllable.current) clearTimeout(syllable.current)
      if ("speechSynthesis" in window) window.speechSynthesis.cancel()
      for (const clips of saved.values()) {
        for (const url of clips.urls) URL.revokeObjectURL(url)
      }
      saved.clear()
    }
  }, [])

  function readLocally(answer: Answer) {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      update("error", "이 브라우저에서 기기 음성을 재생할 수 없어요.")
      return
    }
    const synth = window.speechSynthesis
    const voices = synth.getVoices()
    const korean = findLocalKoreanMaleVoice(voices)
    if (!korean) {
      update("error", "기기에서 사용할 수 있는 한국어 남성 음성이 없어요. 한국어 남성 음성을 설치하거나 Azure 음성을 연결해 주세요.")
      return
    }
    const references = answer.showBibleReferences ? answer.sources : []
    const utterance = new SpeechSynthesisUtterance(answerSpeechText(answer.paragraphs, answer.recommendations, references))
    utterance.lang = "ko-KR"
    utterance.voice = korean
    utterance.rate = gentleKoreanVoice.rate
    utterance.pitch = gentleKoreanVoice.pitch
    utterance.volume = gentleKoreanVoice.volume
    const target = current.current
    utterance.onstart = () => {
      if (current.current === target) {
        setMouth("timed")
        update("playing")
      }
    }
    utterance.onboundary = () => {
      if (current.current !== target || current.current?.status !== "playing") return
      if (syllable.current) clearTimeout(syllable.current)
      setMouth("half")
      syllable.current = setTimeout(() => setMouth("timed"), 130)
    }
    utterance.onend = () => {
      if (current.current !== target) return
      closeMouth()
      update("ended")
    }
    utterance.onerror = () => {
      if (current.current !== target) return
      closeMouth()
      update("error", "기기 음성을 시작할 수 없었어요.")
    }
    synth.speak(utterance)
  }

  async function play(answer: Answer, allowLocal: boolean) {
    if (answer.outcome === "declined") return
    const speech = answer.speech
    if (!speech && !allowLocal) return
    if (speech) activate()
    const previous = current.current
    if (previous?.id === answer.messageId && previous.status === "loading") return
    if (previous?.id === answer.messageId && previous.status === "playing") {
      if (previous.local) window.speechSynthesis.pause()
      else audioRef.current?.pause()
      closeMouth()
      update("paused")
      return
    }
    if (previous?.id === answer.messageId && (previous.status === "paused" || previous.status === "blocked")) {
      if (previous.local) {
        window.speechSynthesis.resume()
        setMouth("timed")
        update("playing")
      } else await startClip(previous)
      return
    }

    stop()
    const clips = savedClips.current.get(answer.messageId) ?? { urls: [], complete: false }
    const target: Playback = { id: answer.messageId, status: "loading", local: !speech, position: 0, clips, failed: false }
    current.current = target
    update("loading")
    if (!speech) {
      readLocally(answer)
      return
    }
    if (clips.complete) {
      await startClip(target)
      return
    }

    const request = new AbortController()
    controller.current = request
    const isCurrent = () => current.current === target && !request.signal.aborted
    savedClips.current.set(answer.messageId, clips)
    function append(blob: Blob) {
      if (!isCurrent()) return
      clips.urls.push(URL.createObjectURL(blob))
      if (target.position === clips.urls.length - 1 && target.status === "loading") void startClip(target)
    }
    try {
      if (Date.parse(speech.expiresAt) <= Date.now()) {
        update("error", "음성 생성 시간이 만료됐어요. 질문을 다시 보내 주세요.")
        return
      }
      const response = await fetch("/api/speech", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: request.signal,
        body: JSON.stringify({ messageId: answer.messageId, text: speech.text, token: speech.token, stream: true }),
      })
      const contentType = response.headers.get("content-type")
      if (!response.ok) throw new Error("Speech request failed")
      if (contentType?.startsWith(speechStreamType) && response.body) {
        for await (const frame of readSpeechFrames(responseChunks(response.body))) {
          if (!isCurrent()) return
          if (frame.length < 44) throw new Error("Empty audio frame")
          append(new Blob([frame], { type: "audio/wav" }))
        }
      } else if (contentType?.startsWith("audio/")) {
        append(await response.blob())
      } else {
        throw new Error("Invalid audio response")
      }
      if (!isCurrent()) return
      if (!clips.urls.length) throw new Error("Empty speech stream")
      clips.complete = true
      if (target.position >= clips.urls.length && target.status === "loading") update("ended")
    } catch {
      if (isCurrent()) {
        target.failed = true
        if (target.status === "loading") update("error", "음성을 불러오지 못했어요. 다시 시도해 주세요.")
      }
    }
  }

  return { state, mouth, play, stop, clear, activate }
}
