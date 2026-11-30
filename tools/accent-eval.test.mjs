import test from 'node:test';
import assert from 'node:assert/strict';
import { wordErrorRate, evaluate } from './accent-eval.mjs';
test('identical transcripts yield zero WER', () => {
  assert.equal(wordErrorRate('Hello, world!', 'hello world', 'en-GB').wer, 0);
});
test('one substitution in four words', () => {
  assert.equal(wordErrorRate('we need better service', 'we need faster service').wer, 0.25);
});
test('groups accent results independently', () => {
  const results = evaluate([
    { locale: 'en-GB', accentGroup: 'British English', reference: 'hello world', hypothesis: 'hello world' },
    { locale: 'en-GB', accentGroup: 'Korean-accented English', reference: 'hello world', hypothesis: 'hello' }
  ]);
  assert.equal(results.length, 2);
  assert.equal(results[0].wer, 0);
  assert.equal(results[1].wer, 0.5);
});
