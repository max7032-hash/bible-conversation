import type { ChatRequest } from "@/lib/contracts"
import type { ResearchChunk } from "@/lib/research/chunks"
import { bibleReferences } from "@/lib/research/bible"
import type { Draft } from "./openai"

const examples = [
  {
    pattern: /이웃|사마리아/,
    refs: "눅 10:25–37, 레 19:18",
    first: "길가에 쓰러진 사람 곁에 멈추어 상처를 돌본 이를 생각해 보렴. 그 사람은 도움을 받을 자격부터 묻지 않았지. 눈앞의 고통에 가까이 다가가 필요한 일을 했단다.",
    second: "오늘 네 곁에 도움이 필요한 사람이 있다면, 너는 그에게 어떤 이웃이 되어 줄 수 있겠니?",
  },
  {
    pattern: /용서|갚아|원수|미워/,
    refs: "마 5:43–48, 마 18:15–35",
    first: "마음의 상처가 깊을 때는 받은 만큼 돌려주고 싶은 생각이 들 수 있지. 나는 제자들에게 원수를 위해 기도하고, 공동체 안에서 잘못을 다루면서도 용서할 길을 찾으라고 가르쳤단다.",
    second: "용서를 생각하는 동안에도 안전을 지키고 잘못에 책임을 묻는 일은 필요해. 지금 네가 할 수 있는 작은 평화의 행동부터 생각해 보렴.",
  },
  {
    pattern: /불안|걱정|염려|두려/,
    refs: "마 6:25–34, 막 14:32–42",
    first: "아직 오지 않은 날의 염려까지 오늘 홀로 짊어지고 있구나. 나는 산 위에서 가르칠 때 오늘 하루에 필요한 것을 바라보라고 했지.",
    second: "겟세마네에서 나도 괴로움 속에 기도하며 곁에 있어 달라고 부탁했단다. 지금 필요한 도움을 가까운 이에게 요청하는 것도 좋겠구나.",
  },
  {
    pattern: /기도|주기도문/,
    refs: "마 6:5–13, 눅 11:1–4",
    first: "내가 제자들과 기도를 나누었을 때, 먼저 하나님을 아버지로 부르도록 가르쳤단다. 오늘 필요한 양식을 구하고, 잘못을 용서받고 이웃을 용서할 마음을 구하렴.",
    second: "한적한 자리에서 지금 마음에 가장 무거운 것을 솔직히 말해 보렴. 다른 사람에게 들리기 위한 말이 필요하지는 않단다.",
  },
  {
    pattern: /막달라|빈 무덤|부활/,
    refs: "요 20:11–18, 고전 15:3–8",
    first: "요한복음은 막달라 마리아가 빈 무덤 곁에서 슬퍼하다가 이름을 부르는 소리를 듣고 나를 알아보았다고 전한단다.",
    second: "고린도전서는 초기 교회가 전해 받은 내 죽음과 부활에 대한 증언을 기록하지. 더 알고 싶다면 두 본문을 각각 읽어 보렴.",
  },
]

export function demoDraft(input: ChatRequest, chunks: readonly ResearchChunk[]): Draft {
  const query = input.question
  if (/최신|속보|올해|오늘.+(발표|발간)|현재.+(진행|현황)/.test(query)) return { outcome: "insufficient", paragraphs: [] }
  const followup = /^(그런데|그럼|그러면|좀 더)/.test(query)
    ? input.history.filter((item) => item.role === "user").at(-1)?.text ?? ""
    : ""
  const example = examples.find(({ pattern }) => pattern.test(query + " " + followup))
  if (example) {
    const ids = bibleReferences(example.refs).map((ref) => ref.id)
    return { outcome: "answered", paragraphs: [example.first, example.second].map((text) => ({
      text, kind: "dialogue", sourceIds: ids,
    })) }
  }
  const explicit = bibleReferences(query)
  const hit = chaptersMatch(explicit, chunks) ?? chunks.find((chunk) => {
    if (/평양\s*대부흥/.test(query)) return chunk.section === "14.3" && /1907년 평양/.test(chunk.text)
    const keyword = query.match(/(니케아|이사야|바울|사해문서|마태복음|마가복음|누가복음|요한복음|가룟 유다|이승훈|삭개오|세례 요한)/)?.[0]
    return keyword && (chunk.title.includes(keyword) || chunk.text.includes(keyword))
  })
  if (!hit) return { outcome: "insufficient", paragraphs: [] }
  return { outcome: "partial", paragraphs: [{
    kind: "context", text: "연구 보고서에서 관련 내용을 찾았습니다. " + hit.text.slice(0, 640),
    sourceIds: [hit.id, ...hit.refs.slice(0, 3).map((ref) => ref.id)],
  }] }
}

function chaptersMatch(refs: ReturnType<typeof bibleReferences>, chunks: readonly ResearchChunk[]) {
  return refs.length
    ? chunks.find((chunk) => chunk.refs.some((ref) => refs.some((requested) =>
      ref.book === requested.book && ref.chapter <= requested.chapter && ref.endChapter >= requested.chapter)))
    : undefined
}

export const demoBibleRefs = examples.flatMap((example) => bibleReferences(example.refs))
