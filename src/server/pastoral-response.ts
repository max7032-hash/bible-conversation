import type { ChatRequest } from "@/lib/contracts"
import { bibleReferences } from "@/lib/research/bible"
import { passageSource, type LocalAnswer } from "./local-answer"
import { hymnDetails, requestedHymnNumber } from "./music/recommendations"
import { themesIn, type MusicTheme } from "./music/topics"

type Situation = { pattern: RegExp; refs: string; text: string; everyday: string; followup: string; themes: readonly MusicTheme[] }
const situations: Situation[] = [
  {
    pattern: /돌아가셨|돌아가셔|세상(?:을)?\s*떠났|장례|사별|상실|잃었|잃어서|슬프|슬퍼|슬픔|그립|그리워|눈물이/u,
    refs: "요 11:33–36, 시 34:18",
    text: "슬픔을 서둘러 다 털어낼 필요는 없단다. 나는 나사로의 죽음 앞에서 마리아와 함께 울었지. 시편은 마음이 상한 사람에게 하나님이 가까이 계신다고 고백한단다. 오늘은 그 마음을 나눌 수 있는 사람에게 잠시 곁에 있어 달라고 말해 보렴.",
    everyday: "슬픔을 서둘러 정리할 필요는 없어요. 오늘 해야 할 일 가운데 미룰 수 있는 건 미뤄도 괜찮아요. 마음을 나누고 싶은 사람이 있다면 잠시 곁에 있어 달라고 부탁해 보세요.",
    followup: "그리움이나 슬픔이 가장 크게 드는 순간이 언제인지, 편한 만큼 이야기해 주실래요?",
    themes: ["grief", "comfort", "hope"],
  },
  {
    pattern: /불안|염려|걱정|두려|무서워|공황|긴장|가슴이\s*두근/u,
    refs: "마 6:25–34, 빌 4:6–7",
    text: "마음이 불안할 때는 아직 오지 않은 일까지 한꺼번에 감당하는 것처럼 느껴질 수 있지. 나는 오늘 하루에 필요한 것을 바라보라고 가르쳤단다. 빌립보서의 권면처럼 염려를 숨기지 말고 기도로 아뢰어 보렴. 가까운 사람에게 지금 필요한 도움을 말해도 좋단다.",
    everyday: "걱정이 겹치면 어디서부터 손대야 할지 막막할 수 있어요. 가장 마음에 걸리는 일 하나를 적고, 지금 할 수 있는 작은 행동이 있는지 살펴보세요. 혼자 감당하기 버겁다면 가까운 사람에게 지금 어떤 도움이 필요한지 말해도 괜찮아요.",
    followup: "지금 가장 마음에 걸리는 일이 하나 있다면 무엇인가요?",
    themes: ["peace", "prayer", "guidance", "courage", "faith"],
  },
  {
    pattern: /외롭|외로움|외로워|나만\s*혼자|아무도\s*(?:없|모르)|혼자라|쓸쓸/u,
    refs: "마 28:20, 갈 6:2",
    text: "혼자라고 느끼는 마음을 말해 줘서 고맙구나. 나는 제자들을 세상으로 보낼 때 함께 있겠다고 약속했단다. 갈라디아서가 서로의 짐을 지라고 권하는 것처럼, 오늘 믿을 수 있는 한 사람에게 네 안부를 전하고 이야기할 시간을 청해 보렴.",
    everyday: "외롭다는 마음을 꺼내 줘서 고마워요. 편하게 연락할 수 있는 한 사람에게 오늘의 안부를 전해 보세요. 긴 이야기가 부담스럽다면 잠깐 통화할 수 있는지 물어보는 것부터 시작해도 좋아요.",
    followup: "어떤 순간에 혼자라는 느낌이 가장 크게 드나요?",
    themes: ["loneliness", "comfort", "blessing"],
  },
  {
    pattern: /죄책감|자책|후회|실수했|실패했|시험에\s*떨어|내가\s*미워|스스로가\s*싫|부끄러|낙심|자존감/u,
    refs: "요 21:15–19, 요일 1:9",
    text: "내가 베드로를 다시 만났을 때, 그의 실패가 마지막이 되게 두지 않았단다. 잘못한 일이 있다면 정직하게 인정하고, 할 수 있는 만큼 바로잡으렴. 요한일서는 자백하는 이에게 하나님의 용서를 말한단다. 오늘 할 수 있는 한 걸음부터 생각해 보렴.",
    everyday: "한 번의 실수나 실패가 마음에 오래 남을 수 있어요. 일어난 일과 그 일에 대해 스스로 내린 평가를 나눠 적어 보세요. 바로잡거나 다시 시도할 수 있는 일이 있다면 오늘 할 수 있는 한 가지부터 골라 보세요.",
    followup: "그중 가장 마음에 남는 일이 무엇인지 함께 살펴볼까요?",
    themes: ["repentance", "grace", "comfort"],
  },
  {
    pattern: /지쳤|지쳐|지친|힘들|힘이\s*들|버겁|버거워|버거웠|기운이\s*없|피곤|우울|번아웃|몸이\s*아프|아파요|입원|수술|투병|치료받/u,
    refs: "마 11:28–30, 막 6:31",
    text: "몸과 마음에 짐이 무거울 때는 잠시 쉬어도 괜찮단다. 나는 수고하고 무거운 짐을 진 이들을 불렀고, 바빴던 제자들에게도 따로 가서 쉬자고 했지. 오늘 할 일을 모두 떠안기보다 잠깐 쉴 시간을 만들고, 필요하면 가까운 사람에게 그 짐을 함께 나눠 달라고 말해 보렴.",
    everyday: "많이 지친 날에는 오늘 꼭 해야 할 일 한 가지만 골라 보세요. 미룰 수 있는 일은 뒤로 미루고 잠깐 쉴 시간을 만들어도 괜찮아요. 혼자 하기 버거운 일이 있다면 가까운 사람에게 구체적으로 부탁해 보세요.",
    followup: "요즘 하루 중 언제 가장 지치거나 버겁게 느껴지나요?",
    themes: ["rest", "comfort", "peace"],
  },
  {
    pattern: /갈등|다퉜|싸웠|싸우고|억울|속상|화가\s*나|상처받|헤어졌|이별|미워서|마음이\s*상했|용서.{0,8}어려/u,
    refs: "마 7:12, 롬 12:17–18",
    text: "마음이 상했을 때 바로 대답하기는 쉽지 않지. 나는 네가 대접받고 싶은 방식으로 사람을 대하라고 가르쳤단다. 로마서는 할 수 있는 범위에서 화평을 구하라고 권해. 안전한 거리에서 마음을 가라앉히고, 상대에게 어떤 일이 힘들었는지 한 문장으로 정리해 보렴.",
    everyday: "마음이 상한 채로 이야기를 이어가기 어렵다면 잠시 시간을 두세요. 대화를 다시 할 수 있을 때, 어떤 일이 있었고 그때 어떻게 느꼈는지 짧게 말해 보세요.",
    followup: "이 일에서 가장 마음이 아팠던 부분은 무엇인가요?",
    themes: ["reconciliation", "peace", "prayer", "comfort"],
  },
  {
    pattern: /어찌할\s*바|막막|뭘\s*해야|어떻게\s*할지|결정을\s*못|고민|진로|이직|앞날|갈림길/u,
    refs: "약 1:5, 잠 15:22",
    text: "앞길이 막막할 때는 답을 한꺼번에 정하려고 애쓰지 않아도 된단다. 야고보서는 지혜를 하나님께 구하라고 하고, 잠언은 조언을 들을 때 계획이 든든해진다고 말해. 네가 중요하게 생각하는 것을 적고 믿을 만한 사람과 한 가지 선택부터 살펴보렴.",
    everyday: "결정할 일이 많다면 선택지마다 가장 중요한 조건 한두 가지를 적어 보세요. 지금 확인할 수 있는 정보와 시간이 더 필요한 정보를 나누면 오늘 할 일이 조금 더 선명해져요.",
    followup: "지금 결정하기 가장 어려운 일이 무엇인지 들려주실래요?",
    themes: ["guidance", "prayer", "faith"],
  },
  {
    pattern: /감사한|감사해|감사하고|기뻐|기쁘|행복|기쁜|합격했|좋은\s*소식/u,
    refs: "살전 5:16–18, 시 103:1–5",
    text: "기쁜 일을 함께 나눠 줘서 고맙구나. 데살로니가전서는 기쁨과 기도와 감사를 함께 권하고, 시편은 받은 은혜를 잊지 않도록 자신에게 일깨운단다. 오늘 감사하고 싶은 일과 사람을 하나 떠올려, 그 마음을 기도나 짧은 인사로 전해 보렴.",
    everyday: "기쁜 소식을 나눠 줘서 고마워요. 오늘 유독 기뻤던 순간을 짧게 적어 두거나, 함께 기뻐할 사람에게 소식을 전해 보세요.",
    followup: "그중 어떤 일이 가장 기억에 남나요?",
    themes: ["gratitude", "grace", "praise"],
  },
]

