# Speech Mentor AI

원고를 스피치 악보로 바꾸고, 모범 음성으로 시연한 뒤 따라 말하며 코칭받는 앱입니다. 하나의 저장소에 웹 백엔드와 모바일 앱을 함께 둡니다.

## 구조

```
.github/workflows/      배포(Cloudflare Workers)와 상태 점검. 저장소 루트에 있어야 합니다.
services/worker/        Cloudflare Workers 백엔드와 웹 화면 (Speech Mentor AI)
apps/speech-coach/      Expo 앱(웹·모바일) 「Speech Coach」 + Vercel 서버 함수
docs/marketing/         결제, 검색 최적화, 랜딩 문구 등 마케팅 문서
```

각 앱은 자기 폴더에서 따로 설치하고 실행합니다. 루트에는 공통 패키지 설정이 없습니다.

## 실행

```bash
# Cloudflare Worker
cd services/worker && npm install && npm test && npx wrangler dev

# Expo 앱
cd apps/speech-coach && npm install && npm run typecheck && npm test && npx expo start
```

## 배포

- **Worker:** `main`에 push하면 `deploy.yml`이 `services/worker`를 Cloudflare에 배포합니다.
- **Expo 앱(Vercel):** Vercel 프로젝트의 Root Directory를 `apps/speech-coach`로 지정해야 합니다.

## 시크릿 (코드에 넣지 않음)

API 키는 Cloudflare Workers 시크릿(`npx wrangler secret put …`)이나 Vercel 환경 변수로만 설정합니다.
