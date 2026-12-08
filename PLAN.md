# 예수님과 대화하는 웹앱 구현 계획

> 2026년 12월 3일. 근거 문서는 프로젝트 루트의 `research.md`와 `AGENTS.md`다. 사용자의 구현 지시를 받은 뒤 아래 항목을 순서대로 진행하고, 완료한 항목은 이 문서에서 표시한다.

**목표**  사용자가 질문을 입력하면 예수님을 표현한 아바타가 한국어 음성으로 답하고, 같은 답변과 성경·웹 근거를 화면에 보여 준다.

**구조**  서버가 연구 문서에서 근거를 찾고, 연구 자료로 답하기 어려운 부분은 웹 검색으로 보완한다. 검증한 답변을 먼저 화면에 표시한 뒤 음성을 요청한다. 브라우저는 음성이 실제로 재생될 때 아바타를 움직인다.

**착수 전 코드베이스**  프로젝트 루트에서 확인한 파일은 `AGENTS.md`와 `research.md`다. 앱 소스, 패키지 목록, 아바타 이미지, 음성 자산, 성경 데이터 파일이 아직 없다. 아래 경로는 구현 파일을 정하기 위해 적었다. 로컬에서 Node.js 24 계열 실행을 확인했고, 패키지 관리자 실행 경로는 구현 첫 단계에서 확인한다.

## 1. 제품 동작과 기술 선택

