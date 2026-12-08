import { z } from "zod"
import { readLocalSpeechKey } from "./local-speech"

const optionalText = z.string().trim().min(1).optional()
const environment = z.object({
  AZURE_SPEECH_KEY: optionalText,
  AZURE_SPEECH_REGION: z.string().regex(/^[a-z0-9-]+$/).optional(),
  AZURE_SPEECH_VOICE: z.string().regex(/^ko-KR-[A-Za-z0-9:-]+$/).default("ko-KR-InJoonNeural"),
  SPEECH_SIGNING_SECRET: z.string().min(32).optional(),
})

export function getConfig() {
  const config = environment.parse({
    AZURE_SPEECH_KEY: process.env.AZURE_SPEECH_KEY || undefined,
    AZURE_SPEECH_REGION: process.env.AZURE_SPEECH_REGION || undefined,
    AZURE_SPEECH_VOICE: process.env.AZURE_SPEECH_VOICE || undefined,
    SPEECH_SIGNING_SECRET: process.env.SPEECH_SIGNING_SECRET || undefined,
  })
  const localKey = readLocalSpeechKey()
  const speechKey = config.SPEECH_SIGNING_SECRET ?? localKey
  const speechProvider = localKey ? "local"
    : config.AZURE_SPEECH_KEY && config.AZURE_SPEECH_REGION && speechKey ? "azure"
      : process.env.HOSTED_SUPERTONIC?.trim() === "1" && speechKey ? "hosted" : null

  return { ...config, speechProvider, speechKey }
}