const recommendationRequest = /(?:찬송가|찬송곡|찬송|찬양|ccm|복음성가).{0,30}(?:추천|듣고\s*싶|들려|어울리|듣기\s*좋|\d+\s*곡)|(?:추천|듣기\s*좋).{0,20}(?:찬송가|찬양|ccm|복음성가)/iu
const anotherSong = /(?:다른|새로운|추가로|더|또|이어).{0,15}(?:곡(?=$|[\s.!?을를이은는과]|으로|로)|찬양|찬송|노래|ccm)|(?:곡|찬양).{0,12}(?:다른|바꿔|한\s*번\s*더)|^(?:다른\s*(?:걸로|것으로)|추가로|더|또)\s*(?:추천|들려)/iu
const counselingRequest = /(?:상담|위로|격려)(?:을|를|이)?\s*(?:좀\s*)?(?:해\s*(?:줘|줄|주|달라)|받고\s*싶|하고\s*싶|부탁|요청|필요)|(?:상담|위로|격려)\s*(?:가능|받을\s*수)|(?:제|내)\s*(?:마음|고민|이야기).{0,12}들어\s*(?:줘|줄|주)|^(?:상담|위로)[?!.]*$/u
const factualRequest = /(?:통계|진단\s*기준|처방|주가|시세|날씨|가격|뉴스|논문).{0,24}(?:알려|찾아|추천|비교|보여)/u
const situationDisclosure = /(?:[가-힣]요|습니다)[.!]?$/u
const newQuestion = /어떤|어떻게|무엇|뭐|왜|어때|언제|어디|얼마|알려|추천|작성|설명|싶어요\s*\?|\?$/u
const personal = /(?:^|[\s,])(?:저는|제가|제|나는|내가|내|저희)(?=[\s,])|요즘|요새|마음이|기분이|저한테|나한테|요며칠/u
const directFeeling = /(?:불안|걱정|염려|막막|힘들|슬프|슬퍼|외롭|외로워|무서워|두려워|피곤|속상|우울|지쳐|지쳤|버거워|버거웠|기뻐|기쁘|후회|행복|상처받|아파|고민)(?:해|하|했|돼|되|됐|예)?(?:어?요|아요|네요|습니다|겠어요|고\s*있어요)|(?:돌아가셨|돌아가셔|병원에\s*있|수술을\s*앞두|합격했|떨어졌|헤어졌|싸웠|잠이\s*안\s*와)/u
const urgent = /죽고\s*싶|자해(?:하고\s*싶|할\s*것\s*같|했어)|(?:스스로|제|내)\s*목숨을\s*(?:끊|버리)|당장.{0,15}(?:해치고\s*싶|죽일\s*것\s*같)/u

