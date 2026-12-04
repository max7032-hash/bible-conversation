# 예수님과 대화

모바일과 PC에서 성경을 바탕으로 대화하는 한국어 웹앱입니다. 기본 자료는 [research.md](research.md)에 정리한 개신교 66권, 예수님의 생애와 가르침, 세계·한국 교회사입니다. 본문의 장절을 클릭하면 대한성서공회의 개역개정 열람 페이지가 열립니다.

## 로컬에서 실행

Node.js 24와 pnpm 11.25.0이 필요합니다.

```powershell
pnpm install --frozen-lockfile
pnpm run dev
```

터미널의 로컬 주소(기본값 `http://localhost:3000`)를 엽니다. 개발과 운영 모두 API 키 없이 실행됩니다. 예수님의 가르침에 관한 주요 질문에는 장절에 근거한 1인칭 재구성 답변을 봅니다. 그 밖의 질문은 로컬 연구 문서에서 장절과 키워드로 찾아 근거를 보여 줍니다. 공개 주제의 근거가 부족하면 한국어 위키백과에서 관련 항목을 보충합니다.

운영 모드로 실행할 때는 다음 명령을 사용합니다.

```powershell
pnpm run typecheck
pnpm run build
pnpm run start
```

빌드하면 `.generated/research-index.json`에 연구 인덱스가 생성됩니다. 연구 문서를 바꾸면 `pnpm run index:research`로 미리 갱신할 수 있습니다. 서버에는 `research.md`를 포함합니다.

### 자연어 질문과 웹 답변

Windows x64에서는 다음 명령으로 로컬 질문 모델을 한 번 설치할 수 있습니다.

```powershell
.\scripts\setup-assistant.ps1
```

이 명령은 llama.cpp 실행기와 약 1.28GB의 Qwen3 모델을 `.generated/assistant/`에 내려받으며 SHA-256을 확인합니다. 앱은 필요한 순간 같은 PC의 모델을 시작해 질문과 찾은 자료를 한국어 설명으로 정리합니다. 일반 웹 검색과 위키백과 검색은 인터넷을 사용합니다. 개인적인 내용은 외부 검색에서 제외되며 모델에 외부 API 키가 필요하지 않습니다. 모델을 사용할 수 없는 경우 성경·연구 자료와 확인한 웹 검색 결과를 계속 표시합니다. [Qwen3 로컬 실행](https://github.com/QwenLM/Qwen3/blob/main/docs/source/run_locally/llama.cpp.md), [DuckDuckGo HTML 검색](https://duckduckgo.com/duckduckgo-help-pages/features/non-javascript/)

## 웹 검색과 음성 설정

한국어 남성 음성을 이 서버에서 합성하려면 Python 3.12 이상을 준비하고 프로젝트 폴더에서 다음 명령을 한 번 실행합니다.

```powershell
python scripts/setup-speech.py
```

이 명령은 약 400MB의 Supertonic 3 모델과 실행 환경을 `.generated/speech/`에 설치합니다. 설치 후에는 음성 합성용 API 키나 외부 연결 없이 한국어 답변을 읽습니다. 기본 목소리는 남성 프리셋 M1을 조금 느리게 재생해 30대 중반의 차분하고 부드러운 인상을 목표로 합니다. [Supertonic 모델과 라이선스](https://huggingface.co/supertone-oss-archive/supertonic-3)

다른 설정을 바꾸려면 `.env.example`을 `.env.local`로 복사합니다.

| 변수 | 용도 |
|---|---|
| `WEB_SEARCH_ENABLED` | 기본값 `1`. `0`으로 설정하면 로컬 연구 자료만 사용합니다. |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | 로컬 엔진을 설치하지 않은 서버에서 선택적으로 사용하는 Azure Speech 리소스 |
| `AZURE_SPEECH_VOICE` | Azure 기본 한국어 남성 화자 `ko-KR-InJoonNeural`. |
| `SPEECH_SIGNING_SECRET` | 승인된 본문만 합성하도록 서명하는 32자 이상의 서버 비밀 값. 로컬 음성 설치는 별도 서명 값을 자동으로 만든다. |
| `APP_ORIGIN` | 역방향 프록시 뒤에서 운영할 경우 외부 사용자가 접속하는 주소. 예를 들어 `https://example.com`을 지정합니다. |

서명 비밀을 만들 때 사용할 수 있는 로컬 명령입니다.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## 사용 중 동작

- 연구 자료로 답하기 어려운 인물·교리·사건·장절은 핵심 검색어를 뽑아 한국어 위키백과에서 확인합니다. 비교 질문은 각 대상을 찾아 설명을 나란히 표시합니다. 답변 문장과 출처 링크를 함께 보여 주며, 최신 발표나 장절별 해설을 확인하기 어려우면 확인 범위를 안내합니다. 위키백과에서 가져온 문장은 연결된 문서의 라이선스를 따릅니다. [MediaWiki 검색](https://www.mediawiki.org/wiki/API:Search), [문서 도입부 추출](https://www.mediawiki.org/wiki/Extension:TextExtracts#API)
- 개역개정 전문 사용 권한이 확인되기 전에는 요약과 공식 장절 링크를 사용합니다. [대한성서공회 저작권 안내](https://bible.bskorea.or.kr/copyright_notice)
- 답변 본문과 출처가 표시된 뒤 음성이 재생됩니다. **음성** 스위치로 자동 재생을 끌 수 있습니다. 브라우저에서 자동 재생을 제한하면 **음성 재시도** 버튼을 누릅니다.
- 같은 답변의 서버 음성은 브라우저에서 일시정지하고 다시 들을 수 있습니다. 서버 음성이 설치되지 않은 경우 브라우저에서 지원되는 한국어 남성 기기 음성을 사용할 수 있습니다.
- **모션** 스위치 또는 운영체제의 모션 줄이기를 사용하면 아바타를 정지 이미지로 볼 수 있습니다. 음성과 본문은 계속 사용할 수 있습니다.

## 운영 전 확인

Azure 음성을 활성화하면 공급자 사용량 요금이 적용될 수 있습니다. 현재 한 서버 프로세스에서 분당 채팅 25회, 음성 40회를 제한합니다. 질문과 답변 기록은 앱의 데이터베이스에 저장하지 않습니다.

## 아바타 자산

[기본 캐릭터](public/avatar/portrait.webp)와 [표정 레이어](public/avatar/mouth.webp)는 내장 ImageGen으로 제작한 오리지널 이미지입니다. 768×960 WebP로 저장하고, 표정 이미지에서 눈과 입 부분을 각각 표시합니다.

- 기본 캐릭터는 갈릴리 시대의 예수님을 정면에서 본 2D 손그림 이미지로 제작했다. 따뜻한 옅은 황토색 배경, 갈색 머리와 수염, 리넨 옷과 적갈색 겉옷을 적용했다.
- 표정 이미지는 구도와 조명을 고정하고, 눈을 살짝 감고 입을 작게 벌린 동작을 요청해 제작했다.

