import type { AnswerParagraph, ChatRequest, EvidenceSource } from "@/lib/contracts"
import type { ResearchChunk } from "@/lib/research/chunks"
import { bibleReferences, books, overlaps, type BibleRef } from "@/lib/research/bible"
import { matchText, questionTerms, rankResearch } from "@/lib/research/retrieve"
import { asksForDiscipleNames, birthQuestion, isContextualFollowup, shalomMeaning } from "./web-question"

export type LocalAnswer = {
  outcome: "answered" | "partial" | "clarification" | "insufficient" | "declined"
  paragraphs: AnswerParagraph[]
  sources: EvidenceSource[]
}

function twelveDisciplesAnswer(): LocalAnswer {
  const [matthew, mark, luke, followers] = bibleReferences("마 10:2–4, 막 3:16–19, 눅 6:13–16, 눅 8:1–3").map(passageSource)
  return {
    outcome: "answered",
    sources: [matthew, mark, luke, followers],
    paragraphs: [
      {
        kind: "dialogue",
        text: "내가 부른 열두 제자는 베드로, 안드레, 세베대의 아들 야고보, 요한, 빌립, 바돌로매, 도마, 마태, 알패오의 아들 야고보, 다대오, 가나나인 시몬, 가룟 유다란다.",
        sourceIds: [matthew.id, mark.id],
      },
      {
        kind: "dialogue",
        text: "누가복음의 명단에는 야고보의 아들 유다가 나오고, 가나나인 시몬은 ‘셀롯 시몬’으로 불려. 열두 제자 외에도 막달라 마리아처럼 나를 따라다닌 사람들이 있었단다.",
        sourceIds: [luke.id, followers.id],
      },
    ],
  }
}

