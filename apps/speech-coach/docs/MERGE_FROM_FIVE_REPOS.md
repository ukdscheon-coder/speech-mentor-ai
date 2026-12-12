# 다섯 저장소 통합 기록

기준일 2026-12-11. 검토 대상은 다음 다섯 저장소입니다.

| 저장소 | 최근 push | 확인 방법 | 가져왔거나 참고한 것 |
|---|---|---|---|
| speech-grok | 2026-12-05 | clone | 기반 앱 (Expo, Netlify 함수, 테스트 구조, 모드·리포트 스키마) |
| speech-mentor | 2026-12-05 | clone | 공급자 추상화의 설계 (LLM·STT 인터페이스, 데모 모드 분리) |
| speech-mentor-ai | 2026-12-06 | clone | 비용 가드 `ALLOW_PAID_AI`, 전달 지표의 문장 분리와 군말 규칙 (설계 참고) |
| speech-chatgpt | 확인 시점 최신 | 읽기 전용 clone | 최근 8개 대화만 서버로 보내는 방식, 로컬 텍스트 통계 |
| speech-total | 2026-12-06 | 이 저장소의 이전 버전 | 통합의 출발점 (speech-best) |

## 이번 통합에서 추가한 것
- **공급자 선택** (`LLM_PROVIDER`): gemini (기본), openai, anthropic, grok. 음성 입력은 Gemini만 받으므로 음성 호출은 `GEMINI_API_KEY`가 있을 때 Gemini로 보냅니다.
- **비용 가드**: `ALLOW_PAID_AI=true`가 아니면 키가 있어도 외부 AI를 호출하지 않고 데모 응답을 씁니다.
- **IP 기준 요청 제한**: 서버리스에서도 동작하도록 `handler` 래퍼에 넣었습니다. AI 경로는 분당 20~30회입니다. 인스턴스마다 따로 세므로 정확한 한도는 공유 저장소가 필요합니다.
- **업로드 글자 추출**: `/api/materials`가 `{ name, base64 }`를 받아 PDF, DOCX, HWP, TXT를 읽고, 사진은 `GEMINI_API_KEY`가 있을 때 Gemini로 글자를 읽습니다. 원문은 저장하지 않습니다.
- **health 응답**: `ai`에 공급자 이름을 표시합니다.

## 가져오지 않은 것과 이유
- speech-mentor의 시나리오: speech-best의 모드별 시나리오가 같은 역할을 이미 포함합니다.
- speech-mentor-ai의 Supabase/Firebase 계정, Paddle 결제, D1 기록: 계정과 결제는 별도 제품 결정이 필요해서 보류합니다.
- speech-chatgpt의 OpenAI 전용 서버와 Web Speech API 화면: 기능은 speech-best의 로컬 통계와 모드 구조가 대체합니다.
- speech-mentor-ai의 Cloudflare Workers 배포: 이 통합본은 Vercel 기준입니다. 두 배포를 함께 유지하지 않습니다.

## 아직 남은 것
- 업로드 화면의 파일 선택 UI: API는 준비됐지만 화면에서 파일을 고르는 입력은 아직 없습니다.
- Grok 모델명(`grok-4`)은 공개 문서에서 확인하지 않았습니다. 배포 전에 `GROK_MODEL`로 확인하세요.
- 실제 API 호출 검증: 키를 설정하지 않아 공급자별 응답은 테스트하지 않았습니다.
- 음성 세션 토큰과 일일 분 상한: 아직 이 저장소에 없습니다.
