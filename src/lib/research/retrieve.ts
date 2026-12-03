import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { bibleReferences, overlaps } from "./bible"
import { parseResearch, ResearchIndexSchema, researchHash, INDEX_VERSION, type ResearchChunk, type ResearchIndex } from "./chunks"

function words(input: string) {
  const tokens = input.toLowerCase().normalize("NFKC").match(/[\p{L}\p{N}]+/gu) ?? []
  const result = new Set(tokens.filter((token) => token.length > 1))
  for (const token of tokens) {
    if (!/[가-힣]/.test(token)) continue
    for (let i = 0; i < token.length - 1; i++) result.add(token.slice(i, i + 2))
  }
  return result
}
function cosine(left: readonly number[], right: readonly number[]) {
  if (left.length !== right.length) return 0
  let dot = 0, leftNorm = 0, rightNorm = 0
  for (let i = 0; i < left.length; i++) {
    dot += left[i] * right[i]
    leftNorm += left[i] ** 2
    rightNorm += right[i] ** 2
  }
  return leftNorm && rightNorm ? dot / Math.sqrt(leftNorm * rightNorm) : 0
}

export function rankResearch(chunks: readonly ResearchChunk[], question: string, vector?: readonly number[]) {
  const expanded = /평양\s*대부흥/.test(question) ? question + " 1907년 장대현교회 원산 부흥운동" : question
  const query = words(expanded)
  const requested = bibleReferences(question)
  const rows = chunks.map((chunk) => {
    const title = words(chunk.title)
    const body = words(chunk.text)
    return {
      chunk,
      exact: Math.max(0, ...chunk.refs.flatMap((ref) => requested.map((target) => {
        if (ref.id === target.id) return 3
        if (!overlaps(ref, target)) return 0
        return ref.verse !== null && ref.endChapter === ref.chapter ? 2 : 1
      }))),
      lexical: [...query].reduce((score, word) => score + (title.has(word) ? 3 : body.has(word) ? 1 : 0), 0),
      semantic: vector && chunk.vector ? cosine(vector, chunk.vector) : 0,
    }
  })
  const lexical = rows.filter((row) => row.lexical > 0).sort((a, b) => b.lexical - a.lexical)
  const semantic = rows.filter((row) => row.semantic > 0).sort((a, b) => b.semantic - a.semantic)
  const ranks = new Map<string, number>()
  for (const list of [lexical, semantic]) {
    list.slice(0, 32).forEach((row, i) => {
      const id = row.chunk.id
      ranks.set(id, (ranks.get(id) ?? 0) + 1 / (20 + i))
    })
  }
  return rows.filter((row) => row.exact || ranks.has(row.chunk.id))
    .sort((a, b) => b.exact - a.exact ||
      (ranks.get(b.chunk.id) ?? 0) - (ranks.get(a.chunk.id) ?? 0) ||
      b.lexical - a.lexical)
    .slice(0, 8).map((row) => row.chunk)
}

const cached = new Map<boolean, Promise<ResearchIndex>>()
export function loadResearch(allowUnbuilt = false): Promise<ResearchIndex> {
  const existing = cached.get(allowUnbuilt)
  if (existing) return existing
  const load = async (): Promise<ResearchIndex> => {
    const markdown = await readFile(join(process.cwd(), "research.md"), "utf8")
    const hash = researchHash(markdown)
    try {
      const raw = await readFile(join(process.cwd(), ".generated", "research-index.json"), "utf8")
      const index = ResearchIndexSchema.parse(JSON.parse(raw))
      if (index.hash !== hash) throw new Error("Research index is stale")
      return index
    } catch (error) {
      if (!allowUnbuilt) throw error
      return { version: INDEX_VERSION, hash, embeddingModel: null, chunks: parseResearch(markdown) }
    }
  }
  const promise = load().catch((error) => {
    cached.delete(allowUnbuilt)
    throw error
  })
  cached.set(allowUnbuilt, promise)
  return promise
}
