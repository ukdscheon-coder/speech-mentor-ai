const topics = {
  engineering: ['공학', '설계안의 안전성·비용·유지보수성을 비교하고 채택 근거를 설명하세요.', '초기 비용과 장기 유지보수 중 무엇을 우선해야 하는지 반대 입장까지 검토하세요.'],
  it: ['IT', '서비스 지연을 줄이기 위한 변경안을 제안하고 검증할 지표를 설명하세요.', '서비스 개선을 위해 어떤 사용자 데이터까지 수집할 수 있는지 토론하세요.'],
  medicine: ['의학', '가상의 임상 연구에서 연구 대상과 평가 지표를 어떻게 정할지 설명하세요.', '가상의 연구에서 효과 크기와 환자 관점의 중요성이 다를 때 어떻게 판단할지 토론하세요.'],
  life: ['생명과학', '생물다양성 조사에서 표본 편향의 가능성과 해석상의 한계를 설명하세요.', '생태계 모니터링 예산을 장기 조사와 단기 현장 사업에 어떻게 배분할지 토론하세요.'],
  management: ['경영', '신규 서비스의 고객 문제와 성공 기준, 실패 시 중단 기준을 설명하세요.', '단기 매출과 장기 고객 신뢰가 충돌할 때의 의사결정 기준을 토론하세요.'],
  economics: ['경제', '가상의 교통 요금 변화가 이용자 집단별로 미칠 영향을 설명하세요.', '가상의 대중교통 보조금을 전 국민과 특정 집단 중 어디에 집중할지 토론하세요.'],
  humanities: ['인문사회', '같은 역사적 사건을 다룬 두 자료의 관점과 출처를 어떻게 비교할지 설명하세요.', '지역의 역사 전시에서 공동체마다 다른 기억을 어떻게 반영할지 토론하세요.']
};

const $ = id => document.getElementById(id);
const session = window.speechSession;
const params = new URLSearchParams(location.search);
let timer;
let startedAt;
let deadline;
let elapsed;
let recurringFillers = false;

for (const [id, [label]] of Object.entries(topics)) $('field').add(new Option(label, id));
if (params.get('mode') === 'daily') $('heading').textContent = '오늘의 한국어 연습';

function updatePrompt() {
  const [, presentation, debate] = topics[$('field').value];
  $('prompt').textContent = $('mode').value === 'debate' ? debate : presentation;
  $('focus').textContent = recurringFillers
    ? '최근 기록에서 군더더기 표현이 반복됐습니다. 문장 사이에 잠깐 쉬어 보세요.'
    : '주장, 근거, 한계를 순서대로 말해 보세요.';
}

function display(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  $('time').textContent = minutes + ':' + String(seconds % 60).padStart(2, '0');
}

function stop() {
  clearInterval(timer);
  elapsed = Math.max(1, Math.round((Math.min(Date.now(), deadline) - startedAt) / 1000));
  $('start').disabled = false;
  $('stop').disabled = true;
  $('minutes').disabled = false;
  $('field').disabled = false;
  $('mode').disabled = false;
  $('answer').focus();
}

$('start').onclick = () => {
  startedAt = Date.now();
  deadline = startedAt + Number($('minutes').value) * 60_000;
  elapsed = null;
  $('start').disabled = true;
  $('stop').disabled = false;
  $('minutes').disabled = true;
  $('field').disabled = true;
  $('mode').disabled = true;
  const tick = () => {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    display(remaining);
    if (!remaining) stop();
  };
  timer = setInterval(tick, 250);
  tick();
};
$('stop').onclick = stop;
$('minutes').onchange = () => { elapsed = null; display(Number($('minutes').value) * 60); };
$('field').onchange = $('mode').onchange = () => { elapsed = null; updatePrompt(); };

async function loadHistory() {
  if (!session.get()) {
    $('trend').textContent = '로그인하면 연습 기록을 확인할 수 있습니다.';
    return;
  }
  const { practices } = await session.request('/api/daily');
  $('history').replaceChildren();
  const withCounts = practices.filter(row => Number.isInteger(row.feedback?.filler_count));
  const recent = withCounts.slice(0, 5);
  recurringFillers = recent.filter(row => row.feedback.filler_count > 0).length >= 2;
  updatePrompt();
  $('trend').textContent = practices.length
    ? '최근 기록 ' + practices.length + '회 · 최근 ' + recent.length + '회 군더더기 표현 ' + recent.reduce((sum, row) => sum + row.feedback.filler_count, 0) + '개'
    : '저장한 연습 기록이 없습니다.';
  for (const row of practices) {
    const item = document.createElement('li');
    const label = topics[row.prompt_id?.split(':')[0]]?.[0] || '발표';
    const duration = row.duration_seconds ? ' · ' + row.duration_seconds + '초' : '';
    item.textContent = new Date(row.created_at).toLocaleDateString('ko-KR') + ' · ' + label + duration + ' · 군더더기 표현 ' + (row.feedback?.filler_count ?? '—') + '개';
    $('history').append(item);
  }
}

$('practice').onsubmit = async event => {
  event.preventDefault();
  if (!session.get()) {
    $('status').textContent = '기록을 저장하려면 내 계정에서 로그인해 주세요.';
    return;
  }
  if (!$('stop').disabled) {
    $('status').textContent = '타이머를 마친 후 저장해 주세요.';
    return;
  }
  const button = event.submitter;
  button.disabled = true;
  try {
    await session.request('/api/daily', {
      method: 'POST',
      body: JSON.stringify({
        promptId: $('field').value + ':' + $('mode').value,
        originalText: $('prompt').textContent,
        rewrittenText: $('answer').value.trim(),
        durationSeconds: elapsed
      })
    });
    $('answer').value = '';
    elapsed = null;
    $('status').textContent = '연습을 저장했습니다.';
    await loadHistory().catch(() => { $('status').textContent = '연습은 저장됐지만 기록 목록을 갱신하지 못했습니다.'; });
  } catch {
    $('status').textContent = '저장하지 못했습니다. 로그인과 연결 상태를 확인해 주세요.';
  } finally {
    button.disabled = false;
  }
};

updatePrompt();
loadHistory().catch(() => { $('trend').textContent = '연습 기록을 불러오지 못했습니다.'; });
