import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTextMetrics, describeMetrics, countFillers } from '../lib/delivery-metrics.js';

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

test('pace is computed when a duration is supplied', () => {
  const text = Array(120).fill('word').join(' ');
  const m = computeTextMetrics(text, { durationSec: 60, lang: 'en' });
  assert.equal(m.wpm, 120);
  assert.equal(m.paceStatus, 'good');
});

test('structure flags detect intro, transition, example and conclusion', () => {
  const m = computeTextMetrics('오늘 주제는 데이터입니다. 첫째, 매출은 20% 늘었습니다. 예를 들어 지난달 사례가 있습니다. 결론적으로 정리하면 성장입니다.', { lang: 'ko' });
  assert.equal(m.structure.intro, true);
  assert.equal(m.structure.transitions, true);
  assert.equal(m.structure.example, true);
  assert.equal(m.structure.conclusion, true);
  assert.equal(m.structureScore, 100);
});
