import { existsSync } from "node:fs"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import OpenAI from "openai"
import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, INDEX_VERSION, parseResearch, researchHash, ResearchIndexSchema } from "../src/lib/research/chunks.ts"
import { books } from "../src/lib/research/bible.ts"

async function buildIndex() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local")
  const file = ".generated/research-index.json"
  const markdown = await readFile("research.md", "utf8")
  const hash = researchHash(markdown)
  const apiKey = process.env.OPENAI_API_KEY
  if (process.argv.includes("--reuse") && existsSync(file)) {
    const result = ResearchIndexSchema.safeParse(JSON.parse(await readFile(file, "utf8")))
    if (result.success && result.data.hash === hash && (!apiKey || result.data.embeddingModel)) {
      console.log("연구 인덱스 재사용 (" + result.data.chunks.length + "개)")
      return
    }
  }

  const chunks = parseResearch(markdown)
  if (books.length !== 66 || chunks.filter((chunk) => /^\d{2} /.test(chunk.title.split(" · ").at(-1) ?? "") &&
      ["3.5", "3.6", "3.7", "3.8"].includes(chunk.section)).length !== 66) {
    throw new Error("66권 연구 표를 확인하세요.")
  }
  if (apiKey) {
    const client = new OpenAI({ apiKey, timeout: 20000, maxRetries: 1 })
    for (let offset = 0; offset < chunks.length; offset += 32) {
      const batch = chunks.slice(offset, offset + 32)
      const response = await client.embeddings.create({
        model: EMBEDDING_MODEL,
        dimensions: EMBEDDING_DIMENSIONS,
        input: batch.map((chunk) => chunk.title + "\n" + chunk.text),
      })
      if (response.data.length !== batch.length) throw new Error("임베딩 결과의 수가 일치하지 않습니다.")
      for (const item of response.data) {
        if (!batch[item.index] || item.embedding.length !== EMBEDDING_DIMENSIONS) throw new Error("임베딩 차원이 다릅니다.")
        batch[item.index].vector = item.embedding
      }
      if (batch.some((chunk) => !chunk.vector)) throw new Error("누락된 임베딩이 있습니다.")
    }
  }
  const index = ResearchIndexSchema.parse({ version: INDEX_VERSION, hash, embeddingModel: apiKey ? EMBEDDING_MODEL : null, chunks })
  await mkdir(".generated", { recursive: true })
  const temp = file + "." + process.pid + ".tmp"
  await writeFile(temp, JSON.stringify(index), "utf8")
  await rename(temp, file)
  console.log("연구 인덱스 " + chunks.length + "개 (66권, " + (apiKey ? "키워드·의미 검색" : "키워드 검색") + ")")
}

buildIndex().catch((error) => {
  console.error(error instanceof Error ? error.message : "연구 인덱스 생성 실패")
  process.exitCode = 1
})
