# 실행 · 배포

## 요구 사항
- Node.js 20+ (Netlify 빌드는 22), npm
- (선택) Netlify CLI: `npm i -g netlify-cli`
- (선택) EAS CLI: `npx eas-cli@latest` — 네이티브 빌드

## 1. 로컬 개발

```bash
npm install

# A) 함수까지 로컬에서 (권장)
npx netlify-cli link        # speech-grok 사이트에 연결 (최초 1회)
npx netlify-cli dev         # http://localhost:8888  — 웹 앱 + /api/* 함수

# B) UI만 개발하고 API는 배포 서버 사용
EXPO_PUBLIC_API_BASE=https://speech-grok.netlify.app npm run web

# C) 휴대폰 실기기 (Expo Go 또는 개발 빌드)
npm start                    # QR 스캔. 네이티브는 app.json extra.apiBase 의 서버 호출
```

> Netlify AI Gateway 는 **프로덕션 배포가 한 번 이상** 있어야 활성화되며, `netlify dev` 에서도 자동 주입됩니다.

## 2. AI 설정

| 방식 | 설정 | 비고 |
|---|---|---|
| **Netlify AI Gateway (기본)** | 설정 불필요 — `GEMINI_API_KEY`, `GOOGLE_GEMINI_BASE_URL` 자동 주입 | 크레딧 기반 플랜 필요 |
| 직접 키 | 사이트 환경변수 `GEMINI_API_KEY` | 게이트웨이보다 우선 |
| 모델 변경 | 환경변수 `GEMINI_MODEL` (예: `gemini-3.1-pro-preview`) | 기본 `gemini-3.8-flash` → 실패 시 `gemini-flash-latest` |
| 키 없음 | – | **데모 모드** (앱에 "데모" 배지, 응답에 `demo:true`) |

> ⚠️ 키를 코드나 `EXPO_PUBLIC_*` 변수에 넣지 마세요. `EXPO_PUBLIC_*` 는 앱 번들에 그대로 포함됩니다.

## 3. 웹(PWA) 배포 — Netlify

`netlify.toml` 이 모든 설정을 담고 있습니다.

```toml
[build]
  command = "npx expo export -p web"   # → dist/
  publish = "dist"
[functions]
  directory = "netlify/functions"
```

```bash
npx netlify-cli deploy --build --prod
```
또는 GitHub 저장소를 Netlify 사이트에 연결해 push 시 자동 배포.

### 휴대폰에 설치
- **iPhone (Safari)**: 주소 열기 → 공유 버튼 → "홈 화면에 추가"
- **Android (Chrome)**: 주소 열기 → 메뉴 ⋮ → "앱 설치" / "홈 화면에 추가"
- 마이크 권한 요청 시 "허용"

## 4. 네이티브 앱 빌드 (EAS)

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build -p android --profile preview    # 설치용 APK
npx eas-cli@latest build -p ios --profile production     # App Store (Apple 개발자 계정 필요)
npx eas-cli@latest submit -p ios
```
- 번들 ID: `com.ukdscheon.speechgrok` (`app.json`)
- 마이크 권한 문구: `expo-audio` 플러그인 설정에 한국어로 지정됨
- 네이티브 앱은 `app.json → expo.extra.apiBase` (기본 `https://speech-grok.netlify.app`) 를 호출

## 5. 검증 명령

```bash
npm run typecheck     # 앱 + 함수
npm test              # 지표 엔진 단위 테스트
npm run build:web     # 정적 빌드

# API 스모크 테스트
curl https://speech-grok.netlify.app/api/health
curl -X POST https://speech-grok.netlify.app/api/turn -H 'Content-Type: application/json' \
  -d '{"mode":"interview","scenarioId":"job","context":{"topic":"백엔드 개발자"},"history":[],"maxTurns":3}'
```

## 6. 운영
- 함수 로그: Netlify → Logs → Functions (`[ai]` 접두어로 모델 실패/폴백 기록)
- 요청 제한: 각 함수 `config.rateLimit` (IP+도메인 기준 분당 20~30회)
- 비용: Netlify 크레딧 사용량 대시보드에서 확인
