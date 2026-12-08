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
  const newTestament = books.slice(39)
  const expected = new Set(newTestament.flatMap(({ id, chapters }) =>
    Array.from({ length: chapters }, (_, i) => "bible:" + id + ":" + (i + 1))))
  const chapterRows = chunks.filter(({ section }) => section === "39.2")
  const topicRows = chunks.filter(({ section }) => section === "39.3")
  if (chapterRows.length !== expected.size || chapterRows.some(({ cells, refs }) =>
    !cells?.[1] || refs.length !== 1 || !expected.delete(refs[0].id)) || expected.size > 0
    || topicRows.some(({ cells, refs }) => !cells?.[1] || !cells[3] || !refs.length)) {
    throw new Error("신약 장별 안내 또는 질문별 근거가 누락됐어요.")
  }
  const booksAboutGod = new Map(books.map(({ name, id }) => [name, id]))
  const godBookRows = chunks.filter(({ section }) => section === "42.1")
  const godTopicRows = chunks.filter(({ section }) => section === "42.2")
  if (godBookRows.length !== booksAboutGod.size || godBookRows.some(({ cells, refs }) => {
    const name = cells?.[0] ?? ""
    if (!cells?.[1] || !refs.some(({ book }) => book === booksAboutGod.get(name))) return true
    return !booksAboutGod.delete(name)
  }) || booksAboutGod.size > 0 || !godTopicRows.length
    || godTopicRows.some(({ cells, refs }) => !cells?.[1] || !cells[3] || !refs.length)) {
    throw new Error("하나님에 관한 66권 안내 또는 질문별 근거가 누락됐어요.")
  }
  const index = ResearchIndexSchema.parse({ version: INDEX_VERSION, hash, chunks })
  await mkdir(".generated", { recursive: true })
  const temp = file + "." + process.pid + ".tmp"
  await writeFile(temp, JSON.stringify(index), "utf8")
  await rename(temp, file)
  console.log("연구 인덱스 " + chunks.length + "개 (신약 " + chapterRows.length + "장, 하나님 66권 및 주제 " + godTopicRows.length + "개)")
}

buildIndex().catch((error) => {
  console.error(error instanceof Error ? error.message : "연구 인덱스 생성 실패")
  process.exitCode = 1
})
