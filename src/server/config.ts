import { z } from "zod"

const optionalText = z.string().trim().min(1).optional()
const environment = z.object({
  OPENAI_API_KEY: optionalText,
  OPENAI_MODEL: z.string().trim().min(1).default("gpt-5.4-mini"),
  AZURE_SPEECH_KEY: optionalText,
  AZURE_SPEECH_REGION: z.string().regex(/^[a-z0-9-]+$/).optional(),
  AZURE_SPEECH_VOICE: z.string().regex(/^ko-KR-[A-Za-z0-9:-]+$/).default("ko-KR-InJoonNeural"),
  SPEECH_SIGNING_SECRET: z.string().min(32).optional(),
})

export function getConfig() {
  const config = environment.parse({
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
    OPENAI_MODEL: process.env.OPENAI_MODEL || undefined,
    AZURE_SPEECH_KEY: process.env.AZURE_SPEECH_KEY || undefined,
    AZURE_SPEECH_REGION: process.env.AZURE_SPEECH_REGION || undefined,
    AZURE_SPEECH_VOICE: process.env.AZURE_SPEECH_VOICE || undefined,
    SPEECH_SIGNING_SECRET: process.env.SPEECH_SIGNING_SECRET || undefined,
  })
  const demo = process.env.NODE_ENV === "development" && !config.OPENAI_API_KEY
  const speechEnabled = Boolean(config.AZURE_SPEECH_KEY && config.AZURE_SPEECH_REGION && config.SPEECH_SIGNING_SECRET)

  return { ...config, demo, speechEnabled }
}
