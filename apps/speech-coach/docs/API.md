# API 명세

Base URL: `https://speech-grok.netlify.app` (웹 앱은 같은 출처의 `/api/*` 사용)
모든 응답은 JSON, 오류는 `{ "error": "한국어 메시지" }` + HTTP 상태 코드. 모든 AI 응답에는 `demo` (데모 응답 여부)와 `model` 이 포함됩니다.

| 엔드포인트 | 메서드 | 요청 제한 (IP당/분) | 설명 |
|---|---|---|---|
| `/api/health` | GET | – | AI 연결 상태 |
| `/api/transcribe` | POST | 20 | 오디오 → verbatim 전사 (+화자 분리) |
| `/api/coach` | POST | 20 | 전사 + 지표 → 코칭 리포트 |
| `/api/turn` | POST | 30 | 양방향 대화 1턴 |

## GET /api/health
```json
{ "ok": true, "ai": "gemini", "model": "gemini-3.8-flash", "version": "1.0.0" }
```
`ai: "demo"` 이면 AI 키가 없어 데모 응답을 사용 중입니다.

## POST /api/transcribe
```jsonc
// 요청
{ "mode": "conversation", "language": "ko", "audio": { "base64": "<...>", "mimeType": "audio/webm" } }
// 응답
{
  "transcript": "이번 주 진행 상황 어때요? 음 API는 끝났는데…",
  "segments": [ { "speaker": "화자 A", "text": "이번 주 진행 상황 어때요?" }, { "speaker": "화자 B", "text": "음 API는 끝났는데…" } ],
  "language": "ko", "demo": false, "model": "gemini-3.8-flash"
}
```
- 지원 형식: `audio/webm`(Chrome/Android), `audio/mp4`(iOS Safari·네이티브 m4a), `audio/ogg`, `audio/wav`, `audio/mpeg`
- 최대 5.5MB(base64) ≈ 64kbps 기준 약 10분. 앱은 5분으로 제한합니다.
- 오류: 400 (오디오 없음), 413 (너무 김), 429 (요청 과다), 502 (AI 오류)

## POST /api/coach
```jsonc
// 요청 (CoachRequest – src/core/types.ts)
{
  "mode": "presentation", "scenarioId": "business",
  "context": { "topic": "신제품 소개", "material": "대본(선택)" },
  "transcript": "…", "segments": [ … ],
  "metrics": { /* SpeechMetrics – 앱이 computeMetrics 로 계산 */ },
  "turns": [ /* 양방향 세션이면 대화 기록 */ ],
  "recurringIssues": ["군말이 잦음"]
}
// 응답 (CoachReport)
{
  "overall": 74,
  "headline": "결론을 첫 문장에 둔 점이 좋았어요…",
  "scores": [ { "key": "message", "label": "핵심 메시지", "score": 80, "comment": "…" }, … ],
  "strengths": ["…"],
  "topFix": { "title": "…", "why": "…", "how": "…", "example": "…" },
  "rewrite": { "before": "실제 문장", "after": "고친 문장" },
  "drills": ["…"], "nextGoal": "…",
  "understanding": { "level": "working", "verifiedPoints": [], "gaps": [], "ownershipSignal": "medium", "ownershipReason": "…" }, // proof 전용
  "conversation": { "balance": "…", "listening": "…", "pivotalMoment": "…" },                                            // conversation 전용
  "demo": false, "model": "gemini-3.8-flash"
}
```

## POST /api/turn
```jsonc
// 요청 (TurnRequest)
{
  "mode": "proof", "scenarioId": "authorship",
  "context": { "topic": "RAG 설계 보고서", "material": "<내가 쓴 글>" },
  "history": [ { "role": "ai", "text": "이 설계에서 청크 크기를 512로 정한 이유는요?" } ],
  "audio": { "base64": "<답변>", "mimeType": "audio/mp4" },   // 또는 "text": "글 답변"
  "maxTurns": 5
}
// 응답 (TurnResponse)
{
  "userTranscript": "음 실험해 보니까…",
  "feedback": "실험 근거를 든 점이 좋아요. 수치를 하나 덧붙이면 더 설득력 있어요.",
  "turnScore": 78,
  "next": { "question": "그 실험에서 비교한 다른 크기는 무엇이었고 결과는 어땠나요?", "intent": "근거 검증", "kind": "follow_up" },
  "done": false, "demo": false
}
```
- `history` 가 비어 있고 `audio`/`text` 가 없으면 **첫 질문**(`kind: opening`)을 반환합니다.
- 답변 수가 `maxTurns` 에 도달하면 `kind: closing`, `done: true`.
- `kind`: `opening` · `follow_up`(꼬리 질문) · `challenge`(심화/반례) · `new_topic` · `closing`
