# 통합 노트: speech-* 저장소 비교와 선택

## 검사한 저장소

| 저장소 | 형태 | 검사 결과 |
|---|---|---|
| speech-grok | Expo + Netlify 함수, PWA, EAS | 기반으로 선택. 4개 모드, 시나리오 18개, 단위 테스트 7개 통과, 타입 검사 설정, 설계 문서 |
| speech-mentor | Expo + Netlify 함수 | 발표, 인터뷰, 대화 분석 모드, 화자 분리. 단위 테스트 없음, API 스모크 테스트만 있음 |
| speech-mentor-ai | Cloudflare Workers, 웹 | 전달 지표 모듈(테스트 5개 통과), Q&A 리뷰어, Supabase 기록 |
| speech-chatgpt | Node 서버 + HTML, 의존성 없음 | 테스트 2개 통과. 기능이 가장 적음 |
| Speech-claude | README와 gitignore만 있음 | 구현 없음 |
| speech-muse | README 한 줄 | 구현 없음 |
| Speech-grok | speech-grok과 같은 저장소(대문자 표기) | 앞의 speech-grok과 같은 목록에 있음 |
| speech-coach-studio (로컬) | Cloudflare Workers | 업로드 형식(PDF, DOCX, HWP, 사진), 형식 기억, 금액 검산, 음성 토큰과 사용량 상한 |

## 선택 이유

speech-grok은 모바일과 웹을 함께 갖췄고, 테스트와 타입 검사 설정, 설계 문서, 요청 제한이 이미 있습니다. 나머지 저장소는 대부분 기능이 일부이거나 구현이 비어 있습니다.

## 이 프로젝트에 넣은 것

- `netlify/functions/_lib/format-profile.js`: 형식 지문과 금액 검산(speech-coach-studio에서 가져옴)
- `netlify/functions/materials.mts`: `POST /api/materials`, 텍스트를 받아 형식과 검산 결과를 돌려줌. 자료는 저장하지 않음
- `tests/materials.test.ts`: 합성 예시로 검증

## 아직 넣지 않은 것

- **업로드 파싱(PDF, DOCX, HWP, 사진)**: 서버 의존성(unpdf, fflate, hwp.js)이 필요해서 설치 후 넣어야 합니다.
- **Gemini Live 음성 토큰과 일일 사용량 상한**: 상한을 저장할 곳이 필요합니다. Netlify Blobs를 쓰는 방식이 자연스럽지만 의존성 설치가 필요합니다.
- **타입 검사**: 의존성을 설치하지 않아 아직 실행하지 않았습니다. `npm ci` 후 `npm run typecheck`를 돌려야 합니다.
- **speech-mentor의 화자 분리와 Q&A 리뷰어**: 이번에는 옮기지 않았습니다.
- **저장소 생성과 배포**: GitHub 저장소를 새로 만들고 push하는 단계가 남아 있습니다. 커밋도 아직 하지 않았습니다.
