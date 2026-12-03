# 예수님과 대화

모바일과 PC에서 성경을 바탕으로 대화하는 한국어 웹앱입니다. 기본 자료는 [research.md](research.md)에 정리한 개신교 66권, 예수님의 생애와 가르침, 세계·한국 교회사입니다. 본문의 장절을 클릭하면 대한성서공회의 개역개정 열람 페이지가 열립니다.

## 로컬에서 실행

Node.js 24와 pnpm 11.25.0이 필요합니다.

```powershell
pnpm install --frozen-lockfile
pnpm run index:research
pnpm run dev
```

터미널의 로컬 주소(기본값 `http://localhost:3000`)를 엽니다. OpenAI 키가 없는 개발 모드는 미리보기입니다. “누가 제 이웃인가요?”와 같은 예시 질문에는 정해진 재구성 답변을 보여 주고, 그 밖의 질문은 일부 키워드·장절로 연구 보고서에서 관련 내용을 찾습니다. 웹 검색과 모델 생성은 실제 연결 모드에서 동작합니다. 지원되는 한국어 남성 로컬 음성이 기기에 설치되어 있으면 미리보기에서도 읽어 줍니다.

## 실제 AI 답변, 웹 검색과 음성 연결

`.env.example`을 `.env.local`로 복사한 뒤 서버 설정을 입력합니다. 키와 서명 비밀은 서버 설정에만 넣습니다.

| 변수 | 용도 |
|---|---|
| `OPENAI_API_KEY` | 연구 근거 판정, 답변, 의미 검색, 연구 자료가 부족한 질문의 웹 검색 |
| `OPENAI_MODEL` | 기본 `gpt-5.4-mini`. Responses의 구조화 출력과 웹 검색을 지원하고 계정에서 이용 가능한 모델을 사용합니다. |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | 서버 음성 합성용 Azure Speech 리소스 |
| `AZURE_SPEECH_VOICE` | 기본 `ko-KR-InJoonNeural`. 30대 중반 남성이 차분하고 부드럽게 이야기하는 인상을 목표로, 조금 느린 속도와 낮은 음높이로 낭독합니다. 리소스 지역의 한국어 음성 지원을 확인합니다. |
| `SPEECH_SIGNING_SECRET` | 승인된 본문만 음성으로 합성하기 위한 32자 이상의 서버 비밀 값 |
| `APP_ORIGIN` | 역방향 프록시 뒤에서 운영할 경우 외부 사용자가 접속하는 주소. 예를 들어 `https://example.com`을 지정합니다. |

서명 비밀을 만들 때 사용할 수 있는 로컬 명령입니다.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

키를 추가하거나 연구 문서를 변경했다면 개발 서버를 다시 시작하기 전에 인덱스를 생성합니다.

```powershell
pnpm run index:research
pnpm run typecheck
pnpm run build
pnpm run start
```

생성된 인덱스는 `.generated/research-index.json`에 있습니다. 문서의 해시로 생성 시점을 검증합니다. OpenAI 키가 있으면 키워드와 의미 검색을 조합하고, 의미 검색이 일시 중단되면 장절과 키워드로 후보를 찾습니다. 배포 시 Node.js 서버가 연구 문서와 해당 인덱스를 읽을 수 있게 포함합니다. 운영 모드의 실시간 답변에는 OpenAI 키가 필요합니다.

## 사용 중 동작

- 연구 자료로 핵심 질문에 답할 수 있으면 웹 도구를 호출하지 않습니다. 자료가 부족하거나 최신 확인이 필요하면 공개 검색어만 보내고, 결과에서 확인된 인용 링크를 문단에 붙입니다.
- 개역개정 전문 사용 권한이 확인되기 전에는 요약과 공식 장절 링크를 사용합니다. [대한성서공회 저작권 안내](https://bible.bskorea.or.kr/copyright_notice)
- 답변 본문과 출처가 먼저 표시됩니다. 답변에서 **음성으로 듣기**를 눌러 재생하며, **음성** 스위치는 이후 답변의 자동 재생을 켭니다. 브라우저에서 자동 재생이 제한되면 재생 버튼을 누릅니다.
- Azure로 합성한 음성은 브라우저에서 같은 답변의 일시정지와 다시 듣기에 재사용합니다. Azure가 설정되지 않은 경우 지원되는 한국어 남성 로컬 음성이 설치돼 있으면 기기 음성을 사용합니다. 기기 음성의 모션은 단어 경계 이벤트에 따라 달라집니다.
- **모션** 스위치 또는 운영체제의 모션 줄이기를 사용하면 아바타를 정지 이미지로 볼 수 있습니다. 음성과 본문은 계속 사용할 수 있습니다.

## 운영 전 확인

모델 답변, 검색, 임베딩, Azure 음성에는 공급자 사용량 요금이 적용될 수 있습니다. 현재 한 서버 프로세스에서 분당 채팅 25회, 음성 40회를 제한합니다. 공개 운영에서는 배포 환경에서 사용자별 사용량 및 비용 한도를 설정하세요. 질문과 답변 기록은 앱의 데이터베이스에 저장하지 않습니다. 외부 API의 데이터 처리 조건과 실제 사용하는 서비스 설정은 운영 전에 확인하세요.

## 아바타 자산

[기본 초상](public/avatar/portrait.webp)과 [말하기 레이어](public/avatar/mouth.webp)는 내장 ImageGen으로 제작한 오리지널 이미지입니다. 768×960 WebP로 저장하고 말하기 이미지의 입 주변만 레이어로 표시합니다. 역사적 인물의 실제 외형이나 녹음으로 제시하지 않습니다.

- 기본 초상 생성 프롬프트 — “Original respectful fine-art cinematic digital portrait of Jesus of Nazareth as a first-century Galilean Jewish man in his early thirties. Mid-chest up, almost straight-on angle, calm kind expression, closed relaxed lips, olive-brown skin, rough linen and warm sepia clay mantle, Rembrandt-style amber light, dark umber stone backdrop, portrait 4:5, one person, no text or celebrity likeness.”
- 말하기 이미지 편집 프롬프트 — “Use the input as the closed-lip frame. Keep the same crop, face, identity, light, garment and background. Change only the lips and immediately adjacent lower lip so the lips open slightly at the center, as if saying a quiet Korean vowel.”