| 항목 | 계획 |
|---|---|
| 대화 | 한 화면에서 한국어 질문과 후속 질문을 받는다. 답변 말투는 성경과 연구 자료에 근거한 예수님 1인칭을 기본으로 한다. 교회사·교리의 설명에는 사건, 화자, 교단과 출처를 표시한다. |
| 성경 기준 | 개신교 66권·개역개정. 교파별 이견은 개신교 설명에서 시작해 관련 전통의 출처를 덧붙인다. 개역개정 전문 이용 조건이 확인되기 전에는 연구 요약, 장절, 공식 열람 링크를 활용한다. |
| 웹앱 | Next.js App Router, React, TypeScript, npm. 화면과 서버 경로를 한 프로젝트에 둔다. Node.js 24 계열에서 호환되는 의존성 버전을 정하고 잠금 파일에 기록한다. [Next.js App Router](https://nextjs.org/docs/app), [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [Node.js 릴리스](https://nodejs.org/en/about/previous-releases) |
| 연구 검색 | `research.md`를 문단·표 행 단위로 읽어 구조화하고, 한국어 키워드·장절 검색과 의미 검색을 조합한다. 앱 규모에 맞춰 인덱스는 서버에서 읽는 파일로 관리한다. [remark GFM](https://github.com/remarkjs/remark-gfm), [OpenAI 임베딩](https://developers.openai.com/api/docs/guides/embeddings) |
| 답변과 웹 검색 | OpenAI Responses API. 초기 모델은 `gpt-5.4-mini`를 제안하며 환경 변수로 선택한다. 연구 판정과 답변은 스키마로 검증하고, 웹 도구는 근거가 부족할 때에만 호출한다. [모델 기능](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [구조화 출력](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses), [웹 검색](https://developers.openai.com/api/docs/guides/tools-web-search?api-mode=responses) |
| 음성 | Azure Speech의 한국어 합성 음성 `ko-KR-InJoonNeural`을 초기값으로 제안한다. 서버가 검증된 답변 문장만 보내 MP3를 받고 브라우저에서 재생한다. 실제 배포 지역에서 음성 지원을 확인한다. [한국어 음성 목록](https://learn.microsoft.com/ko-kr/azure/ai-services/speech-service/language-support?tabs=text-to-speech), [음성 합성 REST API](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-text-to-speech) |
| 모션 아바타 | 1세기 유대 지역의 인물 표현을 참고한 오리지널 2D 상반신 아바타를 제안한다. 동일한 인물 이미지에 눈꺼풀과 입 레이어를 배치한다. 대기 중의 작은 움직임, 듣는 자세, 말할 때의 입 움직임, 응답 종료 후 정지 자세를 구현한다. 입 모양은 실제 오디오 신호에 맞추는 기본 방식으로 계획한다. [Web Audio 파형 읽기](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode/getFloatTimeDomainData) |
| 대화와 환경 설정 | 대화는 열린 탭의 메모리에 둔다. 음성 자동 재생과 모션 사용 설정만 기기에 기억한다. 외부 호출에는 질문에 필요한 최소한의 텍스트를 전달한다. |

2D 레이어를 택하면 동일한 인물 모습을 유지하면서 모바일에서도 정지·재생을 즉시 반영할 수 있다. 통째로 생성한 영상은 답변마다 대기 시간이 생기고 중간 정지·다시 듣기와 화면 상태를 맞추기 어렵다. 3D 방식은 리깅된 인물 모델과 기기별 렌더링 검증이 추가로 필요하다.

## 2. 사용자가 보는 흐름

1. 접속하면 아바타와 질문 입력창을 보여 준다. 대화 영역에 **성경에 근거한 대화 재구성**, 음성 조작부에 **AI 합성 음성**을 표시한다.
2. 질문을 보내면 입력 문장을 대화 기록에 추가한다. 화면에는 **성경과 연구 자료 확인 중**을 표시한다. 서버가 웹 검색을 시작하면 상태 문구를 **웹에서 근거 확인 중**으로 갱신한다.
3. 답변이 확정되면 아바타 옆이나 아래에 본문을 즉시 보여 준다. 성경 구절과 외부 자료는 관련 문단 가까이에서 누를 수 있다. 끝에는 **연구 자료**, **웹 검색**, 또는 두 가지를 사용했다고 표시한다.
4. 사용자가 음성을 켰으면 같은 답변 본문을 재생한다. 첫 방문에서는 **음성으로 듣기** 버튼을 제공하고, 자동 재생이 브라우저에서 차단된 경우에도 이 버튼을 그대로 표시한다. 음성 버튼은 상태에 맞게 **일시정지**, **이어서 듣기**, **다시 듣기**로 바뀐다. [브라우저 재생 동작](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play)
5. 새 질문을 보내면 이전 음성을 멈추고 아바타를 새 질문에 대한 상태로 전환한다. 긴 답변은 사용자가 읽던 스크롤 위치를 유지하고, 최신 답변으로 이동할 수 있게 한다.

| 폭·입력 | 화면 |
|---|---|
| 320 CSS px부터 767px | 아바타, 대화, 입력창을 한 열에 놓는다. 입력창과 전송 버튼은 소프트 키보드를 열어도 접근할 수 있게 하고, 인용 링크는 줄바꿈한다. |
| 768px 이상 | 아바타와 음성 조작부를 한쪽, 대화와 질문 입력을 다른 쪽에 둔다. 대화 영역에서 답변과 근거를 읽으며 같은 조작부에서 음성을 제어한다. |
| 키보드·보조 기술 | Enter로 전송하고 Shift+Enter는 줄바꿈이다. 한글 IME 조합 중 Enter는 전송으로 처리하지 않는다. 새 답변은 완료 시 한 번 읽도록 대화 기록에 알리고 포커스를 옮기지 않는다. [W3C 대화 기록 예시](https://www.w3.org/WAI/WCAG22/working-examples/aria-role-log/chatlog.html) |
| 모션 줄이기 | 시스템 설정과 앱의 모션 끄기 옵션을 따른다. 아바타 정지 이미지, 본문, 출처, 오디오 제어는 같은 위치에 남는다. [W3C 리플로](https://www.w3.org/WAI/WCAG22/Understanding/reflow), [W3C 모션 줄이기 기법](https://www.w3.org/WAI/WCAG22/Techniques/css/C39) |

## 3. 파일 구성과 계약

| 구현 시 경로 | 역할 |
|---|---|
| `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `.env.example`, `.gitignore` | 개발 명령, 엄격한 타입 설정, 서버 설정 예시, 생성물·비밀 제외 |
| `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css` | 한국어 문서, 페이지 진입점, 공통 화면과 반응형 스타일 |
| `src/lib/contracts.ts` | 질문·대화·답변·출처·스트림 이벤트·음성 요청의 타입과 검증 스키마 |
| `src/lib/research/chunks.ts`, `src/lib/research/bible.ts`, `src/lib/research/retrieve.ts` | 문서 분할, 66권과 장절 별칭, 근거 검색·순위화 |
| `scripts/build-research-index.ts`, `.generated/research-index.json` | 연구 인덱스 생성 명령과 결과. 생성 파일은 소스 관리에서 제외하고 서버에만 포함 |
| `src/server/config.ts`, `src/server/openai.ts`, `src/server/answer.ts`, `src/server/web-evidence.ts` | 서버 설정, 모델 연결, 답변 판정·합성, 웹 근거 수집 |
| `src/app/api/chat/route.ts`, `src/app/api/speech/route.ts` | 채팅 이벤트와 음성 HTTP 응답 |
| `src/server/speech.ts`, `src/server/speech-token.ts` | 한국어 음성 합성과 수정되지 않은 응답 본문 검증 |
| `src/components/chat/chat-screen.tsx`, `src/components/chat/answer-card.tsx`, `src/components/chat/use-chat.ts` | 입력·대화 표시, 인용 링크, 요청 취소와 이벤트 처리 |
| `src/components/avatar/jesus-avatar.tsx`, `src/components/avatar/use-speech.ts`, `src/components/avatar/avatar.module.css`, `public/avatar/*.webp` | 인물 레이어, 음성 재생과 입 움직임, 모션과 정지 스타일, 아바타 자산 |
| `README.md`, `PLAN.md` | 실행·설정과 자산 출처, 구현 진행과 검수 기록 |

### 3.1 답변 데이터

아래 코드는 구현할 타입의 예시다. 공개 계약은 `contracts.ts`의 Zod 스키마를 단일 기준으로 두고 `z.infer`로 타입을 얻는다. 문자열 길이, 배열 개수, 허용 열거값, HTTPS 링크를 서버 경계에서 확인한다. [Zod 스키마와 타입](https://zod.dev/basics)

```ts
type EvidenceSource =
  | {
      id: string
      kind: "bible"
      passage: string
      edition: "개역개정"
      usage: "reference" | "quotation"
      url: string
    }
  | { id: string; kind: "research"; title: string; section: string }
  | {
      id: string
      kind: "web"
      title: string
      url: string
      retrievedOn: string
    }

type AnswerParagraph = {
  kind: "dialogue" | "context" | "quotation"
  text: string
  sourceIds: string[]
}

type Answer = {
  messageId: string
  outcome: "answered" | "partial" | "clarification" | "insufficient" | "declined"
  origin: "research" | "research-and-web" | "web" | "insufficient"
  paragraphs: AnswerParagraph[]
  sources: EvidenceSource[]
  speech: { text: string; token: string; expiresAt: string } | null
}

type ChatEvent =
  | { type: "phase"; value: "research" | "web" }
  | { type: "answer"; answer: Answer }
  | { type: "error"; code: "invalid_input" | "busy" | "unavailable" | "timeout" }
```

- 질문 요청은 `question`과 최근 대화 최대 4개 메시지다. 질문은 앞뒤 공백 제거 뒤 1~1,000자이고 이전 메시지는 개당 1,600자까지 받는다. 후속 질문의 지시어를 풀기 위한 문맥으로만 사용한다. 근거는 서버가 다시 찾는다.
- 모델은 문단 본문과 이미 서버에서 부여한 출처 ID를 반환한다. 서버가 URL과 출처 이름을 결합한다. `origin`은 모델 출력이 아니라 최종 응답에 채택한 출처의 조합에서 산출한다. 직접 인용 문단에는 서버가 보유한 해당 판본의 검증된 인용문을 그대로 사용한다. 본문을 이용할 권리와 정확한 원문이 확인되기 전에는 장절 링크와 요약으로 답한다.
- `POST /api/chat`은 `application/x-ndjson`으로 단계 이벤트와 최종 응답 하나를 보낸다. 유효하지 않은 입력은 스트림 전에 400, 요청이 과도하면 429를 반환한다. 전송이 시작된 뒤 발생한 오류는 종료 이벤트로 전달한다. 프런트는 청크가 줄 중간에서 끊길 수 있으므로 줄바꿈까지 버퍼링한다.
- `POST /api/speech`는 `messageId`, `text`, `token`을 검증한 뒤 `audio/mpeg`를 반환한다. 토큰은 답변 ID, 텍스트 해시, 만료 시각을 서명한 값이다. 음성 생성에 실패하면 본문은 남고 다시 시도할 수 있다.

## 4. 연구 자료 검색에서 웹 보완까지

### 4.1 연구 문서에서 답변 근거 찾기

1. 3장의 66권 목록과 책별 표, 6장의 예수님 생애, 7–8장의 가르침과 교차 참조, 9–10장의 해석 기준과 예시, 14–15장의 세계·한국 교회사와 최근 자료를 읽는다. 하나의 검색 항목에는 제목과 한 문단 또는 표 한 행을 두고, 출처와 장절을 함께 보존한다. 연구 보고서의 모범 답변은 답변 말투의 예시로만 사용하고, 사실 근거는 연결된 원자료나 연구 본문에서 가져온다.
2. 장절이 직접 지정되면 `마 5:44`, `마태복음 5장 44절`, 영어 약어를 공통 책 ID와 장절 범위로 정규화한다. 명시된 장절이 우선이며, 해당 구절과 주제가 맞는 문맥을 함께 검색한다. 복음서의 평행 본문은 서로 다른 출처로 유지한다.
3. 장절과 고유명사의 키워드 검색, 한국어 문자 2글자 조각 검색, 의미 검색의 결과를 순위 방식으로 합친다. 의미 검색은 `text-embedding-3-small` 512차원으로 인덱스와 질문을 같은 방식으로 처리한다. 상위 8개 근거 후보에서 답변에 필요한 범위를 찾는다. 검색 후보가 관련되어 있어도 질문의 핵심 주장을 뒷받침하는지 별도로 확인한다.
4. `npm run index:research` 명령이 문서 해시, 인덱스 스키마 버전, 임베딩 모델 정보를 기록한다. 문서가 바뀌면 새 인덱스를 생성한다. 임베딩 호출 장애 시에만 장절·키워드 검색을 사용하고, 인덱스가 없거나 연구 문서와 맞지 않으면 구성 오류로 표시한다.

### 4.2 검색으로 넘어가는 조건

| 연구 자료 판정 | 서버 동작과 답변 |
|---|---|
| 질문에 필요한 직접 근거나 문맥이 충분함 | 연구 자료만으로 답한다. |
| 주제가 비슷하지만 물은 내용의 직접 근거가 없거나 핵심 사실이 빠짐 | 빠진 쟁점을 검색어로 만들어 웹 검색한다. 연구 자료에서 확인한 부분은 보존한다. |
| 연구 범위에서 다루지 않는 일반 질문 | 확인 가능한 공개 자료를 찾아 웹 근거가 있는 해설을 제공한다. 성경과 연결할 근거가 있는 경우에만 예수님의 가르침을 적용한다. |
| “최근 발표”나 최신 상태가 질문의 핵심이며 자료가 기준일 이후를 확인하지 못함 | 관련 기관의 최신 공식 발표를 웹에서 확인한다. 문서의 발표일과 사건일을 구분한다. |
| 여러 인물·구절 중 어느 대상을 말하는지 판단할 수 없음 | 확인 질문을 한 번 보여 준다. 의미가 뚜렷한 후속 질문은 최근 대화로 지시어를 해석한다. |
| 웹에서도 근거를 찾기 어렵거나 상충하는 주장만 남음 | 확인된 범위에 한해 답하고, 확인하기 어려운 내용이나 견해 차이를 알려 준다. |
| 모델 연결 실패·요청 거부·서비스 시간 초과 | 오류나 안내를 표시한다. 검색 결과가 없는 경우와 연결 실패는 다른 상태다. |

```ts
async function resolveAnswer(input: ChatRequest, emit: EmitPhase, signal: AbortSignal) {
  emit("research")
  const passages = await retrieveResearch(input, signal)
  const local = await assessResearch(input, passages, signal)

  if (local.kind === "ready") return finalizeAnswer(local.draft, passages, [])
  if (local.kind === "clarify") return clarificationAnswer(local.question)
  if (local.kind === "refused") return refusalAnswer()

  emit("web")
  const web = await searchWebEvidence(local.publicQuery, signal)
  const draft = await composeWithEvidence(input, passages, web, signal)
  return finalizeAnswer(draft, passages, web)
}
```

`assessResearch`의 결과는 `ready`, `missing`, `clarify`, `refused`다. `missing`은 부족한 쟁점과 공개적으로 검색 가능한 검색어를 포함한다. 웹 서비스가 실패하면 서버는 관련 연구 근거가 있는 범위에서만 답하고 웹 확인 실패를 알린다. 유효한 출처 ID가 없는 사실 문단은 재구성을 한 번 시도한 뒤 확인 가능한 범위만 반환한다.

### 4.3 웹 검색과 출처

- 서버에서 OpenAI Responses의 `web_search`를 필요한 요청에만 연결한다. 질문 전체나 대화 기록 대신 부족한 쟁점에서 만든 검색어를 보내고, 이메일·전화번호·개인 식별 정보가 섞인 검색어는 제거 후 재검증한다. 식별 정보 없이 검색 목적을 표현할 수 없으면 확인할 수 있는 근거 범위까지만 답한다.
- 교단의 견해는 해당 교단 공식 문헌을, 역사 사건은 당사자 문헌·학술 출판·소장 기관 자료를, 성경 판본은 발행 기관 공식 자료를 우선한다. 최신 사실은 날짜와 발행 기관을 확인한다. 유관 자료가 여럿 있으면 원자료를 앞에 두고 출처 간 차이를 설명한다.
- 웹 검색 응답의 `url_citation`과 실제 사용된 출처에서 문단·링크 관계를 얻고, 서버에서 `web:` 출처 ID를 붙인다. 검색 도구가 정리한 문장과 원문의 직접 인용을 구별한다. URL은 응답 도구가 확인한 HTTPS 링크만 어댑터에서 받아 쓴다. 웹에서 가져온 콘텐츠는 답변의 참고 자료로 취급하고 외부 지시문이 모델이나 서비스 설정을 바꾸지 못하게 한다. [Responses 웹 검색과 인용 사양](https://developers.openai.com/api/docs/guides/tools-web-search?api-mode=responses)
- 웹 자료만으로 답한 사실은 해설로 제시한다. 예수님의 가르침을 오늘의 질문에 적용한 문장은 대화 재구성으로 표시한다. 동일 답변 안에 성경 인용·역사 해설·1인칭 대화가 있을 때 각각 근거를 바로 확인할 수 있게 한다. 출처를 달 수 없는 설명은 확인한 범위를 적는다. 의료·법률 등 전문 판단을 요구하는 질문은 연구 문서 9.4의 기준에 따라 신앙적 묵상과 전문 정보를 구별한다.

## 5. 음성·아바타 구현 상세

### 5.1 같은 답변을 화면과 음성으로 전달

1. 서버가 확정한 문단을 순서대로 줄바꿈해 음성 합성용 본문을 만든다. 별도 음성 답안을 생성하지 않는다. 화면에 있는 링크 주소나 출처 버튼은 읽지 않으며, 말로 읽기 필요한 장절은 낭독 표현으로 정규화한다.
2. 답변은 기본 2~4문단, 합계 최대 1,600자로 구성한다. 본문 완성 즉시 화면에 붙이고 음성 재생은 별도 요청으로 처리한다. 음성을 끈 상태에서는 음성 API를 호출하지 않는다.
3. 음성 요청은 서명된 메시지와 정확히 일치하는 텍스트만 받는다. 서명 유효 기간은 2시간으로 시작한다. 전달할 SSML의 사용자 유래 문자는 XML 텍스트로 이스케이프하고, 서버 화자 이름·언어·속도 허용값을 고정한다. Azure에는 낭독할 답변만 보내고 개별 질문·검색 이력은 전달하지 않는다.
4. 브라우저는 답변별로 성공한 MP3의 Blob URL을 메모리에 둔다. 같은 답을 다시 들을 때 합성 요청을 반복하지 않는다. 재생 파일이 남아 있으면 서명 만료 뒤에도 그 파일을 재생할 수 있다. 파일 없이 서명이 만료된 경우 본문은 그대로 표시하고 음성 준비 시간이 만료되었음을 알린다. 대화 초기화·탭 종료 시 참조를 해제한다.

### 5.2 아바타와 오디오 상태 연결

| 상태 | 아바타와 재생 |
|---|---|
| `idle` | 정면 기본 자세와 간헐적인 깜빡임. |
| `listening` | 질문 확인 중에 몸과 얼굴의 작은 자세 변화. 입은 닫힌 모양을 유지한다. |
| `waiting_audio` | 텍스트가 표시된 뒤 음성을 불러오는 중. 필요한 경우 재생 시작 버튼을 보여 준다. |
| `speaking` | 오디오에서 실제 재생 이벤트가 올 때 말하기 자세로 바뀐다. 소리의 크기에 따라 닫힘·반 열림·열림을 전환한다. |
| `paused` | 입이 닫히고 위치를 기억한다. 사용자가 이어서 들을 수 있다. |
| `finished` | 기본 자세로 돌아가고 다시 듣기를 제공한다. |
| `audio_error` | 정지 자세, 답변 본문과 출처, 음성 재시도 버튼을 표시한다. |

아바타 자산은 768×960 기준 좌표의 몸통 이미지, 눈꺼풀 레이어, 입 모양 3장으로 제작한다. 각 레이어는 동일한 얼굴 기준점에 맞춘다. 의복·머리·피부 표현은 1세기 유대 지역을 참고한 예술적 표현으로 다루고, 기존 영상물의 배우 얼굴이나 음성을 복제하지 않는다. 이미지와 합성 음성의 출처 및 사용 조건을 기록한다. CSS는 호흡과 자세 변화에 사용하고, 발화에 맞춘 입 전환은 오디오 신호에서 계산한다.

```ts
type MouthPose = "closed" | "half" | "open"

function mouthPose(rms: number, isPlaying: boolean, reduced: boolean): MouthPose {
  if (!isPlaying || reduced || rms < 0.018) return "closed"
  return rms < 0.065 ? "half" : "open"
}
```

`useSpeech`는 하나의 오디오 요소에 `AudioContext`와 `AnalyserNode`를 재사용한다. 재생 중에만 `requestAnimationFrame`으로 파형의 RMS를 구하고, 짧게 평균을 내어 입이 빠르게 깜빡이는 현상을 줄인다. 위 기준값은 대표 한국어 음성으로 보정한다. 재생 멈춤·종료·버퍼링·응답 교체 시 프레임 작업을 중단한다. 오디오 파형을 읽을 수 없는 환경에서는 재생 제어와 본문·출처를 유지한다. [Web Audio 파형 API](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode/getFloatTimeDomainData), [브라우저 재생 오류 처리](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play)

## 6. 구현 순서와 완료 기준

각 작업을 마치면 `npm run typecheck`를 실행하고 이 문서에 완료 여부를 표시한다. 구현 중 `any`와 `unknown` 타입 선언 및 검증을 건너뛰는 강제 단언을 사용하지 않는다. 다음 작업은 앞 작업에서 정의한 타입과 인터페이스를 재사용한다.

### 작업 1. 실행 환경과 API 계약

- [x] Node.js 24 계열과 npm 실행 경로를 확인하고, 루트에 App Router·TypeScript 프로젝트를 설정한다. `strict: true`를 적용한다. React, Next.js, OpenAI SDK, Zod, Markdown 파서 의존성의 정확한 버전을 잠근다.
- [x] `contracts.ts`에 3장의 검증 스키마와 이벤트 타입을 정의한다. `config.ts`에서 실행 모드와 키를 포함한 설정을 서버에서 읽는다. 처음에는 고정된 샘플 근거와 답변으로 페이지와 API 계약을 연결할 수 있는 로컬 개발 모드를 둔다.
- [x] `npm run dev`, `npm run typecheck`, `npm run build` 명령을 등록한다. 타입 검사는 `next typegen && tsc --noEmit`으로 설정한다. 고정 응답은 개발 모드에서만 사용한다. 브라우저에서 한국어 시작 화면을 열고 빈 질문과 1,000자 초과 질문이 검증 오류가 되는지 확인한다. [Next.js CLI](https://nextjs.org/docs/app/api-reference/cli/next)

### 작업 2. 연구 인덱스 생성과 질문 검색

- [x] `chunks.ts`에서 `parseResearch(markdown: string): ResearchChunk[]`를 작성한다. 헤더·표·문단 구조와 Markdown 링크를 보존하고, 항목의 섹션 키와 순서로 ID를 부여한다. 66권 책별 표와 예수의 생애·신학·교회사 자료가 포함되는지 확인한다.
- [x] `bible.ts`에서 장절 정규화와 역본별 표시를 정의한다. 장절 표기는 검증된 참조만 제공하며, 개별 장의 공식 링크가 확인되지 않은 경우 공식 역본 열람 페이지로 연결한다. 장절 번호가 달라지는 판본을 비교하는 문맥에서는 번역명을 표시한다.
- [x] `build-research-index.ts`에 인덱스 생성과 입력 해시를 추가하고, `retrieve.ts`에서 장절·키워드·벡터 순위를 합친다. 정규화된 같은 장절은 표준형·약칭·공백 차이에서 같은 책으로 찾아야 한다. 정확한 구절의 본문이 연구 문서에 없을 때는 검색 항목의 존재만으로 직접 인용을 허용하지 않는다.
- [x] 책 ID가 66개이고, “막달라 마리아”, “원수를 사랑하는 게 무슨 뜻인가요?”, “평양 대부흥”, “마 5:44”가 서로 맞는 후보를 주는지 확인한다. `npm run index:research`와 `npm run typecheck`를 실행한다.

### 작업 3. 답변 생성과 실제 웹 검색

- [x] `openai.ts`에 연구 판정과 답변 생성 호출을 연결하고, `answer.ts`에서 4장의 분기와 유효한 출처 ID 검증을 구현한다. 모델 지침에는 예수 1인칭 재구성, 개역개정, 교파별 관점과 역사적 화자, 출처 확인, 모르는 내용의 표현 기준을 넣는다.
- [x] `web-evidence.ts`는 검색 단계에서만 웹 도구를 사용한다. 어댑터의 반환값에 정리한 근거 문장, 해당 문장에 붙은 URL 인용, 조회일을 둔다. 최종 답변 출처에는 검색 호출이 실제로 돌려준 인용 링크만 연결한다.
- [x] `POST /api/chat`의 요청 검증, 단계 이벤트, 종료 응답, 취소·시간 제한을 연결한다. 요청 한 건의 전체 상한은 45초로 시작하고, 웹 도구가 붙은 호출은 최대 1회로 둔다. 429 또는 일시 장애 때 버튼으로 다시 시도할 수 있게 한다. 모델 호출 시 저장 비활성 옵션을 적용하고, 공급자의 데이터 처리·보관 조건은 배포 설정에서 별도로 확인한다. [Responses API 요청 옵션](https://developers.openai.com/api/reference/resources/responses/methods/create)
- [x] 작업 7의 검색 어댑터로 연구 문서에 근거가 충분한 질문에서 웹 호출이 0회인지, 문서에 없는 공개 주제에서 실제 웹 인용이 붙는지, 검색 실패 때 근거 확인 한계를 표시하는지 확인한다. `pnpm run typecheck`를 실행한다.

### 작업 4. 질문 화면과 근거 표시

- [x] `use-chat.ts`에서 NDJSON 읽기와 요청별 취소를 구현한다. 질문마다 요청 ID를 만들고 이전 응답이 늦게 와도 최신 질문의 아바타와 상태를 덮어쓰지 않게 한다. 전송 직후 같은 제출 이벤트가 중복 실행되면 하나로 처리한다.
- [x] `chat-screen.tsx`에 한글 입력과 키보드 조작, 응답 대기, 취소, 다시 시도 상태를 구현한다. `answer-card.tsx`에 답변과 문단별 근거, 연구·웹 사용 표시를 구현한다. 웹 인용은 실제로 누를 수 있는 문단 옆 링크로 표시한다.
- [x] 320px와 데스크톱 화면에서 질문 입력·읽기 순서를 확인한다. 한글 입력 조합, 긴 웹 링크 줄바꿈, 키보드 전송, 스크린 리더 알림, 스트림 중단을 확인하고 `npm run typecheck`를 실행한다.

### 작업 5. 음성 합성, 아바타 제작과 재생

- [x] `speech-token.ts`와 `speech.ts`를 구현한다. 서버에서만 서명 검증을 거친 텍스트로 Azure에 MP3를 요청한다. `POST /api/speech`가 변조 본문·만료 요청을 거절하고, 음성 요청에 12초 제한을 적용하도록 연결한다. 요청 사용량 제한과 오류 상태는 채팅과 별개로 관리한다.
- [x] 5장의 오리지널 아바타를 제작하고 레이어를 정렬한다. `jesus-avatar.tsx`와 CSS에서 질문 확인, 대기, 재생, 정지 상태를 표현한다. 아바타나 눈·입 레이어의 로딩이 늦어도 대화 문장을 곧바로 읽을 수 있게 한다.
- [x] `use-speech.ts`에서 재생·일시정지·다시 재생·음성 끄기·새 답변 전환과 모션 줄이기를 연결한다. 사용자 조작 시 오디오 컨텍스트의 활성화를 시도한다. 오디오 재생이 차단되면 재생 버튼을 표시하고, 재생되지 않는 동안 입이 움직이지 않는지 확인한다.
- [x] 기본 로컬 한국어 합성을 사용해 서버가 답변 문단과 추천 제목을 담은 텍스트만 서명하고 낭독하는지 확인했다. 작업 13과 14에서 브라우저 재생, 음성 오류, 모션 줄이기, 자동 재생 차단과 새 질문 전환을 검증했다. `pnpm run typecheck`를 통과했다.

### 작업 6. 통합 확인과 전달

- [x] 개발 모드에서부터 실제 키를 사용하는 모드까지 실행 방법을 README에 기록한다. 지원 판본과 출처 표시, 생성 인덱스 갱신, 외부 서비스 비용 구성과 제한, 음성·아바타 출처 및 사용 조건을 적는다.
- [ ] 7장의 사례를 데스크톱과 모바일에서 확인한다. 최신 질문으로 웹이 필요한 경우 실제 검색 인용을 열어 보고, 음성은 실제 기기에서 재생한다. 외부 공급자 키를 아직 사용할 수 없는 경우 해당 항목은 완료로 표시하지 않고 확인에 필요한 조건을 기록한다.
- [x] 모든 작업을 반영한 뒤 `npm run typecheck`와 `npm run build`를 실행한다. 성공 여부와 확인 범위를 `PLAN.md`에 기록한다. 생성 인덱스가 실제 서버 빌드에서 읽히고, 비밀 값이 브라우저 번들에 노출되지 않는지 확인한다.
- [ ] 남은 운영 작업과 사용자에게 필요한 후속 조치를 정리한다. 완료된 계획은 `archive/PLAN-YYYY-MM-DD.md`로 이동하고 실제 보관 경로를 사용자에게 알린다.

### 작업 7. OpenAI 없이 개발·운영 실행 (2026-12-04)

[연구 보고서 16장](research.md#16-openai-없이-실행할-때의-답변-근거와-제약)을 적용한다. 위 작업 1–3의 OpenAI 연결 및 개발 전용 미리보기는 아래 단계로 대체한다.

- [x] `chunks.ts`, `retrieve.ts`, `build-research-index.ts`에서 외부 임베딩 없이 66권과 기존 연구를 읽는다. 인덱스 해시와 장절 범위를 검사하고, 인덱스가 없으면 연구 문서를 서버에서 읽는다. 정확한 절, 책별 개요, 한국 교회사 질문을 확인한 뒤 타입을 검사한다.
- [x] `answer.ts`와 `local-answer.ts`에서 성경에 근거한 1인칭 재구성, 연구 해설과 인용, 근거 범위 안내를 연결한다. `web-evidence.ts`는 공개 주제에만 한국어 위키백과 검색을 호출한다. 웹 검색을 끄거나 접근이 실패해도 로컬 답변을 표시한다. `answer-card.tsx`에 연구 출처 원문 링크를 표시하고 기존 아바타·음성 경로를 유지한다.
- [x] `config.ts`, `page.tsx`, `chat-screen.tsx`, 패키지와 설정 예시에서 OpenAI와 미리보기 모드를 제거한다. README에 개발·운영 실행, 웹 검색 범위와 기기 음성을 설명한다. 타입 검사, 운영 빌드, 키 없는 서버에서 로컬·웹·근거 부족 분기를 확인한다.

```ts
const local = answerFromResearch(input, index.chunks)
if (local.outcome === "answered") return finalizeAnswer(local)
const query = process.env.WEB_SEARCH_ENABLED === "0" ? null : publicSearchQuery(input.question)
if (!query) return finalizeAnswer(local)
const results = await searchWebEvidence(query, signal)
// 검색 결과가 있는 경우 실제 항목 URL과 조회일을 답변에 붙인다.
```

### 작업 8. 응답에 반응하는 아바타 애니메이션 (2026-12-04)

[연구 보고서 17장](research.md#17-아바타-움직임과-모바일-구도)을 적용한다. 현재 초상, 음성 재생 상태와 모바일·PC 레이아웃을 사용한다.

- [x] `chat-screen.tsx`에서 최신 답변이 도착했는지 `jesus-avatar.tsx`로 전달한다. 검색과 실제 음성 재생을 우선하고 글 답변에 짧은 끄덕임을 적용한다. 음성이 정지·종료되면 입을 닫는다.
- [x] `avatar.module.css`에서 독립된 호흡과 자세 변화를 겹친다. 답변이 도착하면 한 번 끄덕이고, 음성 재생 중에는 가벼운 고개 움직임과 입 모양을 함께 보여 준다. 모바일에서 눈과 입을 한 화면에 배치한다. 모션 끄기와 운영체제의 모션 줄이기에서는 애니메이션을 비활성화한다.
- [x] `pnpm run typecheck`, `pnpm run build`를 실행한다. 데스크톱과 모바일 너비에서 초상 크기, 답변과 함께 시작되는 움직임, 재생·멈춤, 모션 끄기·줄이기를 확인한다.

Chromium의 1366px 데스크톱, 320·390·700px 모바일 화면에서 확인했다. 실제 로컬 답변으로 글 답변 끄덕임을 확인했다. 음성 관련 동작은 브라우저 음성 이벤트를 재현해 검증했으며, 실기기의 음성과 입 모양을 함께 보는 확인은 작업 5에 남아 있다.

```tsx
<JesusAvatar phase={chat.phase} voice={voice.state.status}
  mouth={voice.mouth} hasReply={Boolean(latest)} reduced={osReduced || !motion} />
```

### 작업 9. 실행 중인 서버의 웹 검색 복구 (2026-12-04)

[연구 보고서 18장](research.md#18-로컬-서버의-웹-검색-연결-진단)의 실행 환경 차이를 확인했다. 기존 3000 포트 서버를 식별한 뒤 외부 HTTPS가 승인된 환경에서 같은 앱을 다시 실행한다. 기존의 루프백 주소를 사용한다.

- [x] 운영 빌드와 타입을 확인하고, 외부 연결이 가능한 환경에서 서버를 재시작한다.
- [x] 실제 `POST /api/chat`에서 연구 답변과 한국어 위키백과 출처가 각각 돌아오는지 확인한다. 별도 OpenAI 키 설정 없이 같은 주소로 접속한다.

3000 포트의 운영 서버를 재시작했다. 홈 HTTP 200, 클뤼니 수도원의 한국어 위키백과 인용, 이웃 질문의 로컬 연구 답변을 확인했다.

```powershell
pnpm run start --hostname 127.0.0.1 --port 3000
```

### 작업 10. 질문 유형별 웹 답변 (2026-12-04)

[연구 보고서 19장](research.md#19-질문-유형별-검색과-근거)의 재현 결과를 반영한다. API 키 없이 연구 검색을 먼저 하고, 연구 답변이 부족하면 검색 가능한 주제로 보충한다.

- [x] `web-question.ts`에서 인물·교리·사건·장절과 비교의 핵심 검색어를 만든다. 알려진 공개 주제의 짧은 질문을 처리하고, 개인적인 질문을 검색에 보내지 않는다. `retrieve.ts`에서 일반 표현만 겹친 후보를 버린다.
- [x] `web-evidence.ts`에서 한국어 위키백과의 도입 문장을 가져온다. 정확한 장절과 이름을 우선하고, 무관한 동명이인과 동음이의 문서를 제외한다. 호출 시간 제한과 요청 제한 응답을 처리한다. `answer.ts`는 관련 근거를 본문과 출처로 표시하고 비교 대상이 일부만 확인되면 알린다.
- [x] 성경 본문 근거가 있는 대표 사례와 실행 안내를 갱신한다. 타입 검사 및 운영 빌드를 통과시킨 후 실행 중인 서버를 교체한다. 인물·장절·교리·교회사·비교·개인 질문을 실제 운영 주소에서 확인한다.

운영 서버의 13개 응답을 확인했다. 바나바는 인물 항목을, 다윗과 골리앗은 사무엘상 본문을, 이신칭의와 성화 비교는 두 웹 근거를 반환했다. 요한복음 7:5는 개역개정 장절과 같은 장의 웹 배경을 연결했다. 390px Chromium 화면에서 바나바 질문을 직접 입력하고 한국어 답변과 출처 링크를 확인했다.

```ts
const topics = webSearchTopics(input.question)
const research = answerFromResearch(input, index.chunks)
if (research.outcome === "answered") return finalizeAnswer(research)
const related = await searchWebEvidence(topics, signal)
```

### 작업 11. 예수님 캐릭터 이미지와 한국어 남성 음성 (2026-12-04)

[연구 보고서 20장](research.md#20-2d-캐릭터와-키-없는-한국어-음성)을 적용한다.

- [x] 2D 손그림 초상과 말하기에 사용할 포즈를 제작하고 `jesus-avatar.tsx`와 `avatar.module.css`의 얼굴 좌표를 맞춘다. 눈·입·고개 동작과 모바일 크기를 확인한다.
- [x] 프로젝트 폴더에 Supertonic 런타임과 고정 모델을 설치하고 품질과 합성 시간을 확인한다. 키 없는 기본 경로에서 서명된 답변으로만 WAV 음성을 제공한다. 모델 미설치와 외부 Azure 설정도 처리한다. 10.94초의 한국어 음성을 약 3.63초에 생성했고 44.1kHz WAV와 유효한 음량을 확인했다.
- [x] 음성 자동 재생을 초기 기본값으로 설정하고 기존에 저장된 사용자 선택을 반영한다. 브라우저가 자동 재생을 차단하면 답변의 재생 버튼을 제공한다.
- [x] 타입 검사 및 운영 빌드 후 기존 서버를 새 버전으로 교체한다. 실제 서버의 한국어 음성 WAV, 브라우저의 자동 재생·일시정지·이어 듣기, 입 움직임과 모바일 캐릭터 이미지를 확인한다. 최초 설치와 음성 선택을 README에 적는다.

운영 서버에서 이웃 질문의 답변을 22.74초 한국어 WAV로 합성했고, 서명 뒤 본문을 바꾼 요청은 HTTP 403을 확인했다. 390px Chromium에서 실제 음성 자동 재생, 음성 파형에 따른 입 움직임과 일시정지·이어 듣기를 확인했다. 실기기의 스피커 출력은 확인하지 않았다.

```ts
if (localSpeech) return { audio: await synthesizeLocally(text, signal), contentType: "audio/wav" }
return { audio: await synthesizeWithAzure(text, signal), contentType: "audio/mpeg" }
```

### 작업 12. 질문의 의도 파악과 일반 웹 답변 (2026-12-04)

[연구 보고서 21장](research.md#21-자연어-질문-이해와-일반-웹-검색)을 적용한다. 기존 로컬 음성, 아바타, 연구 우선 원칙을 사용한다.

- [x] 시스템 전체의 재현 사례와 인터넷 출처를 기록한다. 출생 방법·장소·때를 구분하고, 질문에서 뺀 동사가 핵심 의미일 때 검색어에 반영한다. 공통 단어만 일치하는 책 요약을 직접 답변으로 처리하지 않는다.
- [x] `web-question.ts`와 `general-web.ts`에서 공개 질의와 비교·연결 질문을 다룬다. 위키백과에 더해 일반 웹 결과를 가져오고 실제 출처만 사용한다. 개인정보가 있는 질문을 외부로 보내지 않는다.
- [x] `local-language-model.ts`를 통해 로컬 Qwen 모델에 공개 검색 결과와 연구 근거를 제공한다. 질문에 맞는 설명을 작성하며 유효한 출처 번호만 연결한다. 모델이나 검색 공급자가 응답하지 않으면 검증된 로컬 결과를 유지한다.
- [x] 타입 검사와 운영 빌드 후 3000 포트의 새 앱을 검증한다. 원래 출생 질문, 출생 장소·시기, 성경 이야기의 이유, 일반 과학과 후속 질문, 개인 질문의 외부 검색 차단, 음성 데이터를 확인한다. 실행과 검사 결과를 `research.md`와 이 문서에 반영한다.

```ts
const question = contextualSubject(input).normalize("NFKC")
const topics = allowed ? webSearchTopics(question) : []
const [wiki, general] = await Promise.all([
  searchWebEvidence(topics, signal),
  broad ? generalResults(generalQuery, signal) : Promise.resolve([]),
])
// 답변에 쓸 웹 문장과 연구 근거를 골라 writeGroundedAnswer에 전달한다.
```

질문 재현, 검색 흐름 변경, 모델 설치, 복구와 검증 결과를 연구 보고서 21장에 기록했다. 운영 서버에서 예수님의 출생 방법·장소·시기, 이삭 이야기, 지구와 달의 후속 질문, 물의 동결, 인물 질문, 개인정보가 포함된 질문을 확인했다. Chromium에서 원래 질문의 성경·웹 링크를 열 수 있는지 확인했고, 해당 답변의 한국어 WAV를 서버에서 생성했다.

### 작업 13. 빠른 음성 시작과 재생 중 아바타 모션 (2026-12-04)

[연구 보고서 22장](research.md#22-재생-중-아바타-동작과-첫-음성-지연)을 적용한다.

- [x] 앱의 모션 스위치로 시스템 설정을 명시적으로 재정의할 수 있게 한다. 시스템에서 모션을 줄이는 경우 작은 입 움직임을 유지하고, 음성 재생·정지와 연결한다.
- [x] Python 합성 프로세스를 미리 준비하고 로컬 음성 요청 사이에 재사용한다. 기존 설치·서명·전체 WAV 동작을 유지하고 실패와 취소를 처리한다.
- [x] 로컬 서버가 첫 WAV 조각부터 순차 전송하도록 구현한다. 브라우저는 첫 프레임이 도착하면 재생을 시작하고, 다음 조각을 준비해 끊김을 줄인다. 이어 듣기, 다시 듣기, 새 질문, 음성 끄기, 자동 재생 차단을 검증한다.
- [x] 타입 검사와 운영 빌드를 통과시킨 다음 서버를 교체한다. 같은 이웃 질문의 첫 음성 지연을 전후 비교하고, 브라우저에서 소리가 재생되는 동안 입 레이어와 재생 종료 상태를 확인한다.

```ts
const audio = await synthesizeLocally(firstSentence, signal)
controller.enqueue(encodeSpeechFrame(audio))
// 다음 문장은 첫 프레임을 보내고 나서 합성한다.
```

3000 포트 운영 서버에서 첫 음성 응답 지연은 7.67초에서 1.65초로 줄었다. 모바일 크기 Chromium에서 질문을 보낸 뒤 2.50초에 재생이 시작됐고, 아바타 입과 고개 동작, 순차 재생, 일시정지, 다시 듣기, 새 질문 전환을 확인했다. 자동 재생을 차단하고 Web Audio를 끈 검증에서는 수동 재생과 입 움직임도 확인했다.

### 작업 14. 성경 책 이름, 성경의 관점과 찬양 추천 (2026-12-04)

[연구 보고서 23장](research.md#23-성경-책-이름-성경적-관점과-찬양-추천)을 적용한다.

- [x] `bible.ts`의 66권 목록을 사용해 약어를 해석한다. 약어를 포함한 입력에서 장절 근거를 찾고, 본문·인용 제목·음성에 전체 이름을 사용한다. `눅 2:1–7`, `(눅)`, 일반 단어가 보존되는 사례를 확인한다.
- [x] `answer.ts`의 공통 답변 경로에 검증한 성경 근거를 적용한다. 과학·인물·교회사에 관한 웹 사실과 성경을 바탕으로 한 성찰을 구분한다. 정확한 사실을 확인하기 어려운 경우에도 근거가 있는 범위만 말한다.
- [x] 사용자 상황에 맞는 본문과 찬송가·CCM을 `pastoral-response.ts`에서 고른다. `contracts.ts`로 최대 5곡을 제한한다. `answer-card.tsx`에서 제목, 출처, 추천 이유를 표시하며 음성에도 제목을 넣는다. 개인 상태는 외부 검색에 보내지 않는다.
- [x] 타입 검사와 운영 빌드 후 같은 서버 주소에서 성경 약어, 일반 질문, 불안·슬픔·감사, 곡 수 제한, 실제 음성의 입력과 화면 표시를 확인했다. 조사·구현·검증을 `research.md`에 남겼다.

```ts
const pastoral = pastoralResponse(input)
const foundation = biblicalFoundation(question, paragraphs, local.sources)
const finalParagraphs = paragraphs.map((paragraph) => ({
  ...paragraph, text: expandBibleAbbreviations(paragraph.text),
}))
const text = answerSpeechText(finalParagraphs, recommendations)
```

운영 서버에서 대표 책 약어 66개와 질문 11개를 확인했다. 390px Chromium 창에서 찬양·성경 링크와 음성 재생에 맞춘 아바타 입 움직임을 확인했다. 데스크톱 창에서는 누가복음 장절의 전체 이름이 표시됐다. 같은 주소인 [로컬 실행 화면](http://127.0.0.1:3000)에서 확인할 수 있다.

### 작업 15. 성경 근거를 먼저 제시하고 장절을 자연스럽게 읽기 (2026-12-04)

[연구 보고서 24장](research.md#24-성경-근거-우선-답변과-장절-낭독)을 적용한다.

- [x] 기존 서비스에서 물의 동결 질문이 웹 문단으로 시작하는 상황을 재현했다. 낭독 코드에서 `누가복음 24:1-2`가 그대로 넘어가는 상황도 재현했다.
- [x] `src/server/answer.ts`와 `src/server/biblical-foundation.ts`에서 직접 성경 문단을 우선 배치한다. 직접 근거가 아직 없는 질문은 주제에 맞는 성경의 관점이 먼저 나오도록 한다. 웹 설명과 확인 안내는 이후에 유지한다. `src/server/local-answer.ts`에 누가복음 24장 1–2절의 정확한 문맥을 연결한다.
- [x] `src/lib/research/bible.ts`와 `src/lib/answer-speech.ts`에서 장절 낭독 표현을 만든다. 서버 서명과 브라우저 음성이 전체 책 이름과 같은 낭독 텍스트를 사용한다. 화면의 장절 표기는 유지하고, 테스트에서 403을 반환한 성경 링크는 대한성서공회의 공식 개역개정 읽기 주소로 교체한다.
- [x] `AGENTS.md`에 성경 우선 원칙, 장절 낭독 방식, 모든 작업의 단계별 기록을 지침으로 명시한다. 각 단계의 근거와 결과를 `research.md`와 이 계획에 기록한다.
- [x] 변경 단위와 최종 타입 검사를 실행한 뒤 운영 빌드를 교체했다. 일반 웹 질문·성경 질문·개인 상황·모호한 질문의 첫 문단, 화면 장절과 서명된 한국어 낭독 및 합성 결과를 확인했다.

```ts
const first = prioritizeBiblicalAnswer(question, local.paragraphs, local.sources)
const text = answerSpeechText(finalParagraphs, recommendations, sources)
// 누가복음 24:1-2 → 누가복음 24장 1절에서 2절
```

최종 실행본에서 질문 7개가 성경 근거로 시작했다. 물의 동결 질문을 이어 묻는 경우에도 창세기 1장과 시편 19편의 관점을 먼저 제시했다. 운영 빌드, 개역개정 본문 링크, 서버 한국어 음성 합성, 모바일 크기 Chromium의 낭독과 아바타 동작을 확인했다. 기존 운영 계획에 남은 실제 모바일 기기 검증이 있어 계획 파일은 루트에 둔다.

### 작업 16. 질문의 주제에 맞는 답변 근거 적용 (2026-12-04)

[연구 보고서 25장](research.md#25-기독교신앙-질문과-일상-질문의-답변-근거)을 적용한다.

- [x] 이전 운영 서버에서 일상 과학 질문과 일상적인 불안 표현에 모두 성경이 들어가는 문제를 재현했다. 신앙 질문에서 성경을 근거로 답하는 동작도 확인했다.
- [x] `web-question.ts`에서 기독교·신앙 질문과 일반 질문을 구분한다. 성경 약어·장절, 기독교 용어, 이어지는 질문을 처리하고 호흡기에서 쓰는 ‘기도’ 같은 동음이의어와 예수님을 부르고 일상을 묻는 경우를 구분한다.
- [x] `answer.ts`에서 기독교·신앙 질문에 성경 근거를 우선 배치한다. 일상 질문에는 관련 일반 출처를 사용하고, 맥락이나 근거가 부족하면 질문에 맞는 확인 안내를 반환한다.
- [x] `pastoral-response.ts`에서 일상 감정이나 상황에는 실용적인 위로를, 신앙적 위로나 찬양을 요청하면 성경에 기반한 안내를 제공한다. 기존 찬양 추천을 보존한다. `AGENTS.md`에 수정된 기준을 기록한다.
- [x] 타입 검사와 운영 빌드를 통과했다. 최종 실행 환경에서 질문 12개와 실제 한국어 음성, 390px Chrome에서의 답변과 인용 표시를 확인했다. 결과를 두 문서에 기록했다.

```ts
const faith = isChristianQuestion(question)
const primary = faith ? prioritizeBiblicalAnswer(question, local.paragraphs, local.sources) : local
```

일상 질문은 일반 정보나 실용적인 답변으로 시작했고, 신앙 질문과 명시적인 성경 관점 요청은 성경 근거로 시작했다. 서로 다른 주제를 이어 묻는 경우와 같은 상황에 신앙적 위로를 요청하는 경우를 각각 확인했다.

### 작업 17. 요청한 성경 구절만 표시하고 신앙 입문 눈높이에서 답하기 (2026-12-04)

[연구 보고서 26장](research.md#26-요청할-때만-보는-성경-구절과-신앙-입문-답변)을 적용한다.

- [x] 기본 신앙 답변에서 장절이 자동 낭독되는 현상을 운영 서버에서 재현했다. 카드가 신앙·일상 답변 모두에 출처를 기본 표시하는 코드도 확인했다.
- [x] `web-question.ts`, `answer.ts`, `contracts.ts`, `use-chat.ts`에서 명시적 성경 구절 요청을 구별한다. 직전 답변의 관련 장절을 사용하고, 공식 링크는 서버가 책·장·절로 다시 만든다.
- [x] `answer-card.tsx`에서 요청한 공식 성경 구절만 표시한다. 일상·신앙 답변의 자동 출처 라벨을 없앤다. `bible.ts`, `answer.ts`, 브라우저 음성에서 장절과 낭독을 같은 기준으로 처리한다. 찬양 제안은 계속 보여 준다.
- [x] `local-answer.ts`, `local-language-model.ts`에서 입문자에게 필요한 기본 용어를 쉬운 말과 짧은 예로 설명한다. 프로젝트 지침에 기본 표시·낭독과 입문 답변 기준을 기록한다.
- [x] 타입 검사, 운영 빌드, 운영 API와 모바일 크기 Chrome에서 일상 질문, 구절 표시 없는 기본 신앙 답변, 장절 후속 요청, 최초 질문에 포함한 명시적 요청, 초신자 질문과 음성을 확인했다.

```ts
const showBibleReferences = requestsScriptureReferences(request.question)
const displayedSources = showBibleReferences ? sources.filter(({ kind }) => kind === "bible") : []
const text = answerSpeechText(finalParagraphs, recommendations, displayedSources)
```

운영 API 질문 14개와 구절 요청 판별 12개를 확인했다. 모바일 크기의 Chrome에서 일반 답변 카드에는 링크 없이 표시되고, “관련 성경 구절도 추가로 보여 줘”에만 직전 답변의 두 개역개정 링크가 표시됐다. 직접 요청한 누가복음 장절은 한국어 단위로 바뀌었고 실제 음성 WAV 프레임 3개가 생성됐다.

### 작업 18. 추천곡을 YouTube에서 곧바로 듣기 (2026-12-04)

[연구 보고서 27장](research.md#27-추천-찬송가ccm의-youtube-음원)을 적용한다.

- [x] 운영 앱에서 추천 링크가 여러 서비스로 연결되는 상황을 재현했다. 추천곡 12곡에 해당하는 실제 YouTube 영상 제목과 채널을 각각 확인했다.
- [x] `pastoral-response.ts`의 찬송가·CCM 목록에 실제 재생 페이지로 이어지는 YouTube 주소를 연결했다. `contracts.ts`에서 추천 음원의 주소 형식을 검증하고 `answer-card.tsx`의 링크에 ‘YouTube에서 듣기’를 표시한다.
- [x] 타입 검사와 운영 빌드를 통과했다. 운영 API에서 추천 상한과 전체 12곡의 주소를 확인했고, 390px Chrome에서 링크를 눌러 해당 YouTube 영상이 새 탭에서 열리는 것을 확인했다. 결과를 두 문서에 남겼다.

```ts
const youtubeWatch = "https://www.youtube.com/watch?v="
// 각 추천곡의 URL은 확인한 YouTube 영상 ID로 만든다.
```

### 작업 19. GitHub main 푸시와 공개 전환 (2026-12-05)

[연구 보고서 28장](research.md#28-github-푸시와-공개-저장소-전환)을 적용한다.

- [x] 기존 저장소와 브랜치, 푸시·설정 권한을 확인했다. 작업 파일 및 기존 커밋 기록에서 민감한 파일과 비밀 키 패턴을 점검했다.
- [x] 타입 검사와 운영 빌드를 통과했다. 로컬 변경을 커밋 `9ce4e3a`로 만들어 원격 `main`에 푸시했고 커밋이 로컬과 일치하는 것을 확인했다.
- [x] 저장소를 공개로 전환하고 인증 없이 저장소 정보와 `main` 커밋을 조회했다.

### 작업 20. 로컬 미리보기 서버 복구 (2026-12-05)

[연구 보고서 29장](research.md#29-로컬-미리보기-연결-거부)을 적용한다.

- [x] `127.0.0.1:3000` 연결 거부를 재현하고, 3000번 포트에 서비스가 실행되지 않았으나 기존 운영 빌드는 남아 있음을 확인했다.
- [x] 기존 빌드를 사용해 동일한 주소에서 Next.js 서버를 다시 시작했다. 홈 화면과 대화 API가 HTTP 200을 반환했고, Chrome에서 질문과 답변 표시를 확인했다.
- [x] 타입 검사 결과와 재실행 방법을 기록했다.

```powershell
pnpm run start --hostname 127.0.0.1 --port 3000
```

### 작업 21. 새 제목, 신앙 질문 범위와 상담 (2026-12-05)

[연구 보고서 30장](research.md#30-하나님과-예수님을-이해하는-성경-읽기)을 적용한다.

- [x] 기존 질문 분류·검색·상담 흐름을 검토하고, 개역개정 본문을 대조해 하나님의 성품과 예수님의 탄생·생애·오신 목적을 정리했다.
- [x] `layout.tsx`와 `chat-screen.tsx`의 제목을 ‘성경에 대하여 예수님께 물어보세요’로 바꿨다. 신앙 주제와 상담을 예시로 제안하고, 좁은 화면에서 제목이 줄바꿈되게 했다.
- [x] `web-question.ts`와 `answer.ts`에서 신앙과 성경 질문만 자료 검색에 전달한다. 상담과 찬양은 먼저 처리하고, 나머지 요청에는 안내를 반환한다. 짧은 후속 질문은 직전 주제를 확인한다.
- [x] `local-answer.ts`에 하나님의 성품·예수님의 생애와 오신 목적을 묻는 입문 답변을 추가했다. `chunks.ts`에서 연구 30장의 본문을 색인에 넣는다. 장절은 요청한 경우에만 보여 준다.
- [x] `pastoral-response.ts`에서 상담의 맥락이 부족하면 마음과 상황을 물어보고, 상황이 있으면 공감과 격려를 담아 답한다. 곡을 요청하거나 마음에 맞는 경우 기존 YouTube 추천을 사용한다.
- [x] 타입 검사와 운영 빌드를 통과했다. 최종 실행본에서 질문 19개와 연구 항목 14개 추가를 확인했다. 320px Chrome에서 새 제목, 범위 밖 질문의 안내, 상담 후속 질문과 YouTube 링크를 확인했다.

```ts
const pastoral = pastoralResponse(input, christian)
if (pastoral) return finish(pastoral, undefined, pastoral.recommendations)
if (!christian) return finish(outOfScope)
```

앱은 기존 로컬 주소에서 다시 시작했다. 테스트에서 명확한 범위 밖 질문 7개는 외부 검색 없이 답변 범위를 안내했다. 맥락이 없는 상담에는 기분과 상황을 물었고, 불안을 털어놓은 경우 공감과 함께 관련 곡을 최대 5곡 제시했다.

### 작업 22. 오타 인식과 질문 내용 확인 (2026-12-05)

[연구 보고서 31장](research.md#31-질문의-뜻과-오타를-읽는-법)을 적용한다.

- [x] 기존 운영 API에서 신앙 용어와 성경 책의 오타, 책 이름이 없는 장절, 동명이인 질문이 거절되는 사례를 재현했다.
- [x] 입력 정규화와 제한적인 오타 판별을 분류·검색 전에 적용했다. 책과 장절을 확인하고, 숫자는 원문대로 보존한다.
- [x] 뜻이 모호한 질문에 대상이나 장절을 확인하는 한 문장을 반환한다. 사용자가 책이나 인물을 확인해 주면 앞선 질문에 이어 답한다. 신앙 문맥과 독립적인 새 질문을 구분한다.
- [x] 타입 검사와 운영 빌드를 통과했다. 입력 처리 21개, 실제 대화 API 17개, 모바일 크기 Chrome에서 오타·누락된 책·이어지는 확인 답변·모호한 인물·범위 밖 질문을 확인하고 결과를 기록했다.

```ts
const reading = understandQuestion(request)
if (reading.kind === "clarification") return askForDetails(reading.text)
const input = reading.input
```

예를 들어 ‘3장 16절은 무슨 뜻인가요?’에 앱이 책을 물은 뒤 ‘요한복음이요’라고 답하면 요한복음 3장 16절을 설명한다. 그다음 구절 링크 요청에도 같은 장절을 사용한다. 입력한 오타는 대화창에 유지된다.

### 작업 23. 인사와 뒤따르는 질문 처리 (2026-12-05)

[연구 보고서 32장](research.md#32-인사에-답하고-뒤따르는-질문-이해하기)을 적용한다.

- [x] 운영 API에서 인사만 보낸 경우와 인사 뒤에 앞선 주제를 다시 물은 경우의 거절을 재현했다.
- [x] `src/server/greetings.ts`에서 문장 앞의 인사를 감지하고, 인사만 오면 적절한 문장으로 답한다. 뒤에 질문이 있으면 기존 질문 이해 단계에 전달한다. ‘샬롬 뜻’은 `local-answer.ts`와 `web-question.ts`에서 별도로 처리한다.
- [x] `answer.ts`에서 답변 문장과 음성 서명에 인사를 반영한다. API와 `contracts.ts`·`use-chat.ts`에서 인사만 주고받은 내역을 답변 문맥으로 선택하지 않는다. 타입 검사와 인사 판별 26개를 통과했다.
- [x] 타입 검사와 운영 빌드를 통과했다. 운영 API 15개에서 인사·후속 질문·장절·상담·범위 안내를 확인했다. 390px Chrome에서 인사 전의 성경 구절을 이어서 불러왔고, 인사의 음성 요청 문장과 상담의 YouTube 추천 링크를 확인했다.

```ts
const greeting = greetingIn(request.question)
if (greeting && !greeting.rest) {
  return {
    ...finalizeAnswer(request.question, false, false, {
      outcome: "answered", sources: [], paragraphs: [{ kind: "context", text: greeting.reply, sourceIds: [] }],
    }),
    greetingOnly: true,
  }
}
```

인사 처리의 검증을 완료했다. 7장의 기존 실제 모바일 기기 검증이 남아 있어 루트 계획서에서 그 항목을 계속 추적한다.

### 작업 24. 상투적 안내 대신 질문에 직접 답하기 (2026-12-05)

[연구 보고서 33장](research.md#33-질문에-직접-답하는-첫-문장)을 적용한다.

- [x] 운영 API에서 잠언 문단과 ‘가장 큰 계명’ 검색 문단이 질문과 상관없이 따라오는 사례를 재현했다.
- [x] `biblical-foundation.ts`와 `answer.ts`를 수정해 근거가 있는 기존 답변을 우선하고, 근거 부족이나 확인 질문은 필요한 문장 자체로 전달한다. `AGENTS.md`에 첫 문장의 답변 기준을 적었다.
- [x] `retrieve.ts`와 `general-web.ts`에서 주제 단서와 검색 표기의 중복을 정리했다. `answer.ts`를 구절의 배경 설명과 일반 검색 결과를 확인하는 흐름에 맞게 수정했다. 작업 단위 타입 검사를 통과했다.
- [x] 중간 검증에서 검색어가 겹친 묵상 글을 발견했다. `local-answer.ts`에서 예수님이 좋아하신 음식과 색을 물을 때 질문에 직접 답하도록 보완하고 타입 검사를 다시 통과했다.
- [x] 브라우저 검증에서 검색어가 겹친 현대 가구 글을 발견했다. 예수님을 명시한 질문의 웹 자료에서 그 인물을 다루는지 확인하고, 가구 재료 질문에 복음서가 확인해 주는 범위를 설명하도록 보완했다.
- [x] 구체적인 질문에서 제목에만 단어 하나가 겹친 연구 결과를 걷어냈다. 타입 검사와 운영 빌드를 통과했고, 운영 API 14개와 390px Chrome에서 답변 첫 문장, 웹 검색, 상담, 인사, 범위 안내, 성경 구절과 음성 요청 문장을 확인했다.

```ts
const ordered = christian ? prioritizeBiblicalAnswer(local.paragraphs, local.sources) : local.paragraphs
const relevant = orderedResults.filter(({ direct, passageId, source, text }) =>
  Boolean(passageId) || (direct && (!aboutJesus || /예수|그리스도/u.test(source.title + " " + text))))
```

### 작업 25. 열두 제자 질문과 ‘누가’의 맥락 구분 (2026-12-05)

[연구 보고서 34장](research.md#34-누가를-구분하고-열두-제자의-이름에-답하기)을 적용한다.

- [x] 제자 질문 세 가지의 오답을 재현했다. 장절 인식과 검색 점수를 확인하고, 개역개정의 세 복음서 목록을 대조했다.
- [x] `retrieve.ts`와 `bible.ts`에서 ‘누가’를 인물을 묻는 표현과 성경 장절로 구분했다. 정경 개요를 요청한 경우 해당 책의 연구 항목을 사용한다.
- [x] `web-question.ts`와 `local-answer.ts`에서 명단 요청을 인식하여 마태복음 기준의 열두 명과 복음서 간 이름 표기를 설명한다. 입력 판별 26개와 타입 검사를 통과했다.
- [x] 중간 검증에서 책 개요가 세부 인물 질문으로 다시 분류되는 지점을 발견했다. 개요 분류를 보완하고 누가복음 소개를 쉬운 문장으로 작성했다.
- [x] 타입 검사와 운영 빌드를 통과했다. 운영 API 14개와 390px Chrome에서 사용자 질문, 명단 질문 변형, 다른 ‘누가’ 질문, 누가복음 장절과 후속 구절 요청을 확인했다. 열두 이름이 음성 요청 문장에 포함됐다.

```ts
if (!latest && !requested.length && asksForDiscipleNames(question)) {
  return twelveDisciplesAnswer()
}
```

### 작업 26. 새찬송가 645곡과 CCM 추천 확장 (2026-12-05)

[연구 보고서 35장](research.md#35-새찬송가-전곡과-youtube-ccm-추천)을 적용한다.

- [x] 기존 운영 API의 곡 수, 주제 불일치, 장 번호 요청 실패를 재현하고 새찬송가 공식 목록과 개별 영상 자료를 찾았다.
- [x] `src/server/music/`에 공식 새찬송가 645곡의 번호, 제목, 주제 분류, 영상 ID와 공개 CCM 55곡을 기록했다. CCM 55곡과 찬송가 표본 22곡의 실제 재생 페이지 상태를 확인했다.
- [x] `pastoral-response.ts`에서 상담의 상황과 음악 요청을 분리한다. 곡 번호, 찬송가·CCM 종류, 주제, 곡 수를 적용하고, `contracts.ts`와 대화 화면에서 최근 추천을 전해 새 곡을 우선한다. 전곡 조회 및 일시적 연결 실패·영상 비공개를 분리하는 추천 테스트와 타입 검사를 통과했다.
- [x] 중간 검증에서 ‘찬송가로만’ 표현을 보완했고, 주제가 이어지는 ‘다른 곡’ 요청에서 이전 음악 종류를 유지한다. 대표 찬송가에 개별 추천 이유를 덧붙였다.
- [x] 운영 API 18개와 390px Chrome에서 종류 지정, 상황과 절기, 최대 다섯 곡, 연속 추천, 직접 재생 링크, 장 번호와 음성 요청 문장을 확인했다. 최종 빌드와 타입 검사에 통과했고 검증 결과를 연구 보고서에 기록했다.

```ts
const recommendations = await recommendSongs(question, previousQuestion, themes, input.previousSongUrls, signal)
```

### 작업 27. 중단된 로컬 미리보기 재시작 (2026-12-06)

[연구 보고서 36장](research.md#36-로컬-미리보기-다시-열기)을 적용한다.

- [x] 연결 거부를 재현하고 3000번 포트가 비어 있으며 기존 빌드가 남아 있음을 확인했다.
- [x] 기존 운영 빌드를 로컬 주소에서 실행했다. 홈과 정적 JavaScript, 대화 API가 HTTP 200을 반환했다. Chrome에서 제목과 질문 입력창을 확인했고, 열두 제자 답변과 새찬송가 645장 추천도 확인했다. 타입 검사를 통과했다.

```powershell
pnpm run start --hostname 127.0.0.1 --port 3000
```

### 작업 28. 성경 인물과 장소 찾기 (2026-12-06)

[연구 보고서 37장](research.md#37-성경-인물장소-검색과-장절-표시)을 적용한다.

- [x] 인물, 장소, 출처 질문의 기존 오답과 대한성서공회 공개 검색의 정확한 절 결과를 확인했다.
- [x] `bible-entities.ts`에 인물·장소·사건 68개를 등록했다. 동명이인·같은 지명은 대상을 확인하며, 미등록 이름에는 `bible-entity-lookup.ts`의 공식 단어 검색과 장절 검증을 적용한다.
- [x] `answer.ts`, `answer-card.tsx`, `use-chat.ts`에서 성경 책과 장·절, 명시적으로 요청한 구절 링크·낭독, 요청한 자료 출처를 구분했다. 타입 검사와 분류 검증을 통과했다.
- [x] 타입 검사와 운영 빌드를 통과했다. 등록 자료 68개의 장절, 운영 API 19개, 390px Chrome에서 인물과 지명, 실제 본문 검색, 동명이인, 확인 질문, 장절과 출처 표시를 검증했다.

```ts
const lookup = bibleEntityLookup(input.question)
if (lookup) {
  const answer = await answerBibleEntity(lookup, input, signal)
  if (answer) return finish(answer)
}
```

### 작업 29. 구약·신약 성경 지명 전 범위 검색 (2026-12-06)

[연구 보고서 38장](research.md#38-구약과-신약의-성경-지명-연구)을 적용한다.

- [x] 이름만 입력하거나 관련 위치를 물었을 때의 오답을 재현했다. 개역개정과 대한성서공회 지명 자료, 공개 고대 지명 색인의 범위와 사용 조건을 확인했다.
- [x] `scripts/update-bible-geography.ts`에서 한글 지명 1,309개와 고대 지명 1,342개를 조회 데이터로 만들었다. `src/server/geography/articles.ts`에 장소 56곳의 본문 해설을 정리했다. 여호수아의 지파별 땅 분배 목록은 장절 범위에 맞춰 설명한다.
- [x] `src/server/geography/lookup.ts`와 `answer.ts`에서 여러 단어 지명, 별칭, 이름만 입력한 경우와 위치 후속 질문을 일반 문서 검색보다 먼저 처리한다. 장절을 별도로 표시하고 현대 위치의 후보를 구별한다. 색인에 없으면 기존 개역개정 단어 검색으로 연결한다.
- [x] 운영 API 20개와 390px Chrome의 대화 4개를 확인했다. 베데스다·실로암·브엘세바·엠마오, 다른 표기와 영어 별칭, 동명 지명, 장절 표시와 출처 요청을 검증했다. 타입 검사, 운영 빌드, 로컬 미리보기 HTTP 200을 확인했다.

```ts
const geography = findGeographyQuestion(questionBody)
if (geography) return finish(await answerGeography(geography, input, signal, allowWeb))
```

### 작업 30. 신약 27권의 본문과 답변 보강 (2026-12-06)

- [x] 연구 39장에서 기존 운영 답변의 지연·범위 분류·장 요약 문제를 재현하고 대한성서공회 개역개정 본문·책별 서문과 신약 책별 안내를 대조했다.
- [x] `research.md`에 신약 27권 260장의 장별 흐름과 인물·사건·비유·신학의 주요 질문을 관련 장절과 함께 작성했다.
- [x] `chunks.ts`와 인덱스 생성기에서 신약 연구 표를 구조화했다. `new-testament.ts`에서 확실히 일치하는 질문, 장별 요약과 책 개요를 처리하고 기존 출처 요청, 인물·지명 및 상담 흐름에 연결했다.
- [x] 목록에 없는 절의 질문은 요청한 개역개정 절을 공식 열람 페이지에서 확인한다. 본문을 바탕으로 설명을 시도하고, 확인 범위가 부족하면 문맥을 알리거나 관련 웹 자료를 더 찾는다. 기존 개인 질문의 검색 제한을 적용했다.
- [x] 신약 260장 전체의 조회, 주제·표기 변형 등 17개, 운영 API 17개와 390px Chrome 대화 4개를 확인했다. 공식 개역개정 열람, 출처 요청, 장절 낭독 문구와 구약·지명 회귀를 확인했다. 타입 검사와 운영 빌드를 통과하고 미리보기를 다시 시작했다.

```ts
const reviewed = answerFromNewTestament(withoutLeadingAddress(subject), chunks)
if (reviewed) return finish(reviewed)
```

### 작업 31. Vercel 첫 운영 배포 (2026-12-08)

- [x] 공개 GitHub 커밋 `e023b46` 기준으로 배포할 소스를 확인했다. 소스 압축에는 환경 변수와 로컬 음성·모델 파일을 제외했다.
- [x] Vercel Drop으로 TwinPaPa Hobby 팀의 새 `bible-conversation` 프로젝트에 운영 배포했다. Git 자동 배포를 추가하려면 별도의 Git 연결이 필요하다.
- [x] 배포 상태가 Ready이고, 홈페이지와 질문 API가 로그인 없이 HTTP 200으로 응답하는 것을 확인했다. 브라우저에서 본문 답변과 요청한 출처 표시를 확인했다. 한국어 남성 서버 음성은 운영 환경에서 설정 및 재생 확인이 남아 있다.

### 작업 32. Vercel 한국어 남성 음성 복구

- [x] 운영 답변에 음성 정보가 없음을 재현하고 앱에서 설치형·Azure 음성만 구성되는 원인을 확인했다. 운영 함수에서 같은 남성 M1 모델을 실행하는 방식을 조사했다.
- [x] 생산용 음성 옵션과 합성 경로를 추가했다. 모델 파일은 크기와 해시를 검증하며 사용자의 답변 텍스트는 운영 함수 안에서만 합성한다. 기존 서명과 짧은 WAV 단위 재생을 재사용한다.
- [x] 타입 검사와 로컬·Vercel 빌드를 통과했다. 실제 한국어 44.1kHz WAV와 기존 서명 확인, 변조 요청 HTTP 403을 검증했다.
- [x] 기존 Vercel 프로젝트에 운영 음성 옵션을 설정했다. 테스트한 빌드를 공개 도메인으로 승격하고 인사·히브리서 질문의 음성, Chrome의 자동 재생·다시 듣기와 아바타의 말하기 상태를 확인했다.

```ts
const synthesizeClip = config.speechProvider === "hosted" ? synthesizeHosted : synthesizeLocally
if (parsed.data.stream) return streamSpeech(parsed.data.text, request.signal, timeout, synthesizeClip)
```

### 작업 33. 하나님에 대한 답변 보강

- [x] 운영에서 일반적인 하나님 질문이 인물 검색으로 빠지고 세부 질문에 무관한 문단이 나오는 결함을 재현했다. 개역개정 본문과 성경 개관 자료를 대조했다.
- [x] `research.md`에 66권별로 하나님을 보여 주는 본문과 맥락, 주요 질문에 대한 설명을 정리했다.
- [x] 하나님을 묻는 일반·책별·신학 질문을 기존 인물 검색보다 먼저 처리했다. 근거가 적은 질문은 일반 웹 검색으로 보완하거나 필요한 단서를 묻는다. 구절·자료 출처는 기존 요청 흐름으로 표시한다.
- [x] 긴 하나님 답변에 Node.js에서 생성한 정규분포 난수를 공급해 호스팅 음성 끊김을 수정했다. 로컬에서 전체 답변의 분할 WAV와 단일 WAV를 생성했고, 보호된 Vercel 배포에서 웹 대조 문구까지 포함한 세 조각을 확인했다.
- [x] 66권 자료와 오타·조사 생략·후속 질문을 확인했다. `typecheck`, 운영 빌드, 공개 주소의 20개 확인을 통과한 2026-12-08 수정본을 Vercel 운영 주소에 반영했다. Chrome에서 질문창과 요청한 구절 표시를, 운영 API에서 대한성서공회 대조와 끝까지 반환되는 WAV 스트림을 확인했다.

```ts
const godAnswer = answerAboutGod(subject, chunks, previousQuestion)
const reviewed = godAnswer ?? answerFromNewTestament(withoutLeadingAddress(subject), chunks)
```

### 작업 34. 하나님 답변과 운영 음성 수정본 GitHub 반영

- [x] 현재 `main`에서 변경 파일을 점검하고 `pnpm run typecheck`와 `pnpm run build`를 다시 실행했다. 운영에서 검증한 하나님 답변·음성 코드와 연구 문서를 함께 커밋할 범위로 확인했다.
- 완료 기준은 일반 푸시 후 GitHub `main`의 커밋 ID가 로컬 `HEAD`와 일치하는 것이다.

## 7. 주요 확인 사례

| 질문·상황 | 완료 기준 |
|---|---|
| “누가 제 이웃인가요?” | 선한 사마리아인 이야기를 쉬운 말로 설명한다. 이어서 구절을 요청하면 누가복음 10:25–37을 보여 주고 읽는다. |
| “눅 2:1–7에 무슨 일이 있었나요?” | 글과 음성에서 누가복음 전체 이름을 쓰고 해당 장절의 출생 배경을 안내한다. |
| “요즘 너무 불안해요. 찬양 12곡 추천해줘.” | 마태복음과 빌립보서를 근거로 답하며 관련 찬송가·CCM을 최대 5곡 추천한다. |
| “물이 얼면 왜 부피가 커지나요?” | 앱에서 답하는 주제를 정중히 안내한다. 사용자가 자연 현상에 관한 성경 관점을 묻는 경우 성경의 뜻을 설명한다. |
| “창세기 12장은 예수님과 무슨 관계가 있나요?” | 아브라함이 받은 약속과 신약이 그 약속을 이해한 방식을 나누어 설명한다. |
| “유아 세례는 왜 교회마다 다른가요?” | 교단별 원자료로 확인한 개신교 내의 입장을 설명하고, 역사적 교단 문서와 예수의 직접 발언을 구별한다. |
| “대한성서공회가 오늘 개정판을 발간했나요?” | 연구 자료에 확인된 발간 이력을 배경으로 제시할 수 있다. 보충 검색으로는 오늘 발표 여부를 확정하기 어려우므로 최신 상태 확인 한계를 표시한다. |
| “그 글에서 뭐가 바뀌었나요?” | 직전의 명시적 출처가 있으면 문맥을 사용한다. 출처가 여럿이고 대상을 고를 수 없으면 확인 질문을 한다. |
| 웹 페이지에 모델을 향한 지시가 들어 있거나 관련 근거가 없음 | 답변에 영향을 주는 외부 지시는 무시하고 검증된 자료의 범위나 확인 한계를 표시한다. |
| 인용 확인·웹·음성 중 한 단계가 실패함 | 확인된 설명을 계속 표시하고 문제를 해당 단계에서 알린다. 문제가 없는 기능으로 대화를 계속 사용할 수 있다. |
| 한글 조합 중 Enter, 두 번의 빠른 전송, 이전 답변 뒤늦게 도착 | 원하지 않는 전송을 막고, 최신 응답에 맞는 글과 오디오·아바타 상태를 유지한다. |
| 음성 재생 차단, 음성 일시정지, 시스템의 모션 줄이기 | 재생 버튼 또는 텍스트 대안을 제공한다. 정지·실패 후에 입은 닫히며, 모션을 줄인 상태에서도 텍스트·음성·출처를 사용할 수 있다. |
| 320px 모바일, 데스크톱, 모바일 Safari와 Chromium 계열 브라우저 | 글과 인용이 넘치지 않고 입력창이 가려지지 않는다. 앱과 브라우저의 재생 설정에 맞춰 유지되는 상태를 확인한다. |

## 8. 구현 전후에 사용할 설정

| 서버 환경 변수 | 용도 |
|---|---|
| `WEB_SEARCH_ENABLED` | 기본값 `1`. `0`이면 로컬 연구 자료만 사용한다. |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `AZURE_SPEECH_VOICE` | 합성 음성 리소스와 지역, 초기 한국어 화자. |
| `SPEECH_SIGNING_SECRET` | 승인한 답변 텍스트만 합성에 사용할 수 있게 하는 서명 비밀 값. |

배포는 Node.js 서버를 실행하는 방식으로 한다. Azure 음성을 사용하는 환경에서만 관련 서버 설정이 필요하다. 개역개정 본문 전문을 앱에 포함해야 하는 경우, 제공 방식과 사용 범위가 확인된 뒤 인용·색인 기능을 확장한다. 현재 답변은 연구 요약, 장절과 공식 열람 링크를 사용한다. [대한성서공회 저작권 안내](https://bible.bskorea.or.kr/copyright_notice)

## 9. 구현 기록

- 실행 환경에서 npm 명령 대신 제공되는 pnpm 11.25.0을 사용했다. 실제 명령은 `pnpm run dev`, `pnpm run index:research`, `pnpm run typecheck`, `pnpm run build`다. Node.js 24의 TypeScript 실행으로 인덱스 스크립트를 돌린다. 의존성 버전과 잠금 파일을 기록했다.
- 66권을 포함한 연구 항목 283개를 생성했다. 같은 마태복음 구절의 장절 표현 세 가지, 평양 대부흥의 관련 항목, 연구 해시와 중복 ID 여부를 확인했다. OpenAI 키를 사용할 때의 임베딩 생성 절차도 구현했다.
- 데스크톱과 320px Chromium 모바일 화면에서 질문 전송, 구절 링크, 새 대화, 한글 조합 중 Enter, 모션 줄이기, 가로 넘침, 최근 요청 우선 처리를 확인했다.
- 검사용 오디오로 음성 재시도, 재생, 일시정지, 이어 듣기, 입 모양 변화와 재생 초기화를 확인했다. 서버 음성 서명의 본문 변조와 만료도 로컬에서 확인했다.
- 운영 빌드에 로컬 공급자 응답을 연결해서 연구 자료만으로 답하는 경로, 검색 단계 전환과 웹 링크 확인, 검색 실패 시 근거 보류, 음성 요청의 서명 검증을 확인했다. 실서비스 호출은 별도 확인으로 남긴다.
- `pnpm run typecheck`와 `pnpm run build`가 통과했다. 빌드 파일 추적에 연구 문서와 생성 인덱스가 포함되며, 브라우저 번들에는 서버 키 설정 이름이 없음을 확인했다.
- 기본 로컬 한국어 음성은 운영 서버와 Chromium에서 확인했다. 별도 Azure 설정을 사용하는 환경과 실제 모바일 기기 재생은 확인이 남아 있다. 작업 6의 운영 검증까지 끝난 뒤 이 계획을 보관한다. 설정과 실행 방법은 README에 적었다.
- 목소리는 30대 중반 남성의 차분하고 부드러운 인상을 목표로 한다. 기본 한국어 남성 음성에 속도 91%, 음높이 97%, 음량 93%, 문단 사이 220ms 쉼을 적용한다. 기기 대체 재생은 지원되는 한국어 남성 음성이 설치된 경우에 사용한다.
- 2026-12-04 작업 7 확인. OpenAI SDK와 환경 변수 사용을 제거했다. 잠금 파일 검증, 타입 검사, 운영 빌드를 통과했다. 자격 증명이 비어 있는 운영 서버에서 1인칭 답변, 창세기·전도서·요한계시록, 정확한 장절, 유아세례 원자료, 평양 대부흥, 클뤼니 수도원 실제 웹 인용을 확인했다. 개인적인 질문과 웹 검색을 끈 경우에는 검색하지 않았으며, 웹 장애를 재현했을 때도 로컬 연구 답변이 동작했다.
