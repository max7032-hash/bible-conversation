import { getConfig } from "./config"
import { gentleKoreanVoice } from "@/lib/voice-profile"

const escapeXml = (text: string) => text
  .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&apos;")

function gentleSpeechMarkup(voiceName: string, text: string) {
  const { rate, pitch, volume, paragraphPauseMs } = gentleKoreanVoice
  const rateOffset = Math.round((rate - 1) * 100)
  const pitchOffset = Math.round((pitch - 1) * 100)
  const prosody = '<prosody rate="' + rateOffset + '%" pitch="' + pitchOffset + '%" volume="' + Math.round(volume * 100) + '">'
  const paragraphs = text.split(/\r?\n[\t ]*\r?\n/).map((paragraph) =>
    prosody + escapeXml(paragraph) + "</prosody>",
  )
  return '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ko-KR">' +
    '<voice name="' + escapeXml(voiceName) + '">' +
    paragraphs.join('<break time="' + paragraphPauseMs + 'ms"/>') +
    "</voice></speak>"
}

export async function synthesize(text: string, signal: AbortSignal) {
  const config = getConfig()
  if (!config.AZURE_SPEECH_KEY || !config.AZURE_SPEECH_REGION) throw new Error("Speech provider unavailable")
  const response = await fetch("https://" + config.AZURE_SPEECH_REGION + ".tts.speech.microsoft.com/cognitiveservices/v1", {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": config.AZURE_SPEECH_KEY,
      "Content-Type": "application/ssml+xml; charset=utf-8",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
    },
    body: gentleSpeechMarkup(config.AZURE_SPEECH_VOICE, text),
    cache: "no-store",
    signal,
  })
  if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) {
    await response.body?.cancel()
    throw new Error("Speech provider request failed")
  }
  const audio = await response.arrayBuffer()
  if (!audio.byteLength) throw new Error("Empty speech response")
  return audio
}
