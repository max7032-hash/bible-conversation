const welcome = "궁금한 성경 이야기나 마음에 걸리는 일이 있으면 편하게 말씀해 주세요."
const greetings = [
  {
    phrase: /안녕히\s*(?:계세요|가세요)|다음에\s*(?:또\s*)?(?:봐요|뵐게요)|좋은\s*하루\s*보내세요/,
    opening: "또 이야기 나눠요.",
    reply: "오늘도 평안히 보내세요. 언제든 편하게 다시 찾아오세요.",
  },
  {
    phrase: /안녕히\s*주무세요|잘\s*자요|좋은\s*밤\s*(?:되세요|보내세요)/,
    opening: "편안한 밤 보내세요.",
    reply: "편안한 밤 보내세요. 오늘 하루도 수고 많으셨어요.",
  },
  {
    phrase: /감사합니다|감사해요|고맙습니다|고마워요|고마워|덕분이에요/,
    opening: "함께 이야기 나눠 주셔서 고마워요.",
    reply: "저도 함께 이야기 나눠 주셔서 고마워요. 더 궁금한 게 생기면 편하게 말씀해 주세요.",
  },
  {
    phrase: /좋은\s*아침(?:이에요|입니다)?|굿\s*모닝|good morning/,
    opening: "좋은 아침이에요.",
    reply: "좋은 아침이에요. 오늘도 평안하게 하루를 시작하시길 바라요. " + welcome,
  },
  {
    phrase: /좋은\s*저녁(?:이에요|입니다)?|good evening/,
    opening: "좋은 저녁이에요.",
    reply: "좋은 저녁이에요. " + welcome,
  },
  {
    phrase: /샬롬|shalom/,
    opening: "샬롬!",
    reply: "샬롬! 마음에 평안이 함께하길 바라요. " + welcome,
  },
  {
    phrase: /안녕\s*(?:하세요|하세여|하십니까)?|안뇽|반갑습니다|반가워요|처음\s*뵙겠습니다|(?:잘|어떻게)\s*지내세요|hello|hi/,
    opening: "안녕하세요.",
    reply: "안녕하세요. 반가워요. " + welcome,
  },
].map(({ phrase, opening, reply }) => ({
  pattern: new RegExp("^(?:" + phrase.source + ")(?=$|[\\s,.!?…~:;]|\\p{Extended_Pictographic})", "iu"),
  opening,
  reply,
}))

const leadingDecoration = /^[\s,.!?…~:;\uFE0F\u200D\p{Extended_Pictographic}]+/u
const leadingAddress = /^(예수님|주님|하나님)(?:\s*[,!.:]\s*|\s+)/u
const onlyAddress = /^(?:예수님|주님|하나님)[\s,.!?…~:;\uFE0F\p{Extended_Pictographic}]*$/u

export function greetingIn(text: string) {
  const cleaned = text.normalize("NFKC").trim().replace(leadingDecoration, "")
  const address = leadingAddress.exec(cleaned)
  let rest = address ? cleaned.slice(address[0].length) : cleaned
  let first: (typeof greetings)[number] | undefined
  let last: (typeof greetings)[number] | undefined
  for (;;) {
    const greeting = greetings.find(({ pattern }) => pattern.test(rest))
    const match = greeting?.pattern.exec(rest)
    if (!greeting || !match || /^\s*(?:이라는|라고|라는|란\s|의\s|뜻|의미|표현)/u.test(rest.slice(match[0].length))) break
    first ??= greeting
    last = greeting
    rest = rest.slice(match[0].length).replace(leadingDecoration, "")
  }
  if (!first || !last) return undefined
  if (onlyAddress.test(rest)) rest = ""
  if (rest && address) rest = address[1] + ", " + rest
  return { opening: first.opening, reply: last.reply, rest }
}
