import type { AnswerParagraph, EvidenceSource } from "@/lib/contracts"
import { bibleReferences } from "@/lib/research/bible"
import { passageSource } from "./local-answer"

const perspectives = [
  {
    pattern: /과학|중력|지구|천체|태양|별자리|우주|물리|분자|얼음|소금|날씨|물.{0,8}얼|동물|식물|생태|창조세계/u,
    refs: "창 1:1, 시 19:1–4",
    text: "창세기는 세계가 하나님이 지으신 것으로 시작하고, 시편은 하늘을 바라보며 하나님의 영광을 노래합니다. 자연의 질서를 주의 깊게 살피는 일은 창조 세계에 대한 경외로 이어질 수 있어요.",
  },
  {
    pattern: /교회사|공의회|교단|종교개혁|종파|가톨릭|정교회|개신교|성직자|칼뱅|루터|교황|신학자/u,
    refs: "행 17:11, 엡 4:1–3",
    text: "사도행전의 베뢰아 사람들은 들은 가르침을 성경과 대조해 살폈습니다. 교회의 인물과 사건을 돌아볼 때에도 그 가르침을 성경에 비추어 보고, 견해가 다른 사람과는 에베소서가 권하는 겸손과 인내로 대화할 수 있어요.",
  },
  {
    pattern: /세례|침례|성찬|교리|삼위|믿음|구원|예배|기도|영생|회개|율법|복음/u,
    refs: "막 12:28–34, 행 17:11",
    text: "예수님은 하나님 사랑과 이웃 사랑을 가장 중요한 계명으로 가르치셨습니다. 신앙의 가르침을 살필 때는 베뢰아 사람들처럼 관련 성경을 읽으며, 그 가르침이 이 사랑을 어떻게 드러내는지 생각해 볼 수 있어요.",
  },
  {
    pattern: /위로|낙심|상한\s*마음/u,
    refs: "시 34:18, 마 11:28–30",
    text: "시편은 마음이 상한 사람에게 하나님이 가까이 계신다고 말합니다. 예수님은 수고하고 무거운 짐을 진 사람을 부르시고 쉼을 약속하셨어요.",
  },
  {
    pattern: /건강|의료|병원|환자|약물|치료|질병|응급/u,
    refs: "눅 10:33–37",
    text: "선한 사마리아인의 비유에서 이웃 사랑은 아픈 사람 곁에 멈추어 돌보고 필요한 도움을 연결하는 행동으로 드러납니다. 이 본문은 아픈 사람을 보살피고 곁에 있어 주는 마음을 가르쳐요.",
  },
  {
    pattern: /법률|공정|정의|사회|정치|전쟁|인권|차별|갈등|판결|재판/u,
    refs: "미 6:8, 마 7:12",
    text: "미가는 정의를 행하고 자비를 사랑하며 하나님 앞에서 겸손히 걷는 삶을 권합니다. 예수께서 가르치신 대로 상대의 처지에서 생각하면, 이 문제를 판단할 때 누구의 목소리를 들어야 할지도 살필 수 있어요.",
  },
  {
    pattern: /가족|친구|관계|사랑|상처|소통|화해|용서|결혼/u,
    refs: "마 7:12, 롬 12:17–18",
    text: "예수님은 대접받고 싶은 방식으로 사람을 대하라고 가르치셨습니다. 로마서가 권하는 화평은 각자가 할 수 있는 범위에서 구하는 것이므로, 서로를 존중하면서 필요한 경계도 지키는 데 적용할 수 있어요.",
  },
]

export function prioritizeBiblicalAnswer(question: string, paragraphs: AnswerParagraph[], sources: EvidenceSource[]) {
  const kinds = new Map(sources.map(({ id, kind }) => [id, kind]))
  const first = paragraphs.findIndex(({ sourceIds }) =>
    sourceIds.some((id) => kinds.get(id) === "bible") && sourceIds.every((id) => kinds.get(id) !== "web"))
  if (first >= 0) {
    const ordered = first === 0 ? paragraphs : [paragraphs[first], ...paragraphs.filter((_, index) => index !== first)]
    return { paragraphs: ordered, sources }
  }

  const requested = bibleReferences(question).slice(0, 4)
  const perspective = perspectives.find(({ pattern }) => pattern.test(question)) ?? {
    refs: "잠 18:13, 잠 18:17",
    text: "잠언은 사정을 충분히 듣고 여러 쪽의 말을 살핀 뒤에 판단하라고 가르칩니다. 이 질문에서도 확인할 수 있는 근거를 차분히 살피는 태도를 적용할 수 있어요.",
  }
  const evidence = (requested.length ? requested : bibleReferences(perspective.refs)).map(passageSource)
  const text = requested.length
    ? "질문하신 말씀은 바로 앞뒤에 어떤 일이 있었는지 함께 읽으면 뜻을 이해하기 쉬워요."
    : perspective.text
  const lead: AnswerParagraph = { kind: "biblical", text, sourceIds: evidence.map(({ id }) => id) }
  return { paragraphs: [lead, ...paragraphs], sources: [...evidence, ...sources] }
}
