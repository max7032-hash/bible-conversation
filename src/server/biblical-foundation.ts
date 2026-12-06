import type { AnswerParagraph, EvidenceSource } from "@/lib/contracts"

export function prioritizeBiblicalAnswer(paragraphs: AnswerParagraph[], sources: EvidenceSource[]) {
  const kinds = new Map(sources.map(({ id, kind }) => [id, kind]))
  const first = paragraphs.findIndex(({ sourceIds }) =>
    sourceIds.some((id) => kinds.get(id) === "bible") && sourceIds.every((id) => kinds.get(id) !== "web"))
  return first > 0 ? [paragraphs[first], ...paragraphs.filter((_, index) => index !== first)] : paragraphs
}