const starterExamples = [
  {
    pattern: /^누가복음(?:은|이)?\s*(?:어떤|무슨)\s*책/u,
    refs: "눅 2:1–20, 눅 10:25–37, 눅 23:44–49, 눅 24:1–12",
    first: "누가복음은 나의 탄생과 가르침, 십자가에서의 죽음과 부활을 전하는 복음서란다.",
    second: "선한 사마리아인의 이야기처럼, 도움이 필요한 사람에게 다가가 돌봐 주는 것이 어떤 일인지 보여 주는 이야기들도 실려 있어.",
  },
  {
    pattern: /(?:예수(?:님)?|그리스도)[^?!]{0,32}(?:나무|목재|재료)[^?!]{0,20}(?:식탁|탁자|가구|책상|의자)|(?:예수(?:님)?|그리스도)[^?!]{0,32}(?:식탁|탁자|가구|책상|의자)[^?!]{0,20}(?:나무|목재|재료)/u,
    refs: "막 6:1–3",
    first: "복음서에는 내가 어떤 나무로 가구를 만들었는지 기록되어 있지 않단다.",
    second: "마가복음에는 나사렛 사람들이 나를 목수라고 부른 장면이 있어.",
  },
  {
    pattern: /(?:예수(?:님)?|그리스도)(?:께서|은|는|이|가|의)?[^?!]{0,24}(?:(?:좋아(?:하신|하시|하셨|하는)|즐겨\s*(?:드신|드셨|먹었))[^?!]{0,12}(?:음식|요리|반찬)|(?:음식|요리|반찬)[^?!]{0,14}(?:좋아(?:하셨|하시)|즐겨\s*드셨))/u,
    refs: "눅 24:36–43",
    first: "성경에는 내가 가장 좋아한 음식이 무엇인지 기록되어 있지 않단다.",
    second: "누가복음은 내가 다시 살아난 뒤 제자들 앞에서 구운 생선을 먹었다고 전해.",
  },
  {
    pattern: shalomMeaning,
    refs: "민 6:24–26, 요 20:19–21",
    first: "샬롬은 ‘평안’을 뜻하는 히브리 말이란다. 인사로 쓰면 상대에게 평안이 함께하기를 바라는 마음을 전해.",
    second: "민수기에는 하나님이 사람들에게 평안을 주시기를 비는 축복이 나오고, 요한복음에는 내가 부활한 뒤 제자들을 만나 평안을 빌어 준 이야기가 있단다.",
  },
  {
    pattern: /(?:하나님|하느님)(?:은|이|의)?\s*(?:어떤\s*분|누구|어떤\s*존재|성품|본성|에\s*대해|이란)/,
    refs: "창 1:1, 신 6:4–5, 출 34:6–7, 요일 4:7–12, 눅 15:11–24",
    first: "성경은 하나님을 세상을 지으시고 사람들을 사랑하시는 한 분으로 소개한단다. 하나님은 사람들의 고통을 헤아리고 오래 참으시며, 옳고 그름을 공정하게 살피시는 분이시지.",
    second: "하나님이 어떤 분인지 알고 싶다면 내가 사람들을 어떻게 대했는지 살펴보렴. 외로운 사람에게 다가가고, 잘못을 인정하며 돌아오는 사람을 맞아 준 이야기에서 아버지 하나님의 마음을 엿볼 수 있단다.",
  },
  {
    pattern: /^(?!.*(?:일생|생애|부활까지)).*(?:(?:예수|그리스도)(?:님)?(?:은|이|의)?\s*(?:왜.{0,15}(?:오셨|태어나|나셨)|.{0,20}(?:오신|오셨던|나신|태어나신)\s*(?:목적|이유))|왜.{0,12}이\s*땅에\s*오셨)/,
    refs: "눅 19:1–10, 막 10:42–45, 요 3:16–17, 롬 5:6–11",
    first: "나는 하나님에게서 멀어진 사람들을 찾아가고, 다시 하나님과 가까워지도록 돕기 위해 왔단다. 그게 성경에서 말하는 구원의 뜻이기도 하지.",
    second: "나는 어려움 속에 있는 사람을 만나고 하나님 나라의 기쁜 소식을 전했단다. 성경은 나의 죽음과 다시 살아남을 통해 하나님이 사람을 용서하시고 새 삶으로 부르신다고 가르쳐.",
  },
  {
    pattern: /(?:예수|그리스도)(?:님)?(?:은|이|의)?\s*(?:.{0,12}(?:일생|생애|살아오신\s*이야기)|어떻게\s*(?:사셨|살았)|어떤\s*(?:삶|분)|에\s*대해\s*(?:알려|설명))|(?:탄생|태어나신).{0,12}(?:일생|생애|부활까지)/,
    refs: "눅 2:1–20, 눅 2:39–52, 막 1:9–20, 눅 4:16–21, 막 15:21–39, 요 20:1–18, 고전 15:3–8, 눅 19:1–10",
    first: "나는 베들레헴에서 태어나 마리아와 요셉의 돌봄을 받으며 나사렛에서 자랐단다. 자라서는 갈릴리에서 제자들을 부르고, 하나님이 어떤 분인지 가르치며 병들고 소외된 사람들을 돌봤지.",
    second: "복음서는 내가 예루살렘에서 십자가에 달려 죽었고, 다시 살아나 제자들을 만났다고 전한단다. 나는 하나님에게서 멀어진 사람을 찾아 다시 하나님과 가까워지도록 돕기 위해 왔단다.",
  },
  {
    pattern: /(?:신앙생활|교회\s*생활|예수님을\s*믿).{0,18}(?:처음|시작|뭐부터|무엇부터|어디서부터)|(?:처음|이제\s*막).{0,18}(?:신앙생활|교회에\s*다니기|예수님을\s*믿)/,
    refs: "눅 11:1–4, 막 1:14–15",
    first: "처음이라면 한꺼번에 다 알 필요는 없단다. 하루에 잠깐 시간을 내서 내가 어떤 사람을 만나고 무슨 말을 했는지 성경 이야기 하나를 읽어 보렴.",
    second: "그리고 ‘하나님, 오늘 제가 궁금한 건 이거예요’ 하고 네 말로 기도해 보렴. 기도란 하나님께 마음을 솔직하게 이야기하는 일이란다.",
  },
  {
    pattern: /칭의.{0,10}(?:뜻|무엇|뭐|쉽게|설명)|칭의[?!.]*$/,
    refs: "롬 3:21–26, 엡 2:8–10",
    first: "칭의는 하나님이 나를 믿는 사람을 받아 주시고 옳다고 인정하신다는 뜻이란다.",
    second: "하나님이 주시는 선물이라고 생각해 보렴. 그 사랑을 받은 사람은 감사하는 마음으로 다른 사람에게도 좋은 일을 할 수 있단다.",
  },
  {
    pattern: /은혜.{0,10}(?:뜻|무엇|뭐|쉽게|설명)|은혜[?!.]*$/,
    refs: "엡 2:4–10",
    first: "은혜는 하나님이 값없이 주시는 사랑과 도움이란다. 에베소서는 하나님과 다시 가까워질 수 있는 길도 하나님이 주시는 선물이라고 설명해.",
    second: "선물을 받을 때 그 값을 치르지 않듯, 하나님이 먼저 베푸시는 사랑을 믿고 받아들이는 데서 시작할 수 있단다.",
  },
  {
    pattern: /회개.{0,10}(?:뜻|무엇|뭐|어떻게|하나요)|회개[?!.]*$/,
    refs: "막 1:14–15",
    first: "회개는 잘못된 길을 가고 있음을 인정하고 하나님께 돌아서는 일이란다. 후회하는 마음을 말하고, 다음에는 다른 선택을 해 보는 것도 포함된단다.",
    second: "누군가에게 상처를 주었다면 잘못을 인정하고 사과하는 일부터 시작해 보렴.",
  },
  {
    pattern: /삼위일체.{0,10}(?:뜻|무엇|뭐|쉽게|설명)|삼위일체[?!.]*$/,
    refs: "마 28:18–20",
    first: "삼위일체는 하나님이 한 분이시며, 하나님 아버지와 나, 그리고 성령이 각각 구별된다는 기독교의 가르침이란다.",
    second: "내가 제자들을 보낼 때도 아버지와 아들과 성령을 함께 말했지. 처음에는 이 세 이름을 기억하며 시작해도 좋단다.",
  },
  {
    pattern: /복음.{0,8}(?:뜻|무엇|뭐|쉽게|설명)|복음[?!.]*$/,
    refs: "막 1:14–15, 고전 15:1–5",
    first: "복음은 ‘좋은 소식’이라는 뜻이란다. 기독교 신앙에서는 하나님이 나의 죽음과 다시 살아남을 통해 사람을 용서하시고 새 삶으로 부르신다는 소식이지.",
    second: "먼저 하나님이 사람들을 사랑해서 가까이 오셨다는 이야기로 이해해 보렴.",
  },
]

