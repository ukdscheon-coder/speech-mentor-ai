import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_SENTENCES, dailySentence, dateKey, meaningFor } from '../src/core/daily.ts';
import { LANG_ORDER } from '../src/core/languages.ts';

test('every language has ten sentences, each with an English meaning', () => {
  for (const lang of LANG_ORDER) {
    assert.equal(DAILY_SENTENCES[lang].length, 10, lang);
    for (const s of DAILY_SENTENCES[lang]) {
      assert.ok(s.text.length > 0, `${lang} text`);
      assert.ok(s.en.length > 0, `${lang} en`);
    }
  }
});

test('the same day gives the same sentence, and the next day moves on', () => {
  const day = new Date(2026, 11, 11, 9, 0);
  const later = new Date(2026, 11, 11, 22, 0);
  const next = new Date(2026, 11, 12, 9, 0);
  assert.deepEqual(dailySentence('fr', day), dailySentence('fr', later));
  assert.notDeepEqual(dailySentence('fr', day), dailySentence('fr', next));
});

test('date key uses local calendar date with zero padding', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('meaning is Korean for other languages and English for Korean', () => {
  const s = DAILY_SENTENCES.ja[0];
  assert.equal(meaningFor(s, 'ja'), s.ko);
  assert.equal(meaningFor(DAILY_SENTENCES.ko[0], 'ko'), DAILY_SENTENCES.ko[0].en);
});
