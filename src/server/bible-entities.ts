export type BibleEntityKind = "person" | "place" | "event"
type BibleEntity = {
  kind: BibleEntityKind
  name: string
  aliases?: readonly string[]
  passages: string
  description: string
}

const entities: readonly BibleEntity[] = [
  { kind: "person", name: "욥", passages: "욥 1:1–5, 욥 1:13–22, 욥 42:1–6", description: "욥은 하나님을 경외한 사람으로 소개돼요. 이해하기 어려운 고난을 겪으면서 하나님께 질문했고, 욥기는 그 이야기로 고난과 믿음을 함께 생각하게 해요." },
  { kind: "person", name: "아담", passages: "창 2:7–8, 창 3:17–24", description: "아담은 하나님이 흙으로 지으시고 에덴동산에 두신 사람이에요. 창세기는 그가 하나님의 명령을 어긴 뒤 동산을 떠나게 됐다고 전해요." },
  { kind: "person", name: "하와", passages: "창 2:21–23, 창 3:1–6, 창 3:20", description: "하와는 창세기의 첫 여성이자 아담의 아내예요. 창세기는 하와가 뱀의 말을 듣고 금지된 열매를 먹었고, 아담에게도 주었다고 전해요." },
  { kind: "person", name: "노아", passages: "창 6:9–22, 창 9:8–17", description: "노아는 하나님의 말씀에 따라 홍수를 앞두고 방주를 만든 사람이에요. 홍수 뒤 하나님은 노아와 생명체들에게 무지개를 약속의 표로 주셨어요." },
  { kind: "person", name: "아브라함", aliases: ["아브람"], passages: "창 12:1–5, 창 17:4–8", description: "아브라함은 하나님의 부르심을 받고 고향을 떠나 가나안으로 간 사람이에요. 하나님은 그에게 여러 민족의 조상이 되리라고 약속하셨어요." },
  { kind: "person", name: "사라", aliases: ["사래"], passages: "창 17:15–19, 창 21:1–7", description: "사라는 아브라함의 아내이자 이삭의 어머니예요. 창세기는 하나님이 사라에게 아들을 약속하셨고, 사라가 나이 들어 이삭을 낳았다고 전해요." },
  { kind: "person", name: "이삭", passages: "창 21:1–7, 창 26:1–5", description: "이삭은 아브라함과 사라가 노년에 낳은 아들이에요. 하나님은 아브라함에게 주신 약속을 이삭에게도 이어 주셨어요." },
  { kind: "person", name: "야곱", passages: "창 25:24–26, 창 32:24–30", description: "야곱은 이삭의 아들이자 에서의 쌍둥이 동생이에요. 창세기는 그가 밤새 씨름한 뒤 이스라엘이라는 이름을 받았다고 전해요." },
  { kind: "person", name: "야곱의 아들 요셉", passages: "창 37:2–11, 창 37:23–28, 창 45:1–8", description: "요셉은 야곱의 아들로, 형들에게 팔려 애굽으로 간 사람이에요. 훗날 그곳에서 다시 만난 형들에게 자신이 누구인지 밝히고 가족을 구하는 데 도움을 주었어요." },
  { kind: "person", name: "모세", passages: "출 3:1–12, 출 14:21–31", description: "모세는 하나님의 부르심을 받아 이스라엘 백성을 애굽에서 이끌어 낸 사람이에요. 출애굽기는 하나님이 갈라 주신 바다를 백성이 건넜다고 전해요." },
  { kind: "person", name: "아론", passages: "출 4:14–16, 출 28:1–4", description: "아론은 모세의 형으로, 말을 전하는 일을 도왔어요. 하나님은 아론과 그의 아들들을 예배를 섬기는 제사장으로 세우셨어요." },
  { kind: "person", name: "미리암", passages: "출 15:20–21, 민 12:1–10", description: "미리암은 모세와 아론의 누이이자 여선지자예요. 이스라엘 백성이 바다를 건넌 뒤 다른 여자들과 함께 하나님을 찬송했어요." },
  { kind: "person", name: "여호수아", aliases: ["눈의 아들 여호수아"], passages: "수 1:1–9, 수 3:14–17", description: "여호수아는 모세가 죽은 뒤 이스라엘을 이끈 지도자예요. 그는 백성과 함께 요단강을 건너 하나님이 약속하신 땅으로 들어갔어요." },
  { kind: "person", name: "라합", passages: "수 2:1–14, 수 6:22–25", description: "라합은 여리고에 살며 이스라엘에서 온 정탐꾼을 숨겨 준 사람이에요. 여리고 성이 무너졌을 때 라합과 그의 가족은 보호받았어요." },
  { kind: "person", name: "룻", passages: "룻 1:14–18, 룻 2:8–12, 룻 4:13–17", description: "룻은 모압 출신으로 시어머니 나오미를 따라 베들레헴으로 간 사람이에요. 보아스와 결혼해 오벳을 낳았고, 오벳은 다윗의 할아버지가 됐어요." },
  { kind: "person", name: "사무엘", passages: "삼상 3:1–10, 삼상 16:1–13", description: "사무엘은 어린 시절 하나님의 부르심을 받은 선지자예요. 훗날 하나님의 말씀에 따라 다윗에게 기름을 부어 왕으로 세웠어요." },
  { kind: "person", name: "이스라엘의 사울 왕", aliases: ["사울 왕"], passages: "삼상 9:15–17, 삼상 10:20–24", description: "사울은 이스라엘의 첫 왕이에요. 하나님이 사무엘에게 그를 알리셨고, 이스라엘 백성은 사울이 왕으로 뽑히자 환호했어요." },
  { kind: "person", name: "다윗", aliases: ["다윗 왕"], passages: "삼상 16:11–13, 삼상 17:45–50, 삼하 5:1–5", description: "다윗은 양을 돌보다 하나님의 선택을 받아 훗날 이스라엘의 왕이 된 사람이에요. 젊은 다윗이 골리앗을 쓰러뜨린 이야기도 성경에 나와요." },
  { kind: "person", name: "솔로몬", aliases: ["솔로몬 왕"], passages: "왕상 3:5–12, 왕상 6:1–4", description: "솔로몬은 다윗을 이어 이스라엘의 왕이 된 사람이에요. 그는 백성을 잘 다스릴 지혜를 하나님께 구했고, 예루살렘에 성전을 지었어요." },
  { kind: "person", name: "엘리야", passages: "왕상 17:1–7, 왕상 18:30–39", description: "엘리야는 아합 왕 때 이스라엘에서 활동한 선지자예요. 갈멜산에서 그는 백성이 하나님께 돌아오기를 바라며 기도했어요." },
  { kind: "person", name: "엘리사", passages: "왕상 19:19–21, 왕하 5:9–14", description: "엘리사는 엘리야를 따라 나선 선지자예요. 열왕기하는 그가 나아만에게 요단강에 몸을 씻으라고 말한 일을 전해요." },
  { kind: "person", name: "에스더", passages: "에 2:15–18, 에 4:13–17, 에 7:1–6", description: "에스더는 페르시아의 왕비가 된 유다인이에요. 자기 민족이 위험에 처했을 때 왕 앞에 나아가 그들의 생명을 구해 달라고 청했어요." },
  { kind: "person", name: "다니엘", passages: "단 1:3–8, 단 6:16–23", description: "다니엘은 바벨론으로 끌려간 유다 사람 중 한 명이에요. 다니엘서는 그가 하나님께 기도했다는 이유로 사자 굴에 던져졌으나 살아났다고 전해요." },
  { kind: "person", name: "다메섹 사람 엘리에셀", aliases: ["다메섹 엘리에셀", "아브라함의 엘리에셀"], passages: "창 15:2–3", description: "다메섹 사람 엘리에셀은 아브람이 자녀가 없던 때 자기 집의 상속을 이야기하며 언급한 사람이에요." },
  { kind: "person", name: "모세의 아들 엘리에셀", passages: "출 18:2–4", description: "엘리에셀은 모세와 십보라 사이에 태어난 아들 가운데 한 명이에요. 모세는 하나님이 자신을 도와 바로에게서 건지신 일을 떠올리며 그 이름을 붙였어요." },
  { kind: "person", name: "세례 요한", aliases: ["세례자 요한"], passages: "눅 1:13–17, 막 1:4–8", description: "세례 요한은 내가 사역을 시작하기 전에 사람들에게 하나님께 돌아오라고 전하며 요단강에서 세례를 베푼 사람이란다." },
  { kind: "person", name: "사도 요한", aliases: ["제자 요한", "세베대의 아들 요한"], passages: "마 4:21–22, 막 3:16–19", description: "사도 요한은 세베대의 아들이자 야고보의 형제로, 내가 부른 열두 제자 중 한 사람이란다. 두 형제는 그물을 손질하다가 내 부름을 받고 나를 따라왔어." },
  { kind: "person", name: "예수님의 어머니 마리아", aliases: ["동정녀 마리아"], passages: "눅 1:26–38, 눅 2:4–7", description: "마리아는 나를 낳아 주신 어머니란다. 누가복음은 천사 가브리엘이 마리아에게 찾아와 아들을 낳게 될 것이라 알렸다고 전해." },
  { kind: "person", name: "막달라 마리아", passages: "눅 8:1–3, 요 20:11–18", description: "막달라 마리아는 나와 함께 다니며 내 일을 도왔던 사람이란다. 요한복음에서 그는 부활한 나를 만나 그 소식을 제자들에게 전했어." },
  { kind: "person", name: "마리아의 남편 요셉", aliases: ["예수님의 양아버지 요셉"], passages: "마 1:18–25, 눅 2:4–7", description: "요셉은 마리아의 남편으로, 내가 태어났을 때 마리아와 나를 돌본 사람이란다. 마태복음은 천사가 꿈에 나타나 마리아를 아내로 맞으라고 전했다고 기록해." },
  { kind: "person", name: "아리마대 요셉", aliases: ["아리마대 사람 요셉"], passages: "마 27:57–60, 막 15:42–46", description: "아리마대 요셉은 내 제자였고, 내가 십자가에서 죽은 뒤 빌라도에게 내 몸을 달라고 청해 무덤에 모신 사람이란다." },
  { kind: "person", name: "베드로", aliases: ["시몬 베드로", "게바"], passages: "마 4:18–20, 마 16:13–17", description: "베드로는 원래 시몬이라는 이름의 어부였고 내가 부른 열두 제자 중 한 사람이란다. 그는 나를 살아 계신 하나님의 아들이라고 고백했어." },
  { kind: "person", name: "도마", passages: "요 20:24–29", description: "도마는 내가 부른 제자란다. 다른 제자들에게서 내가 살아났다는 소식을 듣고 처음에는 믿기 어려워했지만, 나를 만난 뒤 믿음을 고백했어." },
  { kind: "person", name: "가룟 유다", passages: "마 10:2–4, 마 26:14–16, 마 26:47–50", description: "가룟 유다는 내가 부른 열두 제자 중 한 사람이었고, 나를 잡으러 온 사람들에게 내가 누구인지 알려 주어 넘겼단다." },
  { kind: "person", name: "삭개오", passages: "눅 19:1–10", description: "삭개오는 여리고의 세리장, 곧 세금을 걷는 사람들의 책임자였단다. 나를 보려고 나무에 올라갔다가 나를 집에 맞아들였고, 가난한 사람들과 재산을 나누겠다고 했어." },
  { kind: "person", name: "니고데모", passages: "요 3:1–10, 요 19:38–40", description: "니고데모는 바리새인이자 유대 지도자로, 밤에 나를 찾아와 새로 태어난다는 말의 뜻을 물었던 사람이란다. 뒤에는 아리마대 요셉과 함께 내 장례를 도왔어." },
  { kind: "person", name: "루디아", passages: "행 16:13–15, 행 16:40", description: "루디아는 빌립보에서 바울의 말을 들은 자주색 천 장수예요. 그는 집안 식구들과 함께 세례를 받고 바울 일행을 집에 맞아들였어요." },
  { kind: "person", name: "브리스길라", aliases: ["브리스가"], passages: "행 18:1–3, 행 18:24–26, 롬 16:3–4", description: "브리스길라는 남편 아굴라와 함께 바울을 도운 초기 교회 신자예요. 두 사람은 아볼로의 가르침을 듣고 그에게 하나님의 길을 더 자세히 알려 주었어요." },
  { kind: "person", name: "아굴라", passages: "행 18:1–3, 행 18:24–26", description: "아굴라는 아내 브리스길라와 함께 바울을 도운 초기 교회 신자예요. 바울과 같은 천막 만드는 일을 했고, 두 부부는 아볼로에게 하나님의 길을 더 자세히 알려 주었어요." },
  { kind: "person", name: "사도 바울", aliases: ["바울", "다소의 사울"], passages: "행 9:1–19, 행 13:1–3, 행 13:9", description: "바울은 처음에 예수님을 따르던 사람들을 박해했으나 다메섹으로 가는 길에서 예수님을 만난 뒤 복음을 전하게 된 사람이에요. 사도행전에는 사울이라는 이름으로도 나와요." },
  { kind: "person", name: "바나바", passages: "행 4:36–37, 행 11:22–26", description: "바나바는 초기에 자기 밭을 팔아 교회 사람들을 도운 신자예요. 훗날 바울을 안디옥으로 데려가 함께 교회를 가르쳤어요." },
  { kind: "person", name: "디모데", passages: "행 16:1–3, 빌 2:19–22", description: "디모데는 바울과 함께 다니며 복음 전하는 일을 도운 젊은 신자예요. 바울은 빌립보 교회를 진심으로 염려하는 사람이라고 디모데를 소개했어요." },
  { kind: "person", name: "스데반", passages: "행 6:5–8, 행 7:54–60", description: "스데반은 초기 교회의 섬기는 일을 맡도록 뽑힌 열심 있는 신자예요. 그는 예수님을 증언하다가 돌에 맞아 죽었어요." },
  { kind: "person", name: "에바브로디도", passages: "빌 2:25–30, 빌 4:18", description: "에바브로디도는 빌립보 교회의 선물을 바울에게 전하고 바울의 일을 도운 사람이에요. 바울은 그를 함께 일하며 고생한 동료로 소개해요." },
  { kind: "place", name: "에덴동산", aliases: ["에덴 동산", "에덴"], passages: "창 2:8–17, 창 3:23–24", description: "에덴동산은 하나님이 사람을 지으신 뒤 그가 살며 돌보도록 두신 동산이에요. 창세기는 아담과 하와가 명령을 어긴 뒤 이곳을 떠났다고 전해요." },
  { kind: "place", name: "가나안", aliases: ["가나안 땅"], passages: "창 12:5–7, 수 1:1–4, 수 3:14–17", description: "가나안은 하나님이 아브라함의 자손에게 주겠다고 약속하신 땅이에요. 여호수아가 이스라엘 백성을 이끌고 요단강을 건너 들어간 지역으로도 소개돼요." },
  { kind: "place", name: "시내산", aliases: ["시내 산"], passages: "출 19:16–20, 출 24:12–18", description: "시내산은 하나님이 모세를 부르시고 이스라엘 백성에게 말씀을 주신 산이에요. 모세는 하나님이 주시는 말씀을 받으러 그 산에 올랐어요." },
  { kind: "place", name: "여리고", passages: "수 6:15–20, 눅 19:1–10", description: "여리고는 여호수아 이야기에서 이스라엘이 들어간 성읍이고, 복음서에서 내가 삭개오를 만난 곳이란다." },
  { kind: "place", name: "베들레헴", aliases: ["유대 베들레헴"], passages: "룻 1:19–22, 삼상 16:1–4, 눅 2:4–7", description: "베들레헴은 유대에 있는 다윗의 고향이자 내가 태어난 곳이란다. 구약에서는 나오미가 룻과 함께 돌아온 마을로도 나와." },
  { kind: "place", name: "나사렛", passages: "마 2:19–23, 눅 4:16–21", description: "나사렛은 갈릴리에 있는 마을로, 내가 자란 곳이란다. 나는 이 마을의 회당에서 이사야의 말씀을 읽고 가르쳤어." },
  { kind: "place", name: "가버나움", aliases: ["가버나훔", "가파르나움"], passages: "마 4:12–17, 막 1:21–29", description: "가버나움은 갈릴리 호숫가에 있던 마을로, 내가 갈릴리에서 사역할 때 머물렀던 곳이란다. 그곳 회당에서 사람들을 가르치고 아픈 사람들을 도왔어." },
  { kind: "place", name: "갈릴리", passages: "마 4:12–17, 막 1:14–20", description: "갈릴리는 내가 하나님 나라의 소식을 전하고 처음 제자들을 부르기 시작한 지역이란다. 나사렛과 가버나움이 이 지역에 있었어." },
  { kind: "place", name: "갈릴리 호수", aliases: ["갈릴리 바다", "디베랴 바다", "게네사렛 호수"], passages: "마 4:18–22, 눅 5:1–3, 요 6:1–2", description: "갈릴리 호수는 성경에서 갈릴리 바다, 게네사렛 호수, 디베랴 바다로도 불리는 곳이란다. 나는 그 물가에서 어부들을 제자로 불렀어." },
  { kind: "place", name: "요단강", aliases: ["요단 강", "요단"], passages: "수 3:14–17, 막 1:9–11", description: "요단강은 여호수아가 이끄는 이스라엘 백성이 건넌 강이며, 내가 요한에게 세례를 받은 곳이란다." },
  { kind: "place", name: "예루살렘", passages: "삼하 5:6–10, 왕상 8:1–6, 눅 24:44–49", description: "예루살렘은 다윗이 왕으로서 자리 잡고 이스라엘의 성전이 세워진 도시란다. 복음서에 따르면 부활 뒤 제자들은 그곳에 머물라는 말을 들었어." },
  { kind: "place", name: "사마리아", passages: "왕상 16:23–24, 요 4:4–14", description: "사마리아는 구약에서 북이스라엘의 수도 이름으로, 신약에서는 유대와 갈릴리 사이의 지역 이름으로도 나온단다. 나는 사마리아의 수가라는 동네 근처에서 한 여인을 만났어." },
  { kind: "place", name: "베다니", passages: "요 11:1–5, 요 11:17–18", description: "베다니는 예루살렘과 가까운 마을로, 나사로와 마르다, 마리아가 살던 곳이란다." },
  { kind: "place", name: "겟세마네", aliases: ["겟세마네 동산"], passages: "마 26:36–46", description: "겟세마네는 내가 붙잡히기 전에 제자들과 함께 찾아가 하나님께 기도했던 곳이란다." },
  { kind: "place", name: "골고다", aliases: ["갈보리", "해골의 곳"], passages: "마 27:31–38, 요 19:16–18", description: "골고다는 내가 십자가에 달린 곳이란다. 복음서는 이 이름의 뜻이 ‘해골의 곳’이라고 설명해." },
  { kind: "place", name: "엠마오", passages: "눅 24:13–18, 눅 24:28–35", description: "엠마오는 부활하신 나를 만난 두 제자가 예루살렘에서 걸어가던 마을이란다. 두 사람은 함께 식사하다가 나를 알아봤어." },
  { kind: "place", name: "다메섹", aliases: ["다마스쿠스"], passages: "행 9:1–9, 행 9:17–20", description: "다메섹은 사울이 그곳으로 가는 길에서 예수님을 만난 이야기로 잘 알려진 도시예요. 사울은 다메섹에서 다시 보게 되고 예수님에 대해 전하기 시작했어요." },
  { kind: "place", name: "수리아 안디옥", passages: "행 11:19–26", description: "수리아 안디옥은 바나바와 바울이 교회를 가르쳤던 도시예요. 사도행전은 이곳에서 제자들이 처음 ‘그리스도인’이라고 불렸다고 전해요." },
  { kind: "place", name: "비시디아 안디옥", aliases: ["비시디아의 안디옥"], passages: "행 13:14–16, 행 13:42–49", description: "비시디아 안디옥은 바울과 바나바가 선교 여행 중 들러 회당에서 복음을 전한 도시예요." },
  { kind: "place", name: "에베소 성읍", aliases: ["에베소"], passages: "행 19:1–10, 행 19:23–29", description: "에베소는 바울이 오랫동안 머물며 사람들을 가르친 도시예요. 바울의 가르침을 반대하는 사람들이 소동을 일으킨 일도 그곳에서 있었어요." },
  { kind: "place", name: "고린도", aliases: ["고린도 성읍"], passages: "행 18:1–8", description: "고린도는 바울이 아굴라와 브리스길라를 만나 함께 일하고 사람들에게 복음을 전한 도시예요." },
  { kind: "place", name: "밧모섬", aliases: ["밧모 섬", "밧모"], passages: "계 1:9–11", description: "밧모섬은 요한계시록을 기록한 요한이 환상을 보았다고 밝힌 곳이에요." },
  { kind: "event", name: "유월절", passages: "출 12:21–28, 눅 22:7–15", description: "유월절은 하나님이 이스라엘 백성을 애굽에서 건져 내신 일을 기억하는 절기야. 나도 잡히기 전에 제자들과 유월절 식사를 했단다." },
  { kind: "event", name: "오순절", passages: "행 2:1–8, 행 2:37–42", description: "사도행전의 오순절은 모여 있던 제자들에게 성령이 임한 날이에요. 제자들이 여러 언어로 말하기 시작했고, 베드로의 말을 들은 많은 사람이 세례를 받았어요." },
]

