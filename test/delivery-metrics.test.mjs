import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTextMetrics,
  describeMetrics,
  countFillers,
  countRepeats,
  scriptMatchRatio,
  scoreDelivery,
} from '../lib/delivery-metrics.js';
import { buildLocalCoach, buildLocalInteractiveFeedback } from '../lib/local.js';
import { getConfiguredModels } from '../lib/claude.js';

test('English fillers are counted, including multi-word fillers', () => {
  const r = countFillers('um so, you know, I mean this is, like, basically fine', 'en');
  assert.equal(r.count, 5);
  assert.equal(r.byWord['you know'], 1);
  assert.equal(r.byWord['i mean'], 1);
});

test('Korean lengthened fillers are normalised', () => {
  const r = countFillers('어어 그러니까 음 우리 제품은 좋습니다', 'ko');
  assert.ok(r.count >= 3);
});

test('pace is null without a duration and never guessed', () => {
  const m = computeTextMetrics('Today I will explain the plan. First, the data shows growth. In conclusion, thank you.');
  assert.equal(m.wpm, null);
  assert.equal(m.paceValue, null);
  assert.equal(m.paceStatus, 'unknown');
  assert.match(describeMetrics(m), /pace=not measured/);
});

test('English pace (WPM) is computed when a duration is supplied', () => {
  const text = Array(120).fill('word').join(' ');
  const m = computeTextMetrics(text, { durationSec: 60, lang: 'en' });
  assert.equal(m.wpm, 120);
  assert.equal(m.paceUnit, 'WPM');
  assert.equal(m.paceStatus, 'good');
});

test('Korean pace uses syllables per minute (SPM)', () => {
  // 50 Hangul syllables in 10s = 300 음절/분 (good range 250-340)
  const text = '안녕하세요 오늘 저는 인공지능 시대의 말하기 연습 방법을 아주 자세하게 설명드리려 합니다 감사합니다';
  const m = computeTextMetrics(text, { durationSec: 10, lang: 'ko' });
  assert.equal(m.paceUnit, '음절/분');
  assert.ok(m.paceValue >= 240 && m.paceValue <= 340, `expected ~276 SPM, got ${m.paceValue}`);
});

test('consecutive repeated words are detected', () => {
  const r = countRepeats('저는 저는 오늘 정말 정말 중요한 이야기를 합니다');
  assert.equal(r.count, 2);
  assert.deepEqual(r.words, ['저는', '정말']);
});

test('unrelated Korean speech over English reference scores honestly below 40 (no 60-point floor)', () => {
  const spoken = '안녕하세요 오늘 점심은 김치찌개를 먹었습니다 날씨가 참 좋네요';
  const reference = 'Four score and seven years ago our fathers brought forth on this continent a new nation conceived in Liberty.';
  const m = computeTextMetrics(spoken, { durationSec: 8, reference });
  assert.ok(m.matchPercent !== null && m.matchPercent < 10, `expected <10% match, got ${m.matchPercent}`);
  const s = scoreDelivery(m, { reference, energyScore: 85 });
  assert.ok(s.total < 40, `expected honest low score <40, got ${s.total}`);
});

test('matching Korean speech scores high honestly', () => {
  const ref = '안녕하세요 오늘 저는 AI 시대의 설명력과 말하기 연습 방법을 말씀드리려 합니다';
  const m = computeTextMetrics(ref, { durationSec: 8, reference: ref });
  assert.ok(m.matchPercent >= 90);
  const s = scoreDelivery(m, { reference: ref, energyScore: 90 });
  assert.ok(s.total >= 80, `expected >=80, got ${s.total}`);
});

test('structure flags detect intro, transition, example and conclusion', () => {
  const m = computeTextMetrics('오늘 주제는 데이터입니다. 첫째, 매출은 20% 늘었습니다. 예를 들어 지난달 사례가 있습니다. 결론적으로 정리하면 성장입니다.', { lang: 'ko' });
  assert.equal(m.structure.intro, true);
  assert.equal(m.structure.transitions, true);
  assert.equal(m.structure.example, true);
  assert.equal(m.structure.conclusion, true);
  assert.equal(m.structureScore, 100);
});

test('local coach cites actual filler count and match percent', () => {
  const fb = buildLocalCoach('practice', {
    spoken: '어 음 그러니까 오늘 날씨가 참 좋네요',
    reference: 'Four score and seven years ago our fathers brought forth a new nation.',
    durationSeconds: 5,
    mentorLang: 'ko-KR',
  });
  assert.match(fb, /원고 일치율/);
  assert.match(fb, /군말/);
});

test('local interactive mentor returns valid structured coaching & follow-up in guest mode', () => {
  const out = buildLocalInteractiveFeedback({
    scenario: 'knowledge',
    question: '핵심 원리를 설명해 주세요.',
    answer: '오늘 주제는 캐싱입니다. 첫째 응답 속도가 빨라집니다. 예를 들어 100ms가 10ms로 줄어듭니다. 결론적으로 사용자 경험이 좋아집니다.',
    durationSeconds: 12,
    feedbackLanguage: 'ko',
  });
  assert.ok(Array.isArray(out.strengths) && out.strengths.length >= 1);
  assert.ok(typeof out.nextQuestion === 'string' && out.nextQuestion.length > 5);
  assert.ok(out.scores.relevance >= 1 && out.scores.relevance <= 10);
});

test('default AI models point to current Dec 2026 fast/quality/TTS tiers', () => {
  const models = getConfiguredModels({});
  assert.equal(models.fast, 'claude-haiku-5-5');
  assert.equal(models.quality, 'claude-sonnet-5-6');
  assert.equal(models.tts, 'gemini-3.8-flash-lite-tts');
});
