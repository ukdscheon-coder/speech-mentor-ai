# Speech Grok · AI 말하기 멘토 🎙️

> **"AI가 글을 대신 써 주는 시대, 실력과 작성 여부는 '직접 말로 설명할 수 있는가'로 증명된다."**
>
> Speech Grok은 **발표 · 인터뷰 · 대화 · 지식 설명**을 *듣고* 분석해, 한 번에 하나씩 고칠 점을 알려 주는 **양방향 모바일 말하기 멘토**입니다.

- 🌐 **바로 사용 (PWA)**: <https://speech-grok.netlify.app> — 폰에서 열고 "홈 화면에 추가"
- 📱 **네이티브 앱**: 같은 코드베이스(Expo)로 iOS / Android 빌드 (`eas build`)
- 🧠 **AI**: Google Gemini (Netlify AI Gateway 자동 연결, 키 없으면 데모 모드)

---

## 1. 왜 이 앱인가 — 문제 정의

| 변화 | 결과 | Speech Grok의 답 |
|---|---|---|
| 글·코드·보고서를 AI가 생성 | 결과물만으로는 실력/작성자 판단이 어려움 | **설명으로 증명 모드** – AI 검증관이 "왜? 어떻게? 다른 방법은?"을 물으며 이해 깊이와 본인 이해 신호를 평가 |
| 평가 방식이 면접·발표·구술로 이동 | 말하는 *내용*뿐 아니라 *방식*이 중요 | 전사(무엇을) + 음향/텍스트 지표(어떻게)를 **분리 측정** |
| 일방적인 피드백은 행동으로 안 이어짐 | 긴 리포트는 읽고 끝 | **한 번에 하나(topFix)** + 따라 말할 문장 + **집중 재도전** 루프 |
| 대화는 상호작용 | 혼자 연습만으로 부족 | AI가 질문하고 **소리 내어 읽고**, 답을 듣고 **꼬리 질문**하는 실시간 양방향 대화 |

## 2. 4가지 모드

| 모드 | 방식 | AI 역할 | 핵심 산출물 |
|---|---|---|---|
| 🧠 **설명으로 증명** | 양방향 | 작성자 검증 심사위원 / 개념 검증 교수 / 중학생(파인만) / 디펜스 심사위원 | 이해 수준(표면·실무·깊음), 확인된 이해, 설명 못한 빈틈, **본인 이해 신호** |
| 🎙️ **양방향 인터뷰** | 양방향 | 실무 면접관 / 시니어 엔지니어 / 교수 / VC / English interviewer | 턴별 한 줄 코칭 + 점수, STAR·근거·자신감 종합 평가 |
| 📢 **발표 코칭** | 녹음 1회 | 임원 / 고객 / 학생 / 행사 청중 | 핵심 메시지·구조·명료성·몰입·전달력 |
| 💬 **대화 분석** | 녹음 1회 (다화자) | 퍼실리테이션 / 상담 / 협상 코치 | 화자 분리 전사, 발언 비율, 질문 수, 경청·공감, 결정적 순간 |

## 3. 핵심 사용 흐름 (코칭 루프)

```
설정(상황·주제·자료) → 말하기(녹음 / AI와 대화) → 분석(전사 + 지표 + AI 코칭)
   → 리포트(종합점수 · 지금 고칠 한 가지 · 바꿔 말하기 · 측정값)
   → 🎯 집중 재도전(전/후 비교) → 성장 기록 · 반복 패턴 → 다음 세션 "오늘의 목표"
```

## 4. 아키텍처 한눈에

```mermaid
flowchart LR
  subgraph Client["📱 Expo 앱 (iOS · Android · Web PWA)"]
    UI[화면 · expo-router] --> REC[녹음기<br/>expo-audio / MediaRecorder]
    REC --> AC[음향 지표<br/>쉼·침묵·음량 변화]
    UI --> MET[core/metrics<br/>속도·군말·주저 표현]
    UI --> TTS[expo-speech<br/>AI 질문 읽기]
    UI --> DB[(AsyncStorage<br/>기기 내 기록)]
  end
  subgraph Netlify["☁️ Netlify Functions"]
    T[/api/transcribe/]
    C[/api/coach/]
    D[/api/turn/]
    H[/api/health/]
  end
  REC -- 오디오 base64 --> T
  REC -- 답변 오디오 --> D
  MET -- 지표 + 전사 --> C
  T & C & D --> GW[Netlify AI Gateway] --> G[(Gemini)]
```

자세한 내용: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

## 5. 문서

| 문서 | 내용 |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | 시스템 구성, 시퀀스 다이어그램, 설계 결정(ADR) |
| [STRUCTURE.md](docs/STRUCTURE.md) | 폴더 구조와 파일별 역할 |
| [API.md](docs/API.md) | 서버리스 API 명세 (요청/응답 예시) |
| [METRICS.md](docs/METRICS.md) | 분석 지표 정의, 점수 산식, 기준값 |
| [PROMPTS.md](docs/PROMPTS.md) | 프롬프트 설계 원칙과 역할별 프롬프트 |
| [ROADMAP.md](docs/ROADMAP.md) | 개발 계획 · 단계별 로드맵 · KPI |
| [DEPLOY.md](docs/DEPLOY.md) | 로컬 실행, 배포, 네이티브 빌드 |

## 6. 빠른 시작

```bash
npm install
npm run web            # 웹에서 UI 개발 (API는 배포된 서버 사용: EXPO_PUBLIC_API_BASE)
npm run dev:netlify    # 함수 포함 로컬 실행 (netlify dev)
npm run typecheck      # 앱 + 함수 타입 검사
npm test               # 지표 엔진 단위 테스트
npm run build:web      # PWA 정적 빌드 → dist/
```

## 7. 기술 스택 선택 이유

- **Expo (React Native + TypeScript)**: 하나의 코드로 iOS·Android 네이티브 앱과 웹 PWA를 동시에 제공. 링크 하나로 바로 써 볼 수 있고(PWA), 같은 코드를 스토어 앱으로 빌드할 수 있음.
- **Netlify Functions**: 서버 관리 없이 API 키를 서버에만 두고, 함수별 IP 요청 제한(rate limit)으로 비용 폭주 방지.
- **Gemini (멀티모달)**: 오디오를 직접 입력받아 전사·화자 분리·평가를 한 모델에서 처리 → 양방향 턴을 **한 번의 호출**로 처리해 지연 최소화.
- **지표 엔진은 순수 TS (`src/core`)**: 앱과 서버가 공유, AI 없이도 결정론적으로 계산 → 성장 그래프의 신뢰 가능한 기준선 + AI 환각 억제.

## 8. 개인정보

녹음 원본은 분석 요청에만 사용되고 저장하지 않습니다. 전사문·지표·리포트는 **사용자 기기 안에만** 저장됩니다(계정 없음). 대화 녹음 시 상대방 동의 안내를 표시합니다.

---
Built by **Grok** for the Speech 시리즈 비교 프로젝트 (Speech Gemini · ChatGPT · Muse · Claude · Grok).
