"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { Answer } from "@/lib/contracts"
import { findLocalKoreanMaleVoice, gentleKoreanVoice } from "@/lib/voice-profile"

export type MouthPose = "closed" | "half" | "open"
export type SpeechStatus = "idle" | "loading" | "playing" | "paused" | "blocked" | "ended" | "error"
export type SpeechState = { status: SpeechStatus; id: string | null; detail?: string }

export function mouthPose(rms: number, playing: boolean, reduced: boolean): MouthPose {
  if (!playing || reduced || rms < 0.018) return "closed"
  return rms < 0.065 ? "half" : "open"
}

export function useSpeech(reduced: boolean) {
  const [state, setState] = useState<SpeechState>({ status: "idle", id: null })
  const [mouth, setMouth] = useState<MouthPose>("closed")
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const current = useRef<{ id: string; status: SpeechStatus; local: boolean } | null>(null)
  const controller = useRef<AbortController | null>(null)
  const urls = useRef(new Map<string, string>())
  const frame = useRef(0)
  const syllable = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reducedRef = useRef(reduced)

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

  useEffect(() => {
    reducedRef.current = reduced
    if (reduced) closeMouth()
  }, [reduced, closeMouth])

  function analyse() {
    const analyser = analyserRef.current
    if (!analyser || reducedRef.current) return
    cancelAnimationFrame(frame.current)
    const data = new Float32Array(analyser.fftSize)
    let previous = 0
    let previousPose: MouthPose = "closed"
    function sample() {
      if (!analyser || current.current?.status !== "playing" || reducedRef.current) return
      analyser.getFloatTimeDomainData(data)
      const energy = data.reduce((sum, value) => sum + value ** 2, 0)
      previous = previous * 0.55 + Math.sqrt(energy / data.length) * 0.45
      const pose = mouthPose(previous, true, reducedRef.current)
      if (pose !== previousPose) {
        previousPose = pose
        setMouth(pose)
      }
      frame.current = requestAnimationFrame(sample)
    }
    frame.current = requestAnimationFrame(sample)
  }

  function activate() {
    if (!audioRef.current) {
      const element = new Audio()
      element.preload = "auto"
      element.onplaying = () => {
        if (!current.current || current.current.local || urls.current.get(current.current.id) !== element.src) return
        update("playing")
        analyse()
      }
      element.onwaiting = () => {
        if (!current.current || current.current.local || current.current.status !== "playing") return
        closeMouth()
        update("loading")
      }
      element.onended = () => {
        if (!current.current || current.current.local || urls.current.get(current.current.id) !== element.src) return
        closeMouth()
        update("ended")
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
    const wasLocal = current.current?.local
    current.current = null
    controller.current?.abort()
    controller.current = null
    audioRef.current?.pause()
    if (wasLocal && "speechSynthesis" in window) window.speechSynthesis.cancel()
    closeMouth()
    setState({ status: "idle", id: null })
  }, [closeMouth])

  function clear() {
    stop()
    audioRef.current?.removeAttribute("src")
    audioRef.current?.load()
    for (const url of urls.current.values()) URL.revokeObjectURL(url)
    urls.current.clear()
  }

  useEffect(() => {
    const saved = urls.current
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
      for (const url of saved.values()) URL.revokeObjectURL(url)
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
    const utterance = new SpeechSynthesisUtterance(answer.paragraphs.map((item) => item.text).join(" "))
    utterance.lang = "ko-KR"
    utterance.voice = korean
    utterance.rate = gentleKoreanVoice.rate
    utterance.pitch = gentleKoreanVoice.pitch
    utterance.volume = gentleKoreanVoice.volume
    const target = current.current
    utterance.onstart = () => {
      if (current.current === target) update("playing")
    }
    utterance.onboundary = () => {
      if (current.current !== target || current.current?.status !== "playing" || reducedRef.current) return
      if (syllable.current) clearTimeout(syllable.current)
      setMouth("half")
      syllable.current = setTimeout(() => setMouth("closed"), 130)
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
    if (previous?.id === answer.messageId && previous.status === "paused") {
      if (previous.local) {
        window.speechSynthesis.resume()
        update("playing")
      } else {
        await audioRef.current?.play().catch(() => {
          if (current.current === previous) update("blocked", "재생 버튼을 눌러 다시 시작해 주세요.")
        })
      }
      return
    }

    stop()
    const target = { id: answer.messageId, status: "loading" as SpeechStatus, local: !speech }
    current.current = target
    update("loading")
    if (!speech) {
      readLocally(answer)
      return
    }

    const request = new AbortController()
    controller.current = request
    const isCurrent = () => current.current === target && !request.signal.aborted
    try {
      let url = urls.current.get(answer.messageId)
      if (!url) {
        if (Date.parse(speech.expiresAt) <= Date.now()) {
          update("error", "음성 생성 시간이 만료됐어요. 질문을 다시 보내 주세요.")
          return
        }
        const response = await fetch("/api/speech", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: request.signal,
          body: JSON.stringify({ messageId: answer.messageId, text: speech.text, token: speech.token }),
        })
        if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) throw new Error("Speech request failed")
        const blob = await response.blob()
        if (!isCurrent()) return
        url = URL.createObjectURL(blob)
        urls.current.set(answer.messageId, url)
      }
      if (!isCurrent() || !audioRef.current) return
      audioRef.current.src = url
      try {
        await audioRef.current.play()
      } catch (error) {
        if (isCurrent()) {
          const blocked = error instanceof DOMException && error.name === "NotAllowedError"
          update(blocked ? "blocked" : "error", blocked ? "버튼을 눌러 음성을 재생해 주세요." : "음성을 재생할 수 없었어요.")
        }
      }
    } catch {
      if (isCurrent()) update("error", "음성을 불러오지 못했어요. 다시 시도해 주세요.")
    }
  }

  return { state, mouth, play, stop, clear, activate }
}