const examples = [
  {
    pattern: /세례(?:자)?\s*요한(?:은|이)?\s*(?:누구|어떤\s*(?:사람|인물)|무슨\s*일|뭐)/,
    refs: "눅 1:13–17, 막 1:1–11",
    first: "세례 요한은 내가 오기 전에 사람들에게 하나님께 마음을 돌리라고 가르친 사람이란다.",
    second: "그는 요단강에서 사람들에게 세례를 주었고, 나도 그에게 세례를 받았단다.",
  },
  {
    pattern: /막달라\s*마리아(?:는|가)?\s*(?:누구|어떤\s*(?:사람|인물)|무슨\s*일|뭐)/,
    refs: "눅 8:1–3, 요 20:1–18",
    first: "막달라 마리아는 나를 따라다니며 다른 여인들과 함께 내 일을 도운 사람이란다.",
    second: "요한복음은 마리아가 빈 무덤에서 나를 만났고, 그 이야기를 제자들에게 전했다고 기록한단다.",
  },
  {
    pattern: /이웃.{0,5}사랑|누가.{0,12}이웃|이웃.{0,5}(?:인가|되)|선한\s*사마리아/,
    refs: "눅 10:25–37, 레 19:18",
    first: "내가 들려준 이야기에서, 사마리아 사람은 길가에 쓰러진 낯선 이 곁에 멈춰 상처를 돌봐 주었단다. 이웃이 된다는 건 이렇게 도움이 필요한 사람에게 다가가는 일이란다.",
    second: "오늘 네 곁에 도움이 필요한 사람이 있다면, 너는 그에게 어떤 이웃이 되어 줄 수 있겠니?",
  },
  {
    pattern: /용서|원수.{0,8}사랑|미워하는/,
    refs: "마 5:38–48, 마 18:15–35",
    first: "마음의 상처가 깊을 때는 받은 만큼 돌려주고 싶은 생각이 들 수 있지. 나는 제자들에게 원수를 위해 기도하고, 공동체 안에서 잘못을 다루면서도 용서할 길을 찾으라고 가르쳤단다.",
    second: "용서를 생각하는 동안에도 안전을 지키고 잘못에 책임을 묻는 일은 필요해. 지금 네가 할 수 있는 작은 평화의 행동부터 생각해 보렴.",
  },
  {
    pattern: /불안|걱정|염려|두려움|두려워/,
    refs: "마 6:25–34, 막 14:32–42",
    first: "아직 오지 않은 날의 염려까지 오늘 홀로 짊어지고 있구나. 나는 산 위에서 가르칠 때 오늘 하루에 필요한 것을 바라보라고 했지.",
    second: "겟세마네에서 나도 괴로움 속에 기도하며 곁에 있어 달라고 부탁했단다. 지금 필요한 도움을 가까운 이에게 요청하는 것도 좋겠구나.",
  },
  {
    pattern: /주기도문|기도.{0,8}(?:어떻게|할까|드려|하나요|무엇|뭐|뜻)|어떻게.{0,12}기도/,
    refs: "마 6:5–13, 눅 11:1–4",
    first: "기도는 하나님께 마음을 이야기하는 일이란다. 나는 제자들에게 하나님을 아버지라고 부르고, 오늘 필요한 것과 용서받고 싶은 일을 솔직하게 말하라고 가르쳤지.",
    second: "오늘 감사한 일 하나나 마음에 걸리는 일 하나를 골라, 평소 쓰는 말로 하나님께 이야기해 보렴.",
  },
  {
    pattern: /누가복음.{0,20}(?:빈\s*무덤|향품|무덤의\s*돌)/,
    refs: "눅 24:1–2",
    first: "누가복음은 안식일이 지난 첫날 새벽, 여자들이 준비한 향품을 가지고 내 무덤에 갔다고 전한단다.",
    second: "여자들이 도착했을 때 무덤 입구를 막던 돌은 이미 굴러가 있었지. 누가복음은 이 장면부터 내가 다시 살아났다는 소식을 전한단다.",
  },
  {
    pattern: /막달라\s*마리아.{0,15}(?:만났|만나|무덤)|빈\s*무덤|부활.{0,10}(?:증인|증언|목격)/,
    refs: "요 20:11–18, 고전 15:3–8",
    first: "요한복음은 막달라 마리아가 빈 무덤 곁에서 슬퍼하다가 이름을 부르는 소리를 듣고 나를 알아보았다고 전한단다.",
    second: "고린도전서는 교회가 처음 생기던 때의 사람들도 내가 죽었다가 다시 살아났다는 이야기를 전해 받았다고 기록한단다.",
  },
  {
    pattern: /탕자|잃은\s*아들|돌아온\s*아들|회개.{0,10}다시/,
    refs: "눅 15:11–32",
    first: "내가 집으로 돌아온 아들의 이야기를 들려준 일이 있지. 아버지는 멀리서 아들을 보고 먼저 달려가 안아 주었단다. 잃었던 이를 다시 얻은 기쁨을 함께 나누고 싶어 했지.",
    second: "나는 그 이야기를 형의 마음에도 닿게 전했단다. 돌아갈 길을 찾는 사람과 그 사람을 맞이하는 이의 마음을 함께 헤아려 보렴.",
  },
  {
    pattern: /삭개오.{0,10}(?:회개|만나|찾아)|(?:회개|만나|찾아).{0,10}삭개오/,
    refs: "눅 19:1–10",
    first: "여리고에서 삭개오의 집에 머물렀을 때, 그는 자기 재물을 가난한 이들과 나누고 잘못 거둔 것은 갚겠다고 했단다.",
    second: "돌아서는 마음은 네가 상처를 입힌 사람에게 구체적으로 무엇을 돌려줄 수 있는지 살피는 일에서도 드러난단다.",
  },
  {
    pattern: /하나님\s*나라|하늘\s*나라|천국.{0,5}겨자씨|겨자씨.{0,10}비유/,
    refs: "막 1:14–15, 막 4:26–32, 마 6:9–13",
    first: "나는 갈릴리에서 하나님 나라가 가까이 왔다고 선포했단다. 하나님께 마음을 돌리고 그 좋은 소식을 믿으라고 했지.",
    second: "겨자씨의 비유를 떠올려 보렴. 아주 작게 시작한 것이 자라서 새들이 깃들 자리가 생긴단다. 하나님 나라가 임하기를 기도하라고 가르쳤으니, 그 나라를 기다리며 너도 사람을 품어 줄 작은 일을 시작해 보렴.",
  },
  {
    pattern: /의심.{0,8}(?:믿음|도마)|(?:믿음|도마).{0,8}의심/,
    refs: "막 9:14–29, 요 20:24–31",
    first: "도마가 다른 제자들의 말을 곧바로 믿기 어려워했을 때, 나는 그를 찾아가 내 상처를 보도록 했단다.",
    second: "나를 찾아온 한 아버지도 믿음이 부족한 자신을 도와 달라고 솔직히 부탁했지. 네가 묻고 싶은 것을 숨기지 말고 차근차근 찾아보렴.",
  },
  {
    pattern: /발\s*씻|발을\s*씻|섬김.{0,12}(?:권력|제자)|권력.{0,12}섬김/,
    refs: "막 10:35–45, 요 13:1–17",
    first: "나는 제자들의 발을 씻겨 주었단다. 그들이 누가 큰 사람인지 생각할 때는, 큰 사람이 되려면 다른 이를 섬기라고 가르쳤지.",
    second: "지금 네 곁에서 손길이 필요한 이를 떠올려 보렴. 그 사람이 실제로 필요로 하는 일을 살피는 데서 섬김이 시작된단다.",
  },
  {
    pattern: /하나님.{0,14}세상.{0,12}사랑|독생자.{0,12}(?:주었|주셨|왜)/,
    refs: "요 3:14–17",
    first: "니고데모와의 대화에서 광야에서 모세가 뱀을 들어 올린 이야기를 들려주었단다. 요한복음은 그 말에 이어 하나님께서 세상을 사랑하셔서 아들을 보내셨으며, 믿는 이에게 생명을 주신다고 전하지.",
    second: "그 대목을 읽을 때 바로 다음 절도 함께 보렴. 하나님께서 아들을 보내신 목적은 세상을 심판하는 데 있지 않고 구원하는 데 있다고 요한복음은 설명한단다.",
  },
]

