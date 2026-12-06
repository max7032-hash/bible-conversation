"use client"

import { useEffect, useRef, useState } from "react"
import { z } from "zod"
import { ChatErrorSchema, ChatEventSchema, type Answer, type ChatError, type ChatRequest } from "@/lib/contracts"

export type Turn = {
  id: string
  question: string
  answer?: Answer
  error?: ChatError
  cancelled?: boolean
}
export type ChatPhase = "idle" | "research" | "web"
const ErrorEnvelope = z.object({ code: ChatErrorSchema })

function readLine(line: string) {
  if (!line.trim()) return null
  const parsed = ChatEventSchema.safeParse(JSON.parse(line))
  if (!parsed.success) throw new Error("Invalid chat event")
  return parsed.data
}

export function useChat() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [phase, setPhase] = useState<ChatPhase>("idle")
  const turnsRef = useRef<Turn[]>([])
  const requestRef = useRef<{ id: string; question: string; abort: AbortController } | null>(null)
  const sequence = useRef(0)

  function update(change: (old: Turn[]) => Turn[]) {
    turnsRef.current = change(turnsRef.current)
    setTurns(turnsRef.current)
  }

  function cancel() {
    const pending = requestRef.current
    if (!pending) return
    requestRef.current = null
    pending.abort.abort()
    update((old) => old.map((turn) => turn.id === pending.id ? { ...turn, cancelled: true } : turn))
    setPhase("idle")
  }

  function clear() {
    cancel()
    update(() => [])
  }

  async function send(value: string, retryId?: string) {
    const question = value.trim()
    if (!question || question.length > 1000 || requestRef.current?.question === question) return
    cancel()
    const completed = turnsRef.current.filter((turn) => turn.answer && !turn.answer.greetingOnly && turn.id !== retryId)
    const previousAnswer = completed.at(-1)?.answer
    const previousBiblePassages = previousAnswer?.sources
      .flatMap((source) => source.kind === "bible" ? [source.passage] : []).slice(0, 8)
    const previousSongUrls = completed.filter((turn) => turn.answer?.recommendations.length).slice(-4)
      .flatMap((turn) => turn.answer?.recommendations.map((song) => song.url) ?? [])
    const history: ChatRequest["history"] = completed.flatMap((turn) => {
      if (!turn.answer) return []
      return [
        { role: "user" as const, text: turn.answer.interpretedQuestion ?? turn.question },
        { role: "assistant" as const, text: turn.answer.paragraphs.map((item) => item.text).join(" ").slice(0, 1600) },
      ]
    }).slice(-4)
    const id = "turn-" + ++sequence.current
    const abort = new AbortController()
    requestRef.current = { id, question, abort }
    update((old) => [...old.filter((turn) => turn.id !== retryId), { id, question }])
    setPhase("research")

    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
    const active = () => requestRef.current?.id === id
    const setTurn = (patch: Partial<Turn>) => update((old) => old.map((turn) => turn.id === id ? { ...turn, ...patch } : turn))
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history, previousBiblePassages, previousSongUrls, previousAnswerId: previousAnswer?.messageId }),
        signal: abort.signal,
      })
      if (!response.ok || !response.body) {
        const body = await response.text()
        const envelope = ErrorEnvelope.safeParse(JSON.parse(body))
        const parsed = envelope.success ? envelope.data.code : "unavailable"
        if (active()) setTurn({ error: parsed })
        return
      }
      reader = response.body.getReader()
      const decoder = new TextDecoder()
      let rest = ""
      let final = false
      function consume(line: string) {
        const event = readLine(line)
        if (!event || !active() || final) return
        if (event.type === "phase") setPhase(event.value)
        else {
          final = true
          setTurn(event.type === "answer" ? { answer: event.answer } : { error: event.code })
        }
      }
      while (active() && !final) {
        const { value, done } = await reader.read()
        if (done) {
          consume(rest + decoder.decode())
          break
        }
        const lines = (rest + decoder.decode(value, { stream: true })).split("\n")
        rest = lines.pop() ?? ""
        for (const line of lines) consume(line)
      }
      if (active() && !final) setTurn({ error: "unavailable" })
    } catch {
      if (active() && !abort.signal.aborted) setTurn({ error: "unavailable" })
    } finally {
      if (reader) {
        await reader.cancel().catch(() => undefined)
        reader.releaseLock()
      }
      if (active()) {
        requestRef.current = null
        setPhase("idle")
      }
    }
  }

  useEffect(() => () => requestRef.current?.abort.abort(), [])
  return { turns, phase, send, cancel, clear }
}