export type PastoralResponse = LocalAnswer & {
  music?: { themes: MusicTheme[]; previousQuestion: string; requested: boolean; contextQuestion?: string }
}

export function pastoralResponse(input: ChatRequest, christian: boolean): PastoralResponse | undefined {
  const question = input.question.normalize("NFKC")
  if (urgent.test(question)) {
    const sources = christian ? bibleReferences("시 34:18").map(passageSource) : []
    const safety = "지금은 안전이 가장 중요해요. 가까운 사람에게 바로 연락해서 곁에 와 달라고 부탁하세요. 당장 자신이나 누군가를 해칠 위험이 있다면 현지 응급서비스에 연락하거나 가까운 응급실로 가세요."
    const support = christian ? " 시편은 마음이 상한 사람에게 하나님이 가까이 계신다고 말해요." : ""
    return { outcome: "answered", sources, paragraphs: [
      { kind: christian ? "biblical" : "context", text: safety + support, sourceIds: sources.map(({ id }) => id) },
    ] }
  }

  const hymnNumber = requestedHymnNumber(question)
  const wantsAnother = Boolean(input.previousSongUrls?.length) && anotherSong.test(question)
  const explicitlyRequested = recommendationRequest.test(question) || hymnNumber !== undefined || wantsAnother
  const previous = input.history.findLast(({ role }) => role === "user")?.text ?? ""
  const earlierMusic = wantsAnother ? input.history.findLast(({ role, text }) => role === "user" && recommendationRequest.test(text))?.text ?? previous : ""
  const continuesCounseling = !christian && counselingRequest.test(previous)
    && situationDisclosure.test(question) && !newQuestion.test(question)
  const wantsCounseling = counselingRequest.test(question) || continuesCounseling
  const personalFollowup = /(?:같은|그런|이런)\s*상황|그럴\s*때|그\s*마음/u.test(question)
    && /위로|도움|조언|찬양|말씀/u.test(question)
  const earlier = explicitlyRequested || personalFollowup || wantsCounseling ? previous : ""
  const currentMatches = situations.filter(({ pattern }) => pattern.test(question))
  const matches = currentMatches.length ? currentMatches : situations.filter(({ pattern }) => pattern.test(earlier))
  const seekingHelp = /(?:때|상황).{0,18}(?:위로|도움|어떻게|기도하|조언)/u.test(question)
  if (!explicitlyRequested && !wantsCounseling && (factualRequest.test(question)
    || !matches.length || !(personal.test(question) || directFeeling.test(question) || seekingHelp || personalFollowup))) return

  const context = matches[0]
  if (wantsCounseling && !context && !explicitlyRequested) {
    const sources = christian ? bibleReferences("시 34:18").map(passageSource) : []
    const comfort = christian ? "시편은 마음이 상한 사람에게 하나님이 가까이 계신다고 말해요. " : ""
    const checkIn = continuesCounseling
      ? "그 일에 대해 말해 주셔서 고마워요. 그 상황에서 가장 크게 느낀 감정이 무엇인가요? 그때 어떤 도움이 필요했는지도 함께 생각해 볼 수 있어요."
      : "이야기를 꺼내 주셔서 고마워요. 천천히 시작해도 괜찮아요. 요즘 어떤 일이 마음에 가장 걸리고, 그때 어떤 기분이 드나요? 편한 만큼 이야기해 주세요."
    return { outcome: "clarification", sources, paragraphs: [{
      kind: "context",
      text: comfort + checkIn,
      sourceIds: sources.map(({ id }) => id),
    }] }
  }
  const exactHymn = hymnNumber === undefined ? undefined : hymnDetails(hymnNumber)
  if (hymnNumber !== undefined && !exactHymn) {
    return { outcome: "clarification", sources: [], paragraphs: [{
      kind: "context", text: "새찬송가는 1장부터 645장까지 있어요. 찾으시는 장 번호를 다시 확인해 주세요.", sourceIds: [],
    }] }
  }
  const requestedTopics = themesIn(question)
  const unchangedMusic = wantsAnother && !requestedTopics.length && !/찬송가|찬송곡|\bccm\b|복음성가/iu.test(question)
  const themes = [...new Set(requestedTopics.length
    ? [...requestedTopics, ...currentMatches.flatMap((match) => match.themes)]
    : [...matches.flatMap((match) => match.themes), ...themesIn(earlierMusic || earlier)])]
  const isCounseling = Boolean(context && (!explicitlyRequested || wantsCounseling || personal.test(question) || directFeeling.test(question)))
  const sources = christian && isCounseling && context ? bibleReferences(context.refs).map(passageSource) : []
  const text = exactHymn ? "새찬송가 " + hymnNumber + "장 ‘" + exactHymn.title + "’이에요. " + exactHymn.description
    : isCounseling && context ? christian ? context.text : context.everyday
    : "함께 들을 찬양을 주제에 맞춰 살펴봤어요."
  return {
    outcome: "answered", sources, music: {
      themes, previousQuestion: earlierMusic, requested: explicitlyRequested,
      contextQuestion: unchangedMusic ? earlierMusic || undefined : undefined,
    },
    paragraphs: [{
      kind: christian && isCounseling ? "dialogue" : "context",
      text: context && !explicitlyRequested ? text + " " + context.followup : text,
      sourceIds: sources.map(({ id }) => id),
    }],
  }
}
