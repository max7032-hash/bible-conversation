import { z } from "zod"
import type { SongRecommendation } from "@/lib/contracts"
import { ccmRecordings } from "./ccm"
import hymns from "./hymns.json"
import { hymnTopic, themesIn, type MusicTheme } from "./topics"

type Candidate = { song: SongRecommendation; themes: readonly MusicTheme[]; section?: string }
type Kind = SongRecommendation["kind"]

const youtubeWatch = "https://www.youtube.com/watch?v="
const defaultThemes = ["praise", "grace", "prayer", "gratitude", "faith"] as const
const hymnVideo = new Map(hymns.map((hymn) => [hymn.number, hymn]))
const hymnNotes = new Map<number, readonly [themes: readonly MusicTheme[], reason: string]>([
  [144, [["cross"], "예수님이 나를 위해 십자가에서 겪으신 고난을 생각하며 부르는 찬송이에요."]],
  [150, [["cross", "grace"], "갈보리의 십자가를 바라보며 예수님의 사랑을 기억하는 찬송이에요."]],
  [160, [["easter", "gratitude"], "예수님이 무덤에서 일어나 죽음의 권세를 이기신 일을 노래해요."]],
  [165, [["easter", "praise"], "죽음을 이기고 살아나신 예수님의 승리를 기쁘게 찬양해요."]],
  [301, [["gratitude", "grace", "newyear"], "지금까지 걸어온 길에 함께하신 하나님의 은혜를 돌아보게 해요."]],
  [305, [["grace", "repentance"], "길을 잃었다가 하나님의 은혜로 새 길을 찾은 기쁨을 담았어요."]],
  [310, [["grace", "gratitude"], "내게 믿음과 구원을 주신 하나님의 은혜에 감사하는 찬송이에요."]],
  [337, [["rest", "peace", "prayer"], "일상의 시험과 감당하기 어려운 짐을 주님께 맡기며 부르는 찬송이에요."]],
  [338, [["courage", "faith"], "어려운 때에도 하나님께 더 가까이 다가가고 싶은 마음을 담았어요."]],
  [364, [["prayer", "rest", "peace"], "분주함을 잠시 멈추고 하나님께 마음을 털어놓는 기도 시간에 어울려요."]],
  [369, [["prayer", "peace", "comfort"], "걱정과 죄책감을 친구이신 예수님께 기도로 맡기는 찬송이에요."]],
  [370, [["peace", "courage", "faith"], "두려움이 있어도 주님 안에 머물며 평안을 찾는 찬송이에요."]],
  [382, [["peace", "guidance", "comfort"], "근심하는 사람을 하나님이 돌보신다는 약속을 되새기게 해요."]],
  [384, [["guidance", "faith", "peace"], "지나온 길과 앞으로 걸어갈 길을 인도하시는 주님을 믿는 찬송이에요."]],
  [405, [["comfort", "peace", "rest"], "기댈 곳이 필요한 순간에 주님의 품을 떠올리게 해요."]],
  [412, [["peace", "rest", "comfort"], "마음이 지칠 때 하나님이 주시는 고요한 평안을 생각하며 들을 수 있어요."]],
  [413, [["peace", "rest", "grief"], "삶의 길에 시련과 슬픔이 있어도 마음의 평안을 고백하는 찬송이에요."]],
  [430, [["loneliness", "guidance", "faith"], "매일의 걸음에서 주님과 함께 걷는 즐거움을 담았어요."]],
  [438, [["grace", "gratitude", "hope"], "예수님과 함께하는 곳에서 하나님 나라의 기쁨을 맛보는 찬송이에요."]],
  [488, [["hope", "faith", "comfort"], "상황이 흔들릴 때 예수님을 든든한 기초로 삼는 소망을 고백해요."]],
  [559, [["family", "prayer", "blessing"], "부모와 자녀가 함께 예배하고 서로 사랑하는 가정을 위해 부르기 좋아요."]],
  [606, [["grief", "hope", "comfort"], "소중한 사람을 떠나보낸 자리에서 하나님과 함께할 미래의 소망을 노래해요."]],
])

const hymnCandidates: Candidate[] = hymns.flatMap(({ number, title, videoId }) => {
  const section = hymnTopic(number)
  if (!section) return []
  const note = hymnNotes.get(number)
  return [{
    song: { kind: "hymn", number, title, url: youtubeWatch + videoId, reason: note?.[1] ?? section.description },
    themes: [...new Set([...(note?.[0] ?? []), ...section.themes, ...themesIn(title)])],
    section: section.title,
  }]
})

const ccmCandidates: Candidate[] = ccmRecordings.map(([videoId, title, artist, themes, reason]) => ({
  song: { kind: "ccm", title, artist, reason, url: youtubeWatch + videoId },
  themes,
}))

export function requestedHymnNumber(text: string) {
  const match = /찬송가\s*(?:제\s*)?(\d{1,4})\s*장/u.exec(text)
  return match ? Number(match[1]) : undefined
}

export function hymnDetails(number: number) {
  const hymn = hymnVideo.get(number)
  const topic = hymnTopic(number)
  return hymn && topic ? { title: hymn.title, description: hymnNotes.get(number)?.[1] ?? topic.description } : undefined
}

