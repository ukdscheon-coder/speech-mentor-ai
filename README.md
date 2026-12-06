# Speech Mentor AI

원고를 스피치 악보로 바꾸고, 모범 음성으로 시연한 뒤 따라 말하며 코칭받는 앱입니다. Cloudflare Workers에서 동작합니다.

## 구성
- `public/index.html`: 화면 (텔레프롬프터, 재생, 쉐도잉, 마이크 코칭, Q&A 드로어)
- `src/worker.js`: `/api/*` 라우팅, 나머지는 정적 파일 제공
- `src/routes/`: `script` (Writer + Director 에이전트), `coach` (Tutor), `qa` (Reviewer), `tts` (Gemini 뉴럴 음성), `history` (Supabase 기록), `health`
- `lib/`: 에이전트 프롬프트, AI 출력 검증, API 키가 없을 때 쓰는 규칙 기반 대체 로직
- `supabase/schema.sql`: 연습 기록 테이블

## 시크릿 (코드에 넣지 않음)
```
npx wrangler secret put ANTHROPIC_API_KEY   # AI 원고 생성, 코칭, Q&A (필수)
npx wrangler secret put GEMINI_API_KEY      # 뉴럴 음성 (선택)
npx wrangler secret put SUPABASE_URL        # 연습 기록 (선택)
npx wrangler secret put SUPABASE_SERVICE_KEY
```
`ANTHROPIC_MODEL` 변수로 모델을 바꿀 수 있습니다 (기본값 `claude-haiku-5-5`).

## 실행과 배포
```
npm install
npm run dev       # 로컬 실행
npm run deploy    # 배포
```
`main` 브랜치에 push하면 `.github/workflows/deploy.yml`이 배포합니다. 저장소 시크릿 `CLOUDFLARE_API_TOKEN`이 필요합니다.

## 키가 없을 때
AI 키가 없으면 규칙 기반 데모 모드로 동작합니다. PDF와 사진 첨부, Q&A 질문 생성, 뉴럴 음성, 기록 저장은 해당 키가 있어야 켜집니다.


## Personal accounts and onboarding (2026-11-27)
- Account UI: `/account.html` (email sign-up/sign-in and multiple presentation profiles).
- Apply `supabase/migrations/20261127_auth_profiles.sql` to the intended Supabase project BEFORE enabling the feature.
- Set Cloudflare Worker secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` (Supabase publishable/anon key). Never expose the service-role key to the browser.
- Configure Supabase Auth email confirmation and Site URL `https://speech-mentor-ai.com` plus allowed redirect URLs.
- `/api/history` and `/api/profile` now require a Supabase access token and use the caller's token for PostgREST, with per-user RLS.
- Previous unattributed practice history remains unassigned and inaccessible to regular users. Do not automatically migrate it into any user's account.
- The existing main page's history calls must be updated to pass the signed-in session token before authenticated history works there. The new account page is currently a separate entry point; onboarding preferences are not yet automatically applied to coaching.
- Do not consider production complete until database migration, secret configuration, end-to-end account tests, cross-account isolation tests and Cloudflare deployment verification are finished.

## Free open-source voice (MeloTTS)

Set the Worker variable `TTS_SERVER_URL` to a public HTTPS address of the server in `tts-server/`.
`/api/tts` then uses MeloTTS (MIT) for English, Korean, Japanese, Chinese, Spanish and French, with no paid key.
If the server is missing or fails, the app falls back to the Gemini voice (only when `ALLOW_PAID_AI=true`) or to the device voice.

The Worker cannot reach `localhost`. Host the server on a machine or container you control, and see `tts-server/README.md`.

## Free-first operation

The Worker defaults to free practice: browser voice, built-in scripts and rule-based feedback.
External Anthropic and Gemini requests remain disabled unless the Worker variable
`ALLOW_PAID_AI=true` is explicitly set. This also controls AI follow-up in the results panel.

For separate free account storage, use a Firebase Spark project with Email/Password enabled.
Add production `speech-mentor-ai.com` to the authorized domains and use the project's Web API key.
Set Worker variables `AUTH_PROVIDER=firebase`, `FIREBASE_PROJECT_ID`, and `FIREBASE_API_KEY`.
Create a Cloudflare D1 database, bind it as `PRACTICE_DB`, and apply `d1/0001_practice.sql`
before enabling account history. To preserve the binding on GitHub deployments, add the actual
database ID to `wrangler.jsonc` as a `d1_databases` binding and run the D1 migration remotely.
Firebase users must verify their email. D1 stores summaries and profile settings,
scoped to the verified Firebase identity. Audio and raw transcripts are not stored in D1.
Existing Supabase accounts and data remain available when using the Supabase provider.
Paddle live entitlements need their own Firebase/D1 migration before live checkout.