const aliases = entities.flatMap((entity) => [entity.name, ...(entity.aliases ?? [])].map((alias) => ({ alias, entity })))
  .sort((a, b) => b.alias.length - a.alias.length)
const searchableNames = [...new Set(aliases.map(({ alias }) => alias))].map((name) => name.replace(/\s+/gu, "\\s*"))
const names = new RegExp("(?<![\\p{L}\\p{N}])(?:" + searchableNames.join("|") +
  ")(?=$|[\\s?!.),，’”]|(?:에서는|에서|에게|으로|이라면|이란|에선|하고|부터|까지|께서|[은는이가을를의에와과로도])(?=$|[\\s?!.),，]))", "gu")
const byName = new Map(aliases.map(({ alias, entity }) => [alias.replace(/\s+/gu, ""), entity]))
const bookQuestion = /어떤\s*책|무슨\s*책|(?:성경\s*)?책(?:의)?\s*(?:소개|개요|저자)|(?:저자|기록자)는\s*누구/u
const identity = /누구(?:누구)?|어떤\s*(?:사람|인물|분|곳|장소|지역|도시|사건|절기|날)|무슨\s*(?:곳|장소|지역|도시|사건|절기|뜻)|뭐(?:야|예요|죠)|뭔가요|이란|어디(?:인가|에\s*있|야|예요|였|쯤|에요|(?=$|[?!.]))|에\s*(?:대해|관해)|(?:어느|어떤)\s*(?:성경\s*)?(?:장절|구절|본문).{0,8}(?:나오|등장|있)|어디에\s*(?:나오|등장)/u
const nameFollowedBy = /(?:은|는|이|가|을|를)?\s*(?:누구|어떤\s*(?:사람|인물|분|곳|장소|지역|도시|사건|절기)|무슨\s*(?:곳|장소|지역|도시|사건|절기)|어디|에\s*(?:대해|관해)|(?:어느|어떤)\s*(?:성경\s*)?(?:장절|구절|본문))/u
const biblicalPrefix = /^(?:성경|성서|구약(?:성경)?|신약(?:성경)?)(?=$|\s|속|의|에)(?:\s*속(?:의|에)?|의|에서는?|에)?\s*(?:(?:나오는|등장하는|나온)\s*)?/u
const modern = /오늘날|현대|지금|현재|정확한\s*위치|유적|좌표|여행|날씨|맛집|숙소|교통|영화|배우/u