function requestedKind(question: string): Kind | "both" | undefined {
  if (/(?:찬송가|찬송곡)\s*(?:으로|로)?만|(?:ccm|복음성가)(?:은|는)?\s*(?:말고|빼고|대신)/iu.test(question)) return "hymn"
  if (/(?:ccm|복음성가)\s*(?:으로|로)?만|(?:찬송가|찬송곡)(?:은|는)?\s*(?:말고|빼고|대신)/iu.test(question)) return "ccm"
  const wantsHymn = /찬송가|찬송곡/u.test(question)
  const wantsCcm = /\bccm\b|복음성가/iu.test(question)
  return wantsHymn && wantsCcm ? "both" : wantsHymn ? "hymn" : wantsCcm ? "ccm" : undefined
}

function songCount(question: string) {
  const words = ["한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"]
  const written = /(?:^|[\s,])(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*곡/u.exec(question)?.[1]
  const count = Number(/(\d+)\s*곡/u.exec(question)?.[1] ?? (written ? words.indexOf(written) + 1 : 3))
  return Math.min(5, Math.max(1, count))
}

const normalized = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")
const koreanDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" })

function rank(
  candidates: readonly Candidate[], question: string, topics: readonly MusicTheme[], recent: ReadonlySet<string>,
) {
  const needle = normalized(question)
  const day = koreanDate.format(new Date())
  return candidates.map(({ song, themes, section }) => {
    const title = normalized(song.title)
    const exactTitle = title.length >= 3 && needle.includes(title)
    const exactSection = section !== undefined && needle.includes(normalized(section))
    const matches = topics.reduce((score, topic, position) => {
      const match = themes.indexOf(topic)
      return match < 0 ? score : score + Math.max(2, 8 - position) * (match === 0 ? 4 : 2)
    }, 0)
    const order = [...day + song.url].reduce((hash, character) => Math.imul(hash, 31) + character.charCodeAt(0) | 0, 0)
    return {
      song, recent: recent.has(song.url), order,
      score: (exactTitle ? 1000 : 0) + (exactSection ? 200 : 0) + matches
        + (song.kind === "hymn" && hymnNotes.has(song.number) ? 1 : 0),
      matches: exactTitle || exactSection || matches > 0,
    }
  }).filter(({ matches }) => matches)
    .sort((a, b) => Number(a.recent) - Number(b.recent) || b.score - a.score || a.order - b.order)
    .map(({ song }) => song)
}

function varyArtists(songs: SongRecommendation[]) {
  const seen = new Set<string>()
  const repeated: SongRecommendation[] = []
  const firsts = songs.filter((song) => {
    if (song.kind !== "ccm") return true
    const artist = song.artist.split("·")[0]
    if (!seen.has(artist)) {
      seen.add(artist)
      return true
    }
    repeated.push(song)
    return false
  })
  return [...firsts, ...repeated]
}

const oEmbed = z.object({ title: z.string(), author_name: z.string().min(1) })
const recentlyChecked = new Map<string, { usable: boolean; expires: number }>()

async function verifyCcm(song: SongRecommendation, signal: AbortSignal) {
  const cached = recentlyChecked.get(song.url)
  if (cached && cached.expires > Date.now()) return cached.usable
  try {
    const endpoint = new URL("https://www.youtube.com/oembed")
    endpoint.search = new URLSearchParams({ format: "json", url: song.url }).toString()
    const response = await fetch(endpoint, {
      redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(1250)]),
    })
    if (!response.ok && ![401, 404, 410].includes(response.status)) {
      await response.body?.cancel()
      return true
    }
    if (!response.ok) await response.body?.cancel()
    const metadata = response.ok ? oEmbed.safeParse(await response.json()) : undefined
    const usable = Boolean(metadata?.success && normalized(metadata.data.title).includes(normalized(song.title)))
    recentlyChecked.set(song.url, { usable, expires: Date.now() + (usable ? 12 * 60 : 30) * 60_000 })
    return usable
  } catch {
    signal.throwIfAborted()
    // The catalogue contains publicly confirmed recordings for temporary network failures.
    return true
  }
}

export async function recommendSongs(
  question: string, previousQuestion: string, themes: readonly MusicTheme[], recentUrls: readonly string[], signal: AbortSignal,
) {
  const number = requestedHymnNumber(question)
  if (number !== undefined) return hymnCandidates.filter(({ song }) => song.kind === "hymn" && song.number === number).map(({ song }) => song)
  const kind = requestedKind(question) ?? requestedKind(previousQuestion)
  const count = songCount(question)
  const activeThemes = themes.length ? themes : defaultThemes
  const recent = new Set(recentUrls)
  const hymnSongs = kind === "ccm" ? [] : rank(hymnCandidates, question, activeThemes, recent)
  const rankedCcm = kind === "hymn" ? [] : rank(ccmCandidates, question, activeThemes, recent)
  const checkedCcm = [...varyArtists(rankedCcm.filter((song) => !recent.has(song.url))),
    ...varyArtists(rankedCcm.filter((song) => recent.has(song.url)))].slice(0, count + 5)
  const verdicts = await Promise.all(checkedCcm.map((song) => verifyCcm(song, signal)))
  const ccmSongs = checkedCcm.filter((_, index) => verdicts[index])
  const selected: SongRecommendation[] = []
  const seenTitles = new Set<string>()
  for (const previouslyShown of previousQuestion ? [false] : [false, true]) {
    const hymns = hymnSongs.filter((song) => recent.has(song.url) === previouslyShown)
    const contemporary = ccmSongs.filter((song) => recent.has(song.url) === previouslyShown)
    for (let index = 0; index < Math.max(hymns.length, contemporary.length); index++) {
      for (const song of [hymns[index], contemporary[index]]) {
        if (!song) continue
        const title = normalized(song.title)
        if (seenTitles.has(title)) continue
        seenTitles.add(title)
        selected.push(song)
        if (selected.length === count) return selected
      }
    }
  }
  return selected
}
