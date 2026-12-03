export const gentleKoreanVoice = {
  rate: 0.91,
  pitch: 0.97,
  volume: 0.93,
  paragraphPauseMs: 220,
} as const

export function findLocalKoreanMaleVoice(voices: readonly SpeechSynthesisVoice[]) {
  const korean = voices.filter((voice) => voice.localService && /^ko(?:-|$)/i.test(voice.lang))
  return korean.find((voice) => /in\s*joon|인준/i.test(voice.name))
    ?? korean.find((voice) => /hyun\s*su|bong\s*jin|gook\s*min|현수|봉진|국민|남성|\bmale\b/i.test(voice.name))
}
