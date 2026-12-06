import { mkdir, writeFile } from "node:fs/promises"
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5"
import { z } from "zod"
import { bibleReferences } from "../src/lib/research/bible.ts"

const geographyUrl = "https://www.openbible.info/geo/"
const repository = "https://github.com/openbibleinfo/Bible-Geocoding-Data"
const rawGeography = "https://raw.githubusercontent.com/openbibleinfo/Bible-Geocoding-Data/main/data/ancient.jsonl"
const koreanDirectory = "https://www.bskorea.or.kr/prog/popup_name.php"
const output = new URL("../src/server/geography/catalogue.json", import.meta.url)

const placeSchema = z.object({
  id: z.string().regex(/^a[\da-f]+$/u),
  friendly_id: z.string(),
  url_slug: z.string(),
  types: z.array(z.string()).default([]),
  verses: z.array(z.object({ sort: z.string().regex(/^\d{8}$/u) })).default([]),
  modern_associations: z.record(z.string(), z.object({
    name: z.string(), score: z.number(),
  })).default({}),
})

async function publicText(url: string) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(response.status + " " + url)
  return response.text()
}

function readable(node: DefaultTreeAdapterTypes.Node): string {
  if ("value" in node && node.nodeName === "#text") return node.value
  if (node.nodeName === "br") return "\n"
  return "childNodes" in node ? node.childNodes.map(readable).join("") : ""
}

const placeKinds = [
  ["산", /산(?:이|으로|\.|$)|산맥|산지|산봉우리/u],
  ["성읍", /한\s*동네|성읍|성채|마을|도시|고을/u],
  ["지역", /지역|영토|지방|경내|나라|변경|지경|땅(?:이|에|\.|$)/u],
  ["물", /연못|못(?:이|의|에|\.|$)|우물|샘(?:이|의|\.|$)|시내|바다|강(?:이|에|\s|\.|$)|호수/u],
  ["골짜기", /골짜기|골자기|평야|평지|계곡/u],
  ["섬", /섬(?:이|에|\s|\.|$)/u],
  ["광야", /광야|사막/u],
  ["건물·성문", /성문|회당|성전|궁전|동굴|문(?:이|에|\.|$)/u],
] as const
const regions = ["예루살렘", "갈릴리", "사마리아", "유대", "가나안", "모압", "암몬", "에돔", "애굽", "수리아", "바벨론",
  "마게도냐", "아가야", "시날", "아라바", "요단강"] as const
const contexts = [
  ["지파의 땅과 경계", /지파|경계|기업|분배/u],
  ["광야 여정", /모세|여정|진을\s*친|출애굽/u],
  ["예수님의 사역", /예수|그리스도/u],
  ["사도들의 여정", /바울|바나바|사도|실라/u],
  ["유배와 귀환", /포로|귀환/u],
  ["성전과 예배", /성전|회막|제단/u],
] as const

function koreanPlaces(html: string) {
  const rows = [...html.matchAll(/<a href="\?idx=(\d+)&kind2=([01])&s=[^"]+">([^<]+)<\/a>/gu)]
  return rows.flatMap((row, index) => {
    if (row[2] !== "1") return []
    const id = Number(row[1])
    const name = readable(parseFragment(row[3])).replace(/\s+/gu, " ").trim()
    const details = html.slice(row.index + row[0].length, rows[index + 1]?.index)
    const blocks = [...details.matchAll(/<div style="padding:20px;line-height:1\.5em">([\s\S]*?)<\/div>/gu)]
    if (blocks.length < 2) throw new Error("Missing Korean directory fields: " + id)
    const description = readable(parseFragment(blocks[0][1])).trim()
    const citations = readable(parseFragment(blocks[1][1])).replace(/[～〜]/gu, "–")
    const refs = bibleReferences(citations).filter(({ verse }) => verse !== null).map(({ label }) => label)
    return [{
      id, name, refs,
      kinds: placeKinds.filter(([, pattern]) => pattern.test(description)).map(([kind]) => kind),
      regions: regions.filter((region) => region !== name && description.includes(region)),
      contexts: contexts.filter(([, pattern]) => pattern.test(description)).map(([context]) => context),
      senses: Math.max(1, description.split(/\r?\n/u).filter((part) => /^\s*\d+\./u.test(part)).length),
    }]
  })
}

const data = await publicText(rawGeography)
const places = data.trim().split(/\r?\n/u).map((line) => {
  const item = placeSchema.parse(JSON.parse(line))
  return {
    id: item.id, name: item.friendly_id, slug: item.url_slug, kinds: item.types,
    refs: [...new Set(item.verses.map(({ sort }) => sort))],
    modern: Object.values(item.modern_associations).filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score).slice(0, 4),
  }
})
const korean = [] as ReturnType<typeof koreanPlaces>
for (let start = 0; start < 14; start += 3) {
  const pages = await Promise.all(Array.from({ length: Math.min(3, 14 - start) }, (_, offset) =>
    publicText(koreanDirectory + "?o=" + (start + offset) + "&kind=1&idx=1").then(koreanPlaces)))
  for (const page of pages) korean.push(...page)
}

if (places.length < 1_300 || korean.length < 1_000
  || new Set(places.map(({ id }) => id)).size !== places.length
  || new Set(korean.map(({ id }) => id)).size !== korean.length) {
  throw new Error("Incomplete or duplicated geography catalogue")
}
const snapshot = {
  reviewedOn: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date()),
  credit: {
    geography: "OpenBible.info Bible Geocoding Data", repository, url: geographyUrl,
    license: "https://creativecommons.org/licenses/by/4.0/",
    changes: "Selected names, types, canonical verse keys and leading location candidates; matched at lookup time with the Korean directory.",
    koreanDirectory,
  },
}

const lines = (rows: readonly object[]) => rows.map((row) => "    " + JSON.stringify(row)).join(",\n")
const body = JSON.stringify(snapshot, null, 2).slice(0, -2)
  + ',\n  "places": [\n' + lines(places) + '\n  ],\n  "korean": [\n' + lines(korean) + "\n  ]\n}\n"
await mkdir(new URL("./", output), { recursive: true })
await writeFile(output, body, "utf8")
console.log(JSON.stringify({
  ancientPlaces: places.length,
  ancientWithVerses: places.filter(({ refs }) => refs.length).length,
  ancientVerseLinks: places.reduce((count, { refs }) => count + refs.length, 0),
  koreanEntries: korean.length,
  koreanWithVerses: korean.filter(({ refs }) => refs.length).length,
  koreanVerseAnchors: korean.reduce((count, { refs }) => count + refs.length, 0),
  multipleSenses: korean.filter(({ senses }) => senses > 1).length,
  books: new Set(places.flatMap(({ refs }) => refs.map((ref) => ref.slice(0, 2)))).size,
}))
