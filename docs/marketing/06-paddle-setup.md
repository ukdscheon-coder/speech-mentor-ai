# Paddle 결제 설정

| 환경 | 기본 가격 | Cloudflare Worker 변수 |
| --- | --- | --- |
| Sandbox | 월 GBP £6.99 테스트 가격 | `PADDLE_SANDBOX_PRICE_ID` |
| 운영 | Paddle 운영 상품에 표시된 월 USD $7.99 | `PADDLE_LIVE_PRICE_ID` |

운영 상품 상세에 표시된 `pro_01m8j04pn1tsh3x2thp4n3tenr`는 상품 ID입니다. 월 USD $7.99 가격의 상세 화면에서 가격 ID를 복사하고, 앞서 전달된 `pri_01m8j07w3hdafp4gm31wg271w9`와 일치하는지 확인합니다. 일치하면 운영 Worker의 `PADDLE_LIVE_PRICE_ID`로 사용합니다. Sandbox 가격 ID는 Sandbox 대시보드에서 별도로 복사합니다.

1. Paddle Sandbox에 제품을 만든 뒤 GBP 6.99 월간 반복 가격을 등록합니다.
2. Sandbox의 Checkout configuration에서 Default payment link를 `https://speech-mentor-ai.com/checkout`으로 설정합니다.
3. Cloudflare Worker 설정에 `PADDLE_SANDBOX_PRICE_ID`, `PADDLE_SANDBOX_CLIENT_TOKEN`과 시크릿 `PADDLE_SANDBOX_API_KEY`를 등록합니다. API 키에는 거래 생성에 필요한 권한만 부여합니다. Supabase 계정 기능도 먼저 구성합니다.
4. 지정된 테스트 환경에서 `BILLING_SANDBOX_ENABLED=true`로 설정하고 계정 페이지에서 테스트 결제를 시작합니다. 구현은 Sandbox API와 테스트 클라이언트 토큰만 사용합니다.
5. 실제 판매 전에는 라이브 사이트·계정 승인 및 한국 정산 확인, 구독 웹훅 서명 확인, 계정별 Pro 이용권 지급과 회수, 중복 이벤트 처리가 필요합니다. 구독 상태와 Pro 이용권 연동 코드는 아래 운영 전환 절차에 따라 검증합니다.

Paddle 사이트 심사 자료에는 제품 설명, 실제 판매 가격, 이용약관, 개인정보처리방침 및 환불정책이 필요합니다. 공개 정책에는 운영자 정보와 실제 데이터 처리 및 고객 지원 조건을 반영합니다.

[기본 결제 링크](https://developer.paddle.com/build/transactions/default-payment-link/) · [테스트 환경](https://developer.paddle.com/build/tools/sandbox/) · [계정 심사](https://www.paddle.com/help/start/account-verification/what-is-account-verification)

## 구독 검증과 운영 전환

- Supabase 운영 또는 지정된 테스트 프로젝트에 계정·프로필 마이그레이션과 `20261129_paddle_billing.sql`을 적용합니다. DB에 접근하는 `SUPABASE_SERVICE_KEY`는 Worker 시크릿으로만 저장합니다.
- Paddle Sandbox의 알림 목적지를 `/api/billing/webhook/sandbox`에 연결해 구독 생성·변경·활성화·취소·연체·일시정지·재개 이벤트를 보냅니다. 목적지 시크릿을 `PADDLE_SANDBOX_WEBHOOK_SECRET`에 저장합니다. Paddle API 키에 거래 읽기·쓰기와 고객 포털 세션 생성 권한을 부여합니다.
- 앱 계정 두 개를 이용해 테스트 카드 결제, 결제 직후 상태 확인, Pro 심사위원 피드백, 포털에서 취소, 접근 회수, 다른 계정 접근 거부를 검증합니다. Paddle 알림 기록에서 실패한 이벤트를 확인합니다.
- 운영 가격의 통화, 결제 주기와 가격 ID를 Paddle 가격 상세에서 확인합니다. 사업자·고객지원 정보, 개인정보처리방침, 이용약관과 환불정책을 갖춘 뒤 Paddle 라이브 계정과 도메인 심사를 완료합니다.
- 실제 판매에는 `PADDLE_LIVE_PRICE_ID`, `PADDLE_LIVE_CLIENT_TOKEN`, `PADDLE_LIVE_API_KEY`, `PADDLE_LIVE_WEBHOOK_SECRET`을 사용합니다. 라이브 알림 목적지는 `/api/billing/webhook/live`입니다. 승인된 가격 ID와 두 환경의 기본 결제 링크를 확인한 뒤에만 `BILLING_LIVE_ENABLED=true`로 전환합니다. Sandbox는 라이브와 별도로 끌 수 있습니다.

Pro 혜택은 한국어 Q&A 평가 월 30회이며 매월 1일 UTC 기준으로 사용량이 초기화됩니다. 기존 발표 연습과 Q&A에는 신규 요금 정책을 적용하지 않습니다.

## 영국 개인 판매자 심사

- Paddle에서 실제 자격에 맞는 개인 유형을 사용하고 본인 확인을 완료합니다. 웹사이트 심사 도메인은 `https://speech-mentor-ai.com`입니다.
- 심사에 제출할 페이지는 `/pricing`, `/terms`, `/privacy`, `/refunds`입니다. 이 브랜치의 페이지는 검토 초안입니다. 운영자 실명, 고객지원 이메일, 공개할 사업 연락 주소와 실제 데이터 처리·보존 조건을 확인한 뒤 초안 표시를 제거하고 사이트 탐색 메뉴에서 네 페이지를 연결합니다.
- Paddle 운영 Checkout에 표시되는 갱신·해지 안내와 영국 소비자의 철회 및 환불 절차를 확인합니다. 공개 페이지를 게시하고 접근을 검증한 뒤 심사를 제출합니다.

[영국 sole trader 안내](https://www.gov.uk/set-up-sole-trader) · [영국 온라인 판매 안내](https://www.gov.uk/online-and-distance-selling-for-businesses) · [ICO 개인정보 고지 안내](https://ico.org.uk/for-organisations/advice-for-small-organisations/privacy-notices-and-cookies/how-to-write-a-privacy-notice-and-what-goes-in-it)
