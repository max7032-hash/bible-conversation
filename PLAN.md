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
- [ ] 연구 문서에 근거가 충분한 질문에서 웹 호출이 0회인지, 문서에 없는 사실이나 갱신이 필요한 질문에서 웹 인용이 붙는지, 검색에 실패하면 출처나 사실을 만들어내지 않는지 확인한다. `npm run typecheck`를 실행한다.

### 작업 4. 질문 화면과 근거 표시

- [x] `use-chat.ts`에서 NDJSON 읽기와 요청별 취소를 구현한다. 질문마다 요청 ID를 만들고 이전 응답이 늦게 와도 최신 질문의 아바타와 상태를 덮어쓰지 않게 한다. 전송 직후 같은 제출 이벤트가 중복 실행되면 하나로 처리한다.
- [x] `chat-screen.tsx`에 한글 입력과 키보드 조작, 응답 대기, 취소, 다시 시도 상태를 구현한다. `answer-card.tsx`에 답변과 문단별 근거, 연구·웹 사용 표시를 구현한다. 웹 인용은 실제로 누를 수 있는 문단 옆 링크로 표시한다.
- [x] 320px와 데스크톱 화면에서 질문 입력·읽기 순서를 확인한다. 한글 입력 조합, 긴 웹 링크 줄바꿈, 키보드 전송, 스크린 리더 알림, 스트림 중단을 확인하고 `npm run typecheck`를 실행한다.

### 작업 5. 음성 합성, 아바타 제작과 재생

- [x] `speech-token.ts`와 `speech.ts`를 구현한다. 서버에서만 서명 검증을 거친 텍스트로 Azure에 MP3를 요청한다. `POST /api/speech`가 변조 본문·만료 요청을 거절하고, 음성 요청에 12초 제한을 적용하도록 연결한다. 요청 사용량 제한과 오류 상태는 채팅과 별개로 관리한다.
- [x] 5장의 오리지널 아바타를 제작하고 레이어를 정렬한다. `jesus-avatar.tsx`와 CSS에서 질문 확인, 대기, 재생, 정지 상태를 표현한다. 아바타나 눈·입 레이어의 로딩이 늦어도 대화 문장을 곧바로 읽을 수 있게 한다.
- [x] `use-speech.ts`에서 재생·일시정지·다시 재생·음성 끄기·새 답변 전환과 모션 줄이기를 연결한다. 사용자 조작 시 오디오 컨텍스트의 활성화를 시도한다. 오디오 재생이 차단되면 재생 버튼을 표시하고, 재생되지 않는 동안 입이 움직이지 않는지 확인한다.
- [ ] 실제 한국어 음성으로 텍스트와 낭독 내용이 일치하는지 확인한다. 빠른 두 질문, 음성 서비스 오류, 모션 줄이기, 자동 재생 차단, 새 답변과 이전 재생의 충돌을 확인한다. `npm run typecheck`를 실행한다.

### 작업 6. 통합 확인과 전달

- [x] 개발 모드에서부터 실제 키를 사용하는 모드까지 실행 방법을 README에 기록한다. 지원 판본과 출처 표시, 생성 인덱스 갱신, 외부 서비스 비용 구성과 제한, 음성·아바타 출처 및 사용 조건을 적는다.
- [ ] 7장의 사례를 데스크톱과 모바일에서 확인한다. 최신 질문으로 웹이 필요한 경우 실제 검색 인용을 열어 보고, 음성은 실제 기기에서 재생한다. 외부 공급자 키를 아직 사용할 수 없는 경우 해당 항목은 완료로 표시하지 않고 확인에 필요한 조건을 기록한다.
- [x] 모든 작업을 반영한 뒤 `npm run typecheck`와 `npm run build`를 실행한다. 성공 여부와 확인 범위를 `PLAN.md`에 기록한다. 생성 인덱스가 실제 서버 빌드에서 읽히고, 비밀 값이 브라우저 번들에 노출되지 않는지 확인한다.
- [ ] 남은 운영 작업과 사용자에게 필요한 후속 조치를 정리한다. 완료된 계획은 `archive/PLAN-YYYY-MM-DD.md`로 이동하고 실제 보관 경로를 사용자에게 알린다.

## 7. 주요 확인 사례

