const $ = id => document.getElementById(id);
const session = window.speechSession;
const params = new URLSearchParams(location.search);
const status = $('status');
let mode = params.get('mode');
const path = endpoint => '/api/billing/' + endpoint + (mode ? '?mode=' + encodeURIComponent(mode) : '');

async function load() {
  if (!session.get()) {
    status.textContent = '내 계정에서 로그인한 뒤 이용해 주세요.';
    return;
  }
  $('refresh').hidden = false;
  const data = await session.request(path('account'));
  mode = data.mode;
  const label = mode === 'sandbox' ? '테스트 모드 · ' : '';
  if (data.status === 'past_due') status.textContent = label + '결제 수단을 구독 관리에서 확인해 주세요.';
  else if (data.pro) status.textContent = label + 'Pro 구독을 이용할 수 있습니다.';
  else if (params.get('checkout') === 'complete') status.textContent = label + '결제 확인을 기다리는 중입니다. 잠시 뒤 구독 상태를 새로고침해 주세요.';
  else status.textContent = label + '이용 중인 Pro 구독이 없습니다.';
  $('subscribe').hidden = !data.canSubscribe || (params.get('checkout') === 'complete' && data.status === null);
  $('manage').hidden = !data.canManage;
  $('review').hidden = !data.pro;
}

async function open(endpoint, button) {
  button.disabled = true;
  try {
    const { url } = await session.request(path(endpoint), { method: 'POST' });
    location.assign(url);
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  }
}

$('subscribe').onclick = event => open('checkout', event.currentTarget);
$('manage').onclick = event => open('portal', event.currentTarget);
$('refresh').onclick = () => load().catch(() => { status.textContent = '구독 상태를 확인할 수 없습니다.'; });

$('review-form').onsubmit = async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  const feedback = $('feedback');
  feedback.textContent = '피드백을 작성하는 중입니다.';
  try {
    const result = await session.request(path('pro-review'), {
      method: 'POST',
      body: JSON.stringify({ question: $('question').value, answer: $('answer').value })
    });
    feedback.textContent = result.feedback + '\n\n이번 달 사용량 ' + result.used + ' / ' + result.limit;
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    button.disabled = false;
  }
};

load().catch(() => { status.textContent = '구독 상태를 확인할 수 없습니다.'; });
