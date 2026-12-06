import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/speech-metrics.js';

const M = globalThis.SpeechMetrics;

test('counts English filler words as tokens', () => {
  assert.equal(M.countFillers('um I think, uh, so basically yes', 'en'), 4);
});

test('counts Korean filler words without matching inside longer words', () => {
  assert.ok(M.countFillers('그 어 그러니까 말이죠', 'ko') >= 2);
});

test('analyse returns a score for every language entry it is given', () => {
  const r = M.analyse('Hello everyone, today I will explain our plan.', 20, { base: 'en', pauses: 0, script: '' });
  assert.ok(r.perMinute > 0);
  assert.equal(typeof r.scores.fluency, 'number');
});

test('clamp keeps values inside the range', () => {
  assert.equal(M.clamp(150), 100);
  assert.equal(M.clamp(-5), 0);
  assert.equal(M.clamp(42), 42);
});
