# 폴더 구조

```
speech-grok/
├── src/
│   ├── app/                         # 📱 화면 (expo-router: 파일 = 라우트)
│   │   ├── _layout.tsx              #   Stack 네비게이터, 다크 테마 헤더
│   │   ├── +html.tsx                #   웹 전용 HTML 셸 (PWA manifest · iOS 메타 · SW 등록)
│   │   ├── index.tsx                #   홈: AI 연결 상태, 오늘의 목표, 모드 4개, 최근 세션
│   │   ├── setup/[mode].tsx         #   세션 준비: 상황(시나리오) · 주제 · 자료 · 질문 수
│   │   ├── session/monologue.tsx    #   단방향 녹음 (발표 · 대화) → 분석 단계 표시
│   │   ├── session/dialogue.tsx     #   양방향 채팅형 대화 (TTS 질문, 음성/글 답변, 턴 피드백)
│   │   ├── report/[id].tsx          #   코칭 리포트 (topFix · 바꿔 말하기 · 이해 검증 · 측정값)
│   │   ├── history.tsx              #   성장 기록 (점수/군말 추이, 반복 패턴, 전체 세션)
│   │   └── about.tsx                #   앱 정보 · 개인정보 · 연결 상태
│   │
│   ├── core/                        # 🧩 순수 TypeScript 도메인 (앱·서버 공유, 플랫폼 의존성 0)
│   │   ├── types.ts                 #   모든 요청/응답/세션 타입
│   │   ├── modes.ts                 #   4개 모드 × 시나리오(AI 페르소나·평가 초점) × 평가 축
│   │   ├── metrics.ts               #   결정론적 지표: 속도·군말·주저·반복·문장 길이·화자 통계·전달력 점수
│   │   └── progress.ts              #   코치의 기억: 약점 감지, 반복 패턴, 오늘의 목표, 연속 일수
│   │
│   ├── features/                    # ⚙️ 기능 모듈
│   │   ├── recording/
│   │   │   ├── useRecorder.ts       #   네이티브 녹음 (expo-audio, metering)
│   │   │   ├── useRecorder.web.ts   #   웹 녹음 (MediaRecorder + AnalyserNode, 코덱 자동 선택)
│   │   │   ├── acoustics.ts         #   LevelTracker: 쉼 비율 · 긴 침묵 · 음량 변화 (적응형 임계값)
│   │   │   └── types.ts
│   │   ├── coaching/
│   │   │   ├── pipeline.ts          #   전사 → 지표 → 코칭 → 저장 오케스트레이션, 음향 병합
│   │   │   └── draft.ts             #   설정 → 세션 화면 간 초안 전달
│   │   ├── sessions/
│   │   │   ├── store.ts             #   AsyncStorage 저장소 (최대 200개, 구독)
│   │   │   └── useSessions.ts       #   React 훅
│   │   └── voice/tts.ts             #   expo-speech 래퍼 (ko-KR / en-US)
│   │
│   ├── services/api.ts              # 🌐 API 클라이언트 (웹=동일 출처, 네이티브=apiBase)
│   └── ui/                          # 🎨 디자인 시스템
│       ├── theme.ts                 #   색상 · 간격 · 점수 색
│       ├── components.tsx           #   Screen · Card · Button · Chip · Badge · ScoreCircle · ScoreBar · Stat
│       └── RecordButton.tsx         #   음량에 반응하는 링이 있는 큰 녹음 버튼
│
├── netlify/functions/               # ☁️ 서버리스 API
│   ├── health.mts                   #   GET  /api/health      AI 연결 상태
│   ├── transcribe.mts               #   POST /api/transcribe  오디오 → verbatim 전사 (+화자 분리)
│   ├── coach.mts                    #   POST /api/coach       전사+지표 → 코칭 리포트
│   ├── turn.mts                     #   POST /api/turn        양방향 1턴 (전사+평가+다음 질문)
│   ├── tsconfig.json
│   └── _lib/
│       ├── ai.ts                    #   Gemini 어댑터 (모델 폴백, JSON 출력, 타임아웃)
│       ├── prompts.ts               #   역할별 프롬프트 (전사 / 코치 / 면접관·검증관)
│       ├── schemas.ts               #   구조화 출력 JSON Schema
│       ├── normalize.ts             #   LLM 출력 → 타입 안전 결과 (점수 혼합 규칙)
│       ├── demo.ts                  #   키 없을 때 데모 응답
│       └── http.ts                  #   JSON/CORS/오류/입력 검증/rate limit
│
├── tests/metrics.test.ts            # 🧪 지표 엔진 단위 테스트 (node:test)
├── public/                          # PWA 정적 파일 (manifest, sw.js, 아이콘)
├── assets/                          # 앱 아이콘 · 스플래시 (scripts/make-icons.py 로 생성)
├── scripts/make-icons.py
├── docs/                            # 📚 설계 문서
├── app.json                         # Expo 설정 (권한, 번들 ID, apiBase, web static)
├── eas.json                         # 네이티브 빌드 프로필
└── netlify.toml                     # 빌드 · 함수 · 리다이렉트 · 보안 헤더
```

## 의존성 규칙

```mermaid
flowchart LR
  app --> features --> services --> core
  app --> ui
  features --> core
  functions["netlify/functions"] --> core
  core -.->|"의존 금지"| x[React · RN · Node API]
```

- `src/core` 는 어떤 런타임 API도 import 하지 않습니다 → 앱과 서버, 테스트가 그대로 공유.
- 플랫폼 차이는 파일 확장자(`useRecorder.ts` / `useRecorder.web.ts`)로만 분기합니다.
