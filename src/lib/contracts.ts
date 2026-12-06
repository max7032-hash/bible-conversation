import { z } from "zod"

const httpsUrl = z.url({ protocol: /^https$/ })
const youtubeWatchUrl = z.string().regex(/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/u)

export const ChatRequestSchema = z.strictObject({
  question: z.string().trim().min(1).max(1000),
  history: z.array(z.strictObject({
    role: z.enum(["user", "assistant"]),
    text: z.string().trim().min(1).max(1600),
  })).max(4).default([]),
  previousBiblePassages: z.array(z.string().trim().min(1).max(80)).max(8).optional(),
  previousSongUrls: z.array(youtubeWatchUrl).max(20).optional(),
  previousAnswerId: z.uuid().optional(),
})

export const EvidenceSourceSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    id: z.string(),
    kind: z.literal("bible"),
    passage: z.string(),
    edition: z.literal("개역개정"),
    usage: z.literal("reference"),
    url: httpsUrl,
  }),
  z.strictObject({
    id: z.string(),
    kind: z.literal("research"),
    title: z.string(),
    section: z.string(),
    url: httpsUrl.optional(),
  }),
  z.strictObject({
    id: z.string(),
    kind: z.literal("web"),
    title: z.string(),
    url: httpsUrl,
    retrievedOn: z.string(),
  }),
])

export const ParagraphSchema = z.strictObject({
  kind: z.enum(["dialogue", "context", "biblical"]),
  text: z.string().trim().min(1).max(1600),
  sourceIds: z.array(z.string()).max(12),
})

const songFields = {
  title: z.string(),
  reason: z.string(),
  url: youtubeWatchUrl,
}
export const SongRecommendationSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...songFields, kind: z.literal("hymn"), number: z.int().min(1).max(645) }),
  z.strictObject({ ...songFields, kind: z.literal("ccm"), artist: z.string() }),
])

export const AnswerSchema = z.strictObject({
  messageId: z.uuid(),
  outcome: z.enum(["answered", "partial", "clarification", "insufficient", "declined"]),
  origin: z.enum(["research", "research-and-web", "web", "direct", "insufficient"]),
  interpretedQuestion: z.string().min(1).max(1000).optional(),
  greetingOnly: z.boolean().optional(),
  paragraphs: z.array(ParagraphSchema).min(1).max(4),
  sources: z.array(EvidenceSourceSchema).max(48),
  showBibleReferences: z.boolean().default(false),
  showPlainBibleReferences: z.boolean().optional(),
  showEvidenceSources: z.boolean().optional(),
  recommendations: z.array(SongRecommendationSchema).max(5).default([]),
  speech: z.strictObject({
    text: z.string().min(1).max(2400),
    token: z.string().min(1).max(400),
    expiresAt: z.iso.datetime(),
  }).nullable(),
})

export const ChatErrorSchema = z.enum(["invalid_input", "busy", "unavailable", "timeout"])

export const ChatEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("phase"), value: z.enum(["research", "web"]) }),
  z.strictObject({ type: z.literal("answer"), answer: AnswerSchema }),
  z.strictObject({ type: z.literal("error"), code: ChatErrorSchema }),
])

export const SpeechRequestSchema = z.strictObject({
  messageId: z.uuid(),
  text: z.string().min(1).max(2400),
  token: z.string().min(1).max(400),
  stream: z.boolean().optional(),
})

export type ChatRequest = z.infer<typeof ChatRequestSchema>
export type EvidenceSource = z.infer<typeof EvidenceSourceSchema>
export type AnswerParagraph = z.infer<typeof ParagraphSchema>
export type Answer = z.infer<typeof AnswerSchema>
export type SongRecommendation = z.infer<typeof SongRecommendationSchema>
export type ChatEvent = z.infer<typeof ChatEventSchema>
export type ChatError = z.infer<typeof ChatErrorSchema>
export type SpeechRequest = z.infer<typeof SpeechRequestSchema>
