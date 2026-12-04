import { existsSync } from "node:fs"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { INDEX_VERSION, parseResearch, researchHash, ResearchIndexSchema } from "../src/lib/research/chunks.ts"
import { books } from "../src/lib/research/bible.ts"

async function buildIndex() {
  const file = ".generated/research-index.json"
  const markdown = await readFile("research.md", "utf8")
  const hash = researchHash(markdown)
  if (process.argv.includes("--reuse") && existsSync(file)) {
    try {
      const result = ResearchIndexSchema.safeParse(JSON.parse(await readFile(file, "utf8")))
      if (result.success && result.data.hash === hash) {
        console.log("연구 인덱스 재사용 (" + result.data.chunks.length + "개)")
        return
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
  }

  const chunks = parseResearch(markdown)
  if (books.length !== 66 || chunks.filter((chunk) => /^\d{2} /.test(chunk.title.split(" · ").at(-1) ?? "") &&
      ["3.5", "3.6", "3.7", "3.8"].includes(chunk.section)).length !== 66) {
    throw new Error("66권 연구 표를 확인하세요.")
  }
  const index = ResearchIndexSchema.parse({ version: INDEX_VERSION, hash, chunks })
  await mkdir(".generated", { recursive: true })
  const temp = file + "." + process.pid + ".tmp"
  await writeFile(temp, JSON.stringify(index), "utf8")
  await rename(temp, file)
  console.log("연구 인덱스 " + chunks.length + "개 (66권, 로컬 검색)")
}

buildIndex().catch((error) => {
  console.error(error instanceof Error ? error.message : "연구 인덱스 생성 실패")
  process.exitCode = 1
})
