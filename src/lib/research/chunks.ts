import { createHash } from "node:crypto"
import { unified } from "unified"
import remarkParse from "remark-parse"
import remarkGfm from "remark-gfm"
import { z } from "zod"
import { bibleReferences } from "./bible.ts"

export const INDEX_VERSION = 6

const researchChunkSchema = z.object({
  id: z.string(), section: z.string(), title: z.string(), text: z.string(),
  cells: z.array(z.string()).optional(),
  links: z.array(z.object({ title: z.string(), url: z.url({ protocol: /^https$/ }) })),
  refs: z.array(z.object({
    id: z.string(), book: z.string(), chapter: z.number(), verse: z.number().nullable(),
    endChapter: z.number(), endVerse: z.number().nullable(), label: z.string(),
    url: z.url({ protocol: /^https$/ }),
  })),
})
export const ResearchIndexSchema = z.object({
  version: z.literal(INDEX_VERSION), hash: z.string(),
  chunks: z.array(researchChunkSchema).min(1),
})
export type ResearchChunk = z.infer<typeof researchChunkSchema>
export type ResearchIndex = z.infer<typeof ResearchIndexSchema>

type MarkdownNode = { type: string; value?: string; url?: string; children?: MarkdownNode[] }
function plain(node: MarkdownNode): string {
  if (node.value) return node.value
  const separator = node.type === "tableRow" || node.type === "list" || node.type === "blockquote" ? " · " : ""
  return (node.children ?? []).map(plain).join(separator)
}
function linksIn(node: MarkdownNode): ResearchChunk["links"] {
  const link = z.url({ protocol: /^https$/ }).safeParse(node.url)
  if (node.type === "link" && link.success) return [{ title: plain(node), url: link.data }]
  return (node.children ?? []).flatMap(linksIn)
}

export function researchHash(markdown: string) {
  return createHash("sha256").update(markdown).digest("hex")
}

export function parseResearch(markdown: string): ResearchChunk[] {
  const root = unified().use(remarkParse).use(remarkGfm).parse(markdown)
  const chunks: ResearchChunk[] = []
  let section = ""
  let title = ""
  let tableNumber = 0
  const ordinals = new Map<string, number>()
  function append(node: MarkdownNode, rowTitle?: string) {
    const text = plain(node).trim()
    if (!text || !section || !/^(?:(?:3|4|5|6|7|8|9|10|12|14|15)(?:\.|$)|30\.[1-4]$|39\.[1-3]$|42\.[1-2]$)/u.test(section) || section === "10.4") return
    const reviewed = section.startsWith("39.") || section.startsWith("42.")
    if (reviewed && (node.type !== "tableRow" || !node.children)) return
    const cells = reviewed ? node.children?.map(plain) : undefined
    const ordinal = (ordinals.get(section) ?? 0) + 1
    ordinals.set(section, ordinal)
    const book = /^3\.[5-8]$/.test(section) ? rowTitle?.match(/^\d{2} (.+)$/)?.[1] : undefined
    const references = book
      ? text.replace(/\((\d{1,3}(?::\d{1,3}(?:[–-]\d{1,3})?|(?:[–-]\d{1,3})?장))\)/gu, " (" + book + " $1)")
      : text
    chunks.push({
      id: "research:" + section + ":" + tableNumber + ":" + ordinal,
      section,
      title: rowTitle ? title + " · " + rowTitle : title,
      text,
      links: linksIn(node),
      ...(cells ? { cells } : {}),
      refs: bibleReferences(section === "39.2" ? cells?.[0] ?? "" : cells?.[2] ?? references),
    })
  }

  for (const node of root.children) {
    if (node.type === "heading") {
      const heading = plain(node)
      section = /^(\d+(?:\.\d+)*)(?:\.\s|\s)/.exec(heading)?.[1] ?? section
      title = heading
      tableNumber = 0
    } else if (node.type === "table") {
      tableNumber++
      for (const row of node.children.slice(1)) append(row, row.children[0] ? plain(row.children[0]) : undefined)
    } else if (node.type === "list") {
      for (const item of node.children) append(item)
    } else if (node.type === "paragraph") {
      append(node)
    }
  }
  return chunks
}
