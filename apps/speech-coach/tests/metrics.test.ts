import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeMetrics, countFillers, detectLanguage, splitSentences, speakerStats } from '../src/core/metrics.ts';
import { metricIssues } from '../src/core/progress.ts';

test('언어 감지', () => {
  assert.equal(detectLanguage('안녕하세요 반갑습니다'), 'ko');
  assert.equal(detectLanguage('Hello there, nice to meet you'), 'en');
});

test('한국어 군말: 단독 토큰과 말버릇만 센다', () => {
  const r = countFillers('음 그러니까 이제 저는 어... 음악을 좋아합니다', 'ko');
  // 음, 그러니까, 이제, 어 = 4 ("음악"은 군말 아님)
  assert.equal(r.total, 4);
  assert.equal(r.top[0].word, '음');
});

test('영어 군말과 구문', () => {
  const r = countFillers('Um, I mean, it was like really good, you know.', 'en');
  assert.ok(r.total >= 4);
});

test('문장 분리 (lookbehind 없이)', () => {
  const s = splitSentences('첫 문장입니다. 두 번째 문장이에요 세 번째는 질문인가요? 네');
  assert.ok(s.length >= 3);
});

test('말 속도와 밴드', () => {
  const text = '가'.repeat(300); // 300음절
  const m = computeMetrics({ transcript: text, durationSec: 60 });
  assert.equal(m.rate, 300);
  assert.equal(m.rateBand, 'good');
  const fast = computeMetrics({ transcript: '가'.repeat(450), durationSec: 60 });
  assert.equal(fast.rateBand, 'fast');
  assert.ok(fast.deliveryScore < m.deliveryScore);
});

test('군말이 많으면 전달력 점수 하락 + 약점 감지', () => {
  const clean = computeMetrics({ transcript: '오늘은 제품의 핵심 가치를 설명드리겠습니다. 첫째 속도입니다.', durationSec: 10 });
  const messy = computeMetrics({ transcript: '음 오늘은 어 제품의 음 핵심 그러니까 가치를 음 설명 어 드리겠습니다 음 음', durationSec: 10 });
  assert.ok(messy.deliveryScore < clean.deliveryScore);
  assert.ok(metricIssues(messy).some((i) => i.key === 'filler'));
});

test('화자별 통계', () => {
  const st = speakerStats([
    { speaker: 'A', text: '오늘 어땠어요?' },
    { speaker: 'B', text: '아주 길게 대답을 하는 사람입니다 정말로 길게' },
    { speaker: 'A', text: '좋네요' },
  ]);
  assert.equal(st[0].speaker, 'B');
  assert.equal(st.find((s) => s.speaker === 'A')!.questions, 1);
  assert.equal(st.find((s) => s.speaker === 'A')!.turns, 2);
});