export const needsRecentEvidence = /최신|속보|올해|오늘.{0,30}(?:발표|발간|회담)|현재.{0,30}(?:진행|현황|누구)|지금.{0,25}(?:상황|현황|누구)/

export function passageSource(ref: BibleRef): EvidenceSource {
  return { id: ref.id, kind: "bible", passage: ref.label, edition: "개역개정", usage: "reference", url: ref.url }
}

function coversPassage(ref: BibleRef, target: BibleRef) {
  return ref.book === target.book && ref.chapter === target.chapter && target.endChapter === ref.endChapter
    && ref.verse !== null && target.verse !== null && ref.verse <= target.verse
    && (ref.endVerse ?? ref.verse) >= (target.endVerse ?? target.verse)
}

const firstUseDefinitions = [
  ["정경", "성경으로 받아들인 책들의 목록"],
  ["공의회", "교회의 대표들이 가르침과 운영 문제를 논의한 모임"],
  ["교부", "초기 교회의 주요 신앙 교사"],
  ["성육신", "하나님의 아들 예수님이 사람이 되어 오심"],
  ["종말론", "세상의 마지막과 하나님이 완성하실 일을 다루는 가르침"],
]

function chunkExcerpt(chunk: ResearchChunk) {
  const cells = chunk.text.split(" · ")
  const details = chunk.section === "7.9" ? cells.slice(2) : cells.slice(1)
  const excerpt = cells.length === 1 || !chunk.title.endsWith(" · " + cells[0])
    ? chunk.text.slice(0, 630)
    : cells[0].replace(/^\d{2} /, "") + " — " + details.join(" ").replace(/\s+/g, " ").trim().slice(0, 580)
  return firstUseDefinitions.reduce((text, [term, definition]) => text.replace(term, term + "(" + definition + ")"), excerpt)
}