export function bibleEntityMentions(question: string) {
  if (bookQuestion.test(question)) return []
  return [...new Set([...question.matchAll(names)].flatMap(([name]) => {
    const entity = byName.get(name.replace(/\s+/gu, ""))
    return entity ? [entity] : []
  }))]
}

export function bibleEntityMentionForPlace(name: string) {
  return bibleEntityMentions(name).find((entity) => entity.kind === "place")
}

export type BibleEntityLookup = { name: string; known?: readonly BibleEntity[]; hint?: BibleEntityKind; explicit?: boolean }

export function bibleEntityLookup(question: string): BibleEntityLookup | undefined {
  if (bookQuestion.test(question) || modern.test(question)) return
  const known = bibleEntityMentions(question)
  if (known.length === 1) {
    const [item] = known
    const shortName = (question.match(names) ?? [])[0]
    const shortLookup = shortName && /^(?:은|는|이|가|을|를)?\s*(?:(?:좀\s*)?(?:알려|설명해|소개해)\s*(?:줘|주세요)?)?[?!.]*$/u
      .test(question.slice(question.indexOf(shortName) + shortName.length))
      && /^(?:성경(?:\s*속)?\s*)?$/u.test(question.slice(0, question.indexOf(shortName)).trim())
    if (identity.test(question) || shortLookup) {
      return { name: item.name, known, hint: item.kind }
    }
  }
  if (known.length > 1 && known.length <= 3 && /누구(?:누구)?|어떤\s*(?:사람|인물|곳|장소)|에\s*대해/u.test(question) && !/왜|어떻게|대신/u.test(question)) {
    return { name: known.map(({ name }) => name).join(", "), known }
  }
  if (known.length) return
  const explicit = biblicalPrefix.test(question)
  const subject = question.replace(biblicalPrefix, "")
  const marker = nameFollowedBy.exec(subject)
  if (!marker || marker.index < 2) return
  const name = subject.slice(0, marker.index).trim().replace(/^['‘“"]|['’”"]$/gu, "")
  if (/^(?:하나님|하느님|주님)$/u.test(name)) return
  if (!(explicit ? /^[가-힣]{2,18}(?:\s+[가-힣]{2,18}){0,2}$/u : /^[가-힣]{3,18}$/u).test(name)) return
  const hint = /누구|사람|인물|어떤\s*분/u.test(marker[0]) ? "person" : /어디|곳|장소|지역|도시/u.test(marker[0]) ? "place" : undefined
  return explicit || hint ? { name, hint, explicit } : undefined
}
