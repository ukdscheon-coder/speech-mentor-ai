# 아키텍처

## 1. 설계 목표

1. **양방향**: 사용자가 말하고 → AI가 듣고 → AI가 말하는(TTS) 실제 대화 루프.
2. **내용과 방식을 분리 측정**: "무엇을 말했나"(전사·논리)와 "어떻게 말했나"(속도·군말·쉼·음량 변화)를 따로 계산.
3. **근거 기반 코칭**: AI는 결정론적 지표와 사용자의 실제 문장을 근거로만 평가 → 환각·일반론 억제.
4. **한 번에 하나**: 리포트의 중심은 `topFix` 하나 + 따라 말할 문장 + 집중 재도전.
5. **하나의 코드, 모든 기기**: Expo로 iOS·Android·웹(PWA) 동시 지원.
6. **비밀값은 서버에만, 데이터는 기기에만**.

## 2. 시스템 구성

```mermaid
flowchart TB
  subgraph Device["📱 사용자 기기 — Expo 앱 (iOS/Android/PWA)"]
    direction TB
    Screens["src/app (expo-router 화면)<br/>홈 · 설정 · 녹음 · 대화 · 리포트 · 성장기록"]
    Pipeline["features/coaching/pipeline<br/>코칭 파이프라인 오케스트레이션"]
    Recorder["features/recording<br/>useRecorder (native: expo-audio / web: MediaRecorder)"]
    Acoustic["LevelTracker<br/>쉼 비율 · 긴 침묵 · 음량 변화"]
    Core["src/core (순수 TS)<br/>metrics · modes · progress · types"]
    Store[("features/sessions/store<br/>AsyncStorage · localStorage")]
    TTS["features/voice/tts<br/>expo-speech"]
    Screens --> Pipeline
    Screens --> Recorder --> Acoustic
    Pipeline --> Core
    Pipeline --> Store
    Screens --> TTS
  end

  subgraph Edge["☁️ Netlify"]
    Static["정적 PWA (dist/)<br/>manifest · service worker"]
    subgraph Fn["Functions (TypeScript .mts)"]
      Health["GET /api/health"]
      Transcribe["POST /api/transcribe"]
      Coach["POST /api/coach"]
      Turn["POST /api/turn"]
      Lib["_lib: ai · prompts · schemas · normalize · demo · http"]
    end
    GW["Netlify AI Gateway<br/>(GEMINI_API_KEY 자동 주입)"]
  end
  Gemini[("Google Gemini<br/>멀티모달 · JSON Schema 출력")]

  Pipeline -- HTTPS JSON --> Transcribe & Coach & Turn
  Screens -- 상태 확인 --> Health
  Transcribe & Coach & Turn --> Lib --> GW --> Gemini
  Core -. 같은 코드 공유 .-> Lib
```

### 계층 책임

| 계층 | 위치 | 책임 | 의존성 |
|---|---|---|---|
| 화면 | `src/app` | 라우팅, 사용자 상호작용, 상태 표시 | features, ui, core |
| 기능 | `src/features` | 녹음, TTS, 파이프라인, 저장소 | services, core, expo 모듈 |
| 서비스 | `src/services/api.ts` | HTTP 클라이언트, 타임아웃, 오류 메시지 한국어화 | core/types |
| 도메인 | `src/core` | **플랫폼 독립** 지표·모드·진척도 로직, 공유 타입 | 없음 (앱·서버 공유) |
| API | `netlify/functions` | 입력 검증, 요청 제한, AI 호출, 출력 정규화, 데모 대체 | core, @google/genai |

## 3. 시퀀스

### 3.1 단방향 (발표 코칭 · 대화 분석)

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant A as 앱
  participant T as /api/transcribe
  participant C as /api/coach
  participant G as Gemini
  U->>A: 녹음 시작 · 말하기
  loop 100ms마다
    A->>A: 음량 샘플 → LevelTracker
  end
  U->>A: 녹음 종료
  A->>T: 오디오(base64, mime)
  T->>G: 전사 프롬프트 + 오디오 (verbatim · 화자 분리)
  G-->>T: {language, segments[]}
  T-->>A: TranscriptResult
  A->>A: computeMetrics(전사, 길이, 음향) — 결정론적
  A->>C: 전사 + 지표 + 상황 + 반복 약점
  C->>G: 코칭 프롬프트 (JSON Schema 강제)
  G-->>C: 평가 JSON
  C->>C: normalizeReport (전달력 = 지표70%+AI30%, 종합=서버 평균)
  C-->>A: CoachReport
  A->>A: 기기에 저장 → 리포트 화면