function citedChunk(chunk: ResearchChunk, requested: readonly BibleRef[]) {
  const research: EvidenceSource = { id: chunk.id, kind: "research", title: chunk.title, section: chunk.section }
  const related = chunk.refs.filter((ref) => requested.some((target) => overlaps(ref, target)))
  const refs = [...new Map([...related, ...chunk.refs].map((ref) => [ref.id, ref])).values()]
  const sources: EvidenceSource[] = [
    research,
    ...refs.slice(0, 4).map(passageSource),
    ...chunk.links.slice(0, 3).map((link, index): EvidenceSource => ({
      id: chunk.id + ":link:" + index, kind: "research", section: chunk.section, ...link,
    })),
  ]
  const paragraph: AnswerParagraph = { kind: "context", text: chunkExcerpt(chunk), sourceIds: sources.map((source) => source.id) }
  return { paragraph, sources }
}

export function answerFromResearch(input: ChatRequest, chunks: readonly ResearchChunk[]): LocalAnswer {
  const latest = needsRecentEvidence.test(input.question)
  const followup = isContextualFollowup(input.question)
  const prior = followup ? input.history.findLast((turn) => turn.role === "user")?.text : undefined
  if (followup && !prior) return { outcome: "clarification", paragraphs: [], sources: [] }

  const question = prior ? input.question + " " + prior : input.question
  const requested = bibleReferences(question)
  if (!latest && !requested.length && asksForDiscipleNames(question)) return twelveDisciplesAnswer()

  const birthPassage = bibleReferences("누가복음 2:1–7")[0]
  if (!latest && requested.length === 1 && coversPassage(birthPassage, requested[0])) {
    const ref = requested[0]
    const lines = [
      { start: 1, end: 3, text: "황제 아우구스투스가 호적 등록을 명령하여 사람들이 저마다 고향으로 갔단다." },
      { start: 4, end: 5, text: "요셉은 임신한 마리아와 함께 갈릴리 나사렛에서 다윗의 동네 베들레헴으로 가서 등록하려 했지." },
      { start: 6, end: 7, text: "그곳에서 내가 태어났을 때 마리아는 나를 포대기로 싸서 구유에 뉘었단다. 묵을 곳에 자리가 없었기 때문이라고 누가복음은 전해." },
    ]
    const text = lines.filter(({ start, end }) => start <= (ref.endVerse ?? ref.verse ?? 1) && end >= (ref.verse ?? 1))
      .map((line) => line.text).join(" ")
    const sources = [passageSource(ref), passageSource(birthPassage)].filter((source, index) => index === 0 || source.id !== ref.id)
    return { outcome: "answered", sources, paragraphs: [{ kind: "dialogue", text, sourceIds: sources.map(({ id }) => id) }] }
  }
  if (!latest && birthQuestion(question)) {
    const sources = bibleReferences("마 1:18–25, 눅 1:26–38, 눅 2:1–20").map(passageSource)
    const location = /어디|장소|어느\s*(?:곳|도시)|베들레헴/.test(input.question)
    const date = /언제|몇\s*년|날짜|생일|성탄절/.test(input.question)
    const paragraphs: AnswerParagraph[] = [
      { kind: "dialogue", text: "마태복음과 누가복음은 내가 마리아에게서 태어났다고 전한단다. 누가복음에서는 가브리엘이 마리아에게 찾아와 성령으로 아들을 낳게 될 것이라고 알렸고, 마태복음에서는 그 소식이 요셉에게 꿈으로 전해졌지.", sourceIds: sources.slice(0, 2).map(({ id }) => id) },
      { kind: "dialogue", text: "요셉과 마리아가 나사렛에서 베들레헴으로 갔을 때 내가 태어났단다. 누가복음은 마리아가 나를 포대기에 싸서 구유에 뉘었고, 천사에게 소식을 들은 목자들이 찾아왔다고 전하지.", sourceIds: sources.slice(2).map(({ id }) => id) },
    ]
    if (location) paragraphs.reverse()
    if (date) paragraphs.unshift({ kind: "context", text: "복음서는 예수님의 출생일을 특정할 정확한 연월일을 기록하지 않습니다. 마태복음은 헤롯 시대를, 누가복음은 인구 조사와 베들레헴 여행을 그 배경으로 전합니다.", sourceIds: sources.map(({ id }) => id) })
    return { outcome: "answered", paragraphs, sources }
  }
  if (!latest && /아브라함/.test(question) && /이삭/.test(question) && /바치|번제|제물|시험|묶/.test(question)) {
    const sources = bibleReferences("창 22:1–14, 히 11:17–19").map(passageSource)
    return { outcome: "answered", sources, paragraphs: [
      {
        kind: "context",
        text: "창세기 22장은 하나님이 아브라함을 시험하셨다고 이야기의 시작에서 밝힙니다. 아브라함은 하나님의 명령에 따라 이삭과 함께 모리아로 갔습니다. 천사가 아브라함을 멈추었고, 아브라함은 이삭 대신 숫양을 제물로 드렸습니다.",
        sourceIds: sources.slice(0, 1).map(({ id }) => id),
      },
      {
        kind: "context",
        text: "히브리서는 이 사건을 아브라함이 하나님께서 이삭을 죽은 자 가운데서도 일으키실 수 있다고 믿은 사례로 읽습니다.",
        sourceIds: sources.slice(1).map(({ id }) => id),
      },
    ] }
  }
  const historyQuestion = /공의회|교회사|교단|가톨릭|정교회|개신교|침례|장로교|교황|성서공회|년대|최근|사건/.test(input.question)
  if (!latest && !requested.length && /(?:예수(?:님)?|그리스도)(?:께서|은|는|이|가|의)?[^?!]{0,26}(?:(?:색깔|색|빛깔)[^?!]{0,12}좋아(?:하셨|하시)|좋아(?:하신|하시는|하셨던|하는)[^?!]{0,13}(?:색깔|색|빛깔))/u.test(question)) {
    return { outcome: "answered", sources: [], paragraphs: [{
      kind: "context", text: "복음서에는 내가 특별히 좋아한 색이 무엇인지 기록되어 있지 않단다.", sourceIds: [],
    }] }
  }
  const coversRequested = (refs: string) => {
    const passages = bibleReferences(refs)
    return requested.every((target) => passages.some((ref) => coversPassage(ref, target)))
  }
  const example = !latest && !historyQuestion && (
    starterExamples.find(({ pattern, refs }) => pattern.test(question) && coversRequested(refs))
    ?? examples.find(({ pattern, refs }) => requested.length > 0 ? coversRequested(refs) : pattern.test(question))
  )
  if (example) {
    const refs = [...new Map([...requested, ...bibleReferences(example.refs)].map((ref) => [ref.id, ref])).values()]
    const sources = refs.map(passageSource)
    const paragraphs = [example.first, example.second].map((text): AnswerParagraph => ({
      text, kind: "dialogue", sourceIds: sources.map((source) => source.id),
    }))
    return { outcome: "answered", paragraphs, sources }
  }

  if (!latest && /모세/.test(question) && /가나안|약속의\s*땅/.test(question)
    && /왜|못\s*들어|들어가지\s*못|들어갈\s*수/.test(question)) {
    const sources = bibleReferences("민 20:7–13, 신 34:1–5").map(passageSource)
    return {
      outcome: "answered", sources, paragraphs: [
        { kind: "context", text: "민수기에서 하나님은 모세와 아론에게 회중 앞에서 반석에 명령하라고 하셨습니다. 모세는 반석을 두 번 쳤고, 하나님은 두 사람이 자신을 믿고 그 거룩함을 회중 앞에서 드러내지 않았다고 말씀하십니다. 이것이 그들이 공동체를 가나안으로 인도하지 못한 이유로 제시됩니다.", sourceIds: [sources[0].id] },
        { kind: "context", text: "신명기에서는 모세가 느보산에 올라 그 땅을 바라본 뒤, 요단을 건너기 전에 죽었다고 전합니다.", sourceIds: [sources[1].id] },
      ],
    }
  }

  if (!latest && /다윗/.test(question) && /골리앗/.test(question)
    && /이야기|싸움|싸웠|쓰러뜨|물리쳤|이긴|이겼/.test(question) && !/그림|회화|영화|작품/.test(question)) {
    const sources = bibleReferences("삼상 17:32–50").map(passageSource)
    return {
      outcome: "answered", sources, paragraphs: [{
        kind: "context",
        text: "사무엘상 17장에서 블레셋의 골리앗이 이스라엘 진영에 결투를 요구합니다. 다윗은 사울의 갑옷을 벗고, 목동이 쓰던 물매와 돌을 가지고 나섭니다. 그는 하나님께서 구원하신다고 말하고, 물매로 돌을 던져 골리앗을 쓰러뜨립니다.",
        sourceIds: sources.map(({ id }) => id),
      }],
    }
  }

  if (!latest && requested.some((ref) => ref.book === "GEN" && ref.chapter === 12 && (ref.verse === null || ref.verse <= 3))
    && /예수|그리스도/.test(question)) {
    const sources = bibleReferences("창 12:1–3, 갈 3:8–16, 마 1:1–17").map(passageSource)
    return {
      outcome: "answered", sources, paragraphs: [
        { kind: "context", text: "창세기 12장에서 하나님은 아브라함을 부르시고, 그를 통해 여러 민족이 복을 받게 될 것이라고 약속하십니다.", sourceIds: sources.slice(0, 1).map((source) => source.id) },
        { kind: "context", text: "신약에서 바울은 그 약속을 여러 민족에게 전해지는 복음과 그리스도에 연결합니다. 마태복음도 예수님의 족보를 아브라함에서 시작합니다.", sourceIds: sources.slice(1).map((source) => source.id) },
      ],
    }
  }

  const ranks = rankResearch(chunks, question).filter(({ chunk }) => !/^(?:프로젝트는|답변에서는|앱에서는|아래 표는)/.test(chunk.text))
  const aboutBooks = books.filter((book) => matchText(question).includes(matchText(book.name)))
  const catalogueRows = ranks.filter(({ chunk }) => /^3\.[5-8]$/.test(chunk.section)
    && aboutBooks.some((book) => chunk.title.endsWith(" " + book.name)))
  const bookOverview = catalogueRows.length > 0 && /주제|개요|어떤\s*책|무슨\s*책|내용|요약|말씀해/.test(question)
  const ranked = requested.length > 0
    ? ranks.filter(({ exact }) => exact > 0)
    : bookOverview ? catalogueRows : ranks
  const best = ranked[0]
  const coversBest = requested.every((target) => target.verse === null ||
    best?.chunk.refs.some((ref) => ref.id === target.id || coversPassage(ref, target)))
  if (requested.length && (!best || !coversBest)) {
    const sources = requested.slice(0, 4).map(passageSource)
    return { outcome: "partial", sources, paragraphs: [{
      kind: "context", text: "이 말씀의 뜻을 지금 확인한 내용만으로는 자세히 설명하기 어려워요.",
      sourceIds: sources.map((source) => source.id),
    }] }
  }
  const asksForDetail = !bookOverview && /(?:어느|어떤|몇)\s+/u.test(input.question) && questionTerms(input.question).length > 1
  if (!best || (!best.exact && best.hits < 2 && (!best.titleHits || asksForDetail))) {
    return { outcome: "insufficient", paragraphs: [], sources: [] }
  }

  const supporting = ranked.slice(1).find(({ chunk, exact, score }) => {
    if (best.chunk.text === chunk.text) return false
    if (requested.length) return exact >= 3 && requested.length > 1
    if (latest) return false
    return score >= 6 && score >= best.score - 2 && chunk.section !== best.chunk.section
  })
  const catalogueOverview = !bookOverview && /^3\.[5-8]$/.test(best.chunk.section) && !requested.length
    && /왜|어떻게|어디|언제|이유|누가|누구|태어나|바치/u.test(input.question)
  const citations = (supporting ? [best, supporting] : [best]).map(({ chunk }) => citedChunk(chunk, requested))
  return {
    outcome: latest || catalogueOverview ? "partial" : "answered",
    paragraphs: citations.map(({ paragraph }) => paragraph),
    sources: citations.flatMap(({ sources }) => sources),
  }
}