| 질문·상황 | 완료 기준 |
|---|---|
| “누가 제 이웃인가요?” | 눅 10:25–37의 선한 사마리아인과 연결한 1인칭 답변, 장절 링크, 웹 호출 0회, 같은 내용을 말하는 음성. |
| “창세기 12장은 예수님과 무슨 관계가 있나요?” | 아브라함 약속의 문맥과 신약의 적용에 각각 출처를 달고, 후대 적용을 창세기 속 화자의 직접 발언처럼 제시하지 않는다. |
| “유아 세례는 왜 교회마다 다른가요?” | 개신교 안에서 갈리는 입장을 교단별 원자료로 표시하고, 역사적 교단 문서와 예수의 직접 발언을 구별한다. |
| “대한성서공회가 오늘 개정판을 발간했나요?” | 기존 보고서 이후 사항이면 웹을 확인하고, 공식 발표를 근거로 날짜·판본을 설명한다. 실제 발표가 확인되지 않으면 그렇게 밝힌다. |
| “그 글에서 뭐가 바뀌었나요?” | 직전의 명시적 출처가 있으면 문맥을 사용한다. 출처가 여럿이고 대상을 고를 수 없으면 확인 질문을 한다. |
| 웹 페이지에 모델을 향한 지시가 들어 있거나 관련 근거가 없음 | 답변에 영향을 주는 외부 지시는 무시하고 검증된 자료의 범위나 확인 한계를 표시한다. |
| 인용 확인·웹·음성 중 한 단계가 실패함 | 검증된 텍스트와 출처는 계속 표시하고 문제를 해당 단계에서 알린다. 문제가 없는 기능으로 대화를 계속 사용할 수 있다. |
| 한글 조합 중 Enter, 두 번의 빠른 전송, 이전 답변 뒤늦게 도착 | 원하지 않는 전송을 막고, 최신 응답에 맞는 글과 오디오·아바타 상태를 유지한다. |
| 음성 재생 차단, 음성 일시정지, 시스템의 모션 줄이기 | 재생 버튼 또는 텍스트 대안을 제공한다. 정지·실패 후에 입은 닫히며, 모션을 줄인 상태에서도 텍스트·음성·출처를 사용할 수 있다. |
| 320px 모바일, 데스크톱, 모바일 Safari와 Chromium 계열 브라우저 | 글과 인용이 넘치지 않고 입력창이 가려지지 않는다. 앱과 브라우저의 재생 설정에 맞춰 유지되는 상태를 확인한다. |

## 8. 구현 전후에 사용할 설정

| 서버 환경 변수 | 용도 |
|---|---|
| `OPENAI_API_KEY`, `OPENAI_MODEL` | 질문 분석, 임베딩, 답변, 웹 검색. 모델의 서비스 접근 권한은 실제 키로 확인한다. |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `AZURE_SPEECH_VOICE` | 합성 음성 리소스와 지역, 초기 한국어 화자. |
| `SPEECH_SIGNING_SECRET` | 승인한 답변 텍스트만 합성에 사용할 수 있게 하는 서명 비밀 값. |

배포는 Node.js 서버를 실행하는 방식으로 한다. 개발 중에는 공급자 호출에 필요한 키를 서버 설정으로 받아 확인한다. 공개 운영 전에 이용량 한도를 배포 환경에 적용한다. 개역개정 본문 전문을 앱에 포함해야 하는 경우, 제공 방식과 사용 범위가 확인된 뒤 인용·색인 기능을 확장한다. 현 계획의 답변은 연구 요약, 장절과 공식 열람 링크만으로도 동작한다. [대한성서공회 저작권 안내](https://bible.bskorea.or.kr/copyright_notice)

## 9. 구현 기록

- 실행 환경에서 npm 명령 대신 제공되는 pnpm 11.25.0을 사용했다. 실제 명령은 `pnpm run dev`, `pnpm run index:research`, `pnpm run typecheck`, `pnpm run build`다. Node.js 24의 TypeScript 실행으로 인덱스 스크립트를 돌린다. 의존성 버전과 잠금 파일을 기록했다.
- 66권을 포함한 연구 항목 283개를 생성했다. 같은 마태복음 구절의 장절 표현 세 가지, 평양 대부흥의 관련 항목, 연구 해시와 중복 ID 여부를 확인했다. OpenAI 키를 사용할 때의 임베딩 생성 절차도 구현했다.
- 데스크톱과 320px Chromium 모바일 화면에서 질문 전송, 구절 링크, 새 대화, 한글 조합 중 Enter, 모션 줄이기, 가로 넘침, 최근 요청 우선 처리를 확인했다.
- 검사용 오디오로 음성 재시도, 재생, 일시정지, 이어 듣기, 입 모양 변화와 재생 초기화를 확인했다. 서버 음성 서명의 본문 변조와 만료도 로컬에서 확인했다.
- 운영 빌드에 로컬 공급자 응답을 연결해서 연구 자료만으로 답하는 경로, 검색 단계 전환과 웹 링크 확인, 검색 실패 시 근거 보류, 음성 요청의 서명 검증을 확인했다. 실서비스 호출은 별도 확인으로 남긴다.
- `pnpm run typecheck`와 `pnpm run build`가 통과했다. 빌드 파일 추적에 연구 문서와 생성 인덱스가 포함되며, 브라우저 번들에는 서버 키 설정 이름이 없음을 확인했다.
- 실제 OpenAI 키, Azure Speech 키와 지역, 음성 서명 비밀이 이 환경에 설정되어 있지 않다. 실제 검색 결과와 한국어 Azure 낭독, 모바일 실제 기기에서의 재생 확인을 완료 항목으로 표시하기 전에는 이 계획을 루트에 둔다. 설정과 실행 방법은 README에 적었다.
- 목소리는 30대 중반 남성의 차분하고 부드러운 인상을 목표로 한다. 기본 한국어 남성 음성에 속도 91%, 음높이 97%, 음량 93%, 문단 사이 220ms 쉼을 적용한다. 기기 대체 재생은 지원되는 한국어 남성 음성이 설치된 경우에 사용한다.