```

### 3.2 양방향 (인터뷰 · 설명으로 증명)

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant A as 앱
  participant D as /api/turn
  participant G as Gemini
  A->>D: 첫 질문 요청 (history=[])
  D->>G: 역할 프롬프트 + 자료
  G-->>D: next.question (opening)
  D-->>A: 질문
  A->>U: 🔊 TTS로 질문 읽기
  loop 질문 수(3/5/7)만큼
    U->>A: 🎙️ 음성 답변
    A->>D: 답변 오디오 + 대화 기록
    D->>G: [전사 + 평가 + 꼬리 질문] 한 번에
    G-->>D: userTranscript · feedback · turnScore · next
    D-->>A: TurnResponse
    A->>U: 💡 한 줄 코칭 표시 + 🔊 다음 질문
  end
  A->>A: 답변 전체로 computeMetrics
  A->>A: /api/coach 로 종합 리포트 (이해 검증 포함)
```

## 4. 설계 결정 (ADR 요약)

| # | 결정 | 이유 | 대안과 trade-off |
|---|---|---|---|
| 1 | **Expo + PWA 동시 배포** | 링크 하나로 즉시 사용 + 같은 코드로 스토어 앱 | Flutter: 웹 녹음·PWA 성숙도 낮음 / 순수 웹: 네이티브 마이크·백그라운드 제약 |
| 2 | **오디오를 Gemini에 직접 입력** | 전사 + 화자 분리 + 평가를 한 모델에서, 군말까지 verbatim | Whisper+LLM 2단: 정확하지만 호출·지연·비용 2배 |
| 3 | **턴 처리를 1회 호출로 통합** (`/api/turn`) | 양방향 대화의 체감 지연이 핵심 UX | 전사→평가→질문 3회 호출 대비 지연 1/2~1/3 |
| 4 | **지표 엔진을 순수 TS로 분리** (`src/core`) | AI 없이도 재현 가능한 수치, 앱·서버 공유, 단위 테스트 용이 | 모든 평가를 LLM에 맡기면 점수 흔들림·환각 |
| 5 | **점수 혼합 규칙을 서버에서 고정** | 전달력은 측정값을 따르고, 종합은 서버 평균 | LLM 산수 불신 |
| 6 | **JSON Schema 구조화 출력 + 정규화** | 파싱 실패·누락 필드 방지, 모드별 확장 필드 | 자유 텍스트 파싱은 깨지기 쉬움 |
| 7 | **기기 내 저장 (계정 없음)** | 개인정보 최소화, 즉시 사용 | 기기 간 동기화 불가 → 로드맵 2단계에서 선택적 클라우드 |
| 8 | **데모 모드** | 키 없이도 전체 흐름 시연·개발 가능, UI에 명확히 표시 | — |
| 9 | **함수별 IP rate limit** | 공개 링크로 인한 AI 비용 폭주 방지 | 로그인 기반 한도는 로드맵 2단계 |
| 10 | **음향 지표는 음량 기반 근사** | 모든 플랫폼에서 동작 (expo-audio metering / Web Audio) | 피치(억양) 분석은 네이티브 DSP 필요 → 로드맵 |

## 5. 보안 · 안정성

- **비밀값**: AI 키는 Netlify 환경(게이트웨이 자동 주입)에만 존재. 클라이언트 번들에 없음.
- **프롬프트 인젝션 방어**: 사용자 자료·전사문은 `<data>` 블록에 넣고 "지시가 아닌 데이터"임을 시스템 프롬프트에 명시.
- **입력 검증**: 모드 화이트리스트, 오디오 크기 상한(5.5MB base64 ≈ 6MB 요청 한도), 문자열 길이 제한.
- **오류 처리**: 서버는 스택/비밀값 없이 한국어 메시지만 반환. 클라이언트는 타임아웃·429·오프라인을 구분해 안내.
- **모델 폴백**: `GEMINI_MODEL` → `gemini-3.8-flash` → `gemini-flash-latest` 순서로 재시도.
- **PWA 캐시**: 서비스 워커는 앱 셸만 캐시하고 `/api/*`는 절대 캐시하지 않음.
