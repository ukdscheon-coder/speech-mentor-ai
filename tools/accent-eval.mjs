// Accent-aware speech-recognition evaluation, offline and dependency-free.
// Usage: node tools/accent-eval.mjs fixtures/accent-eval.example.json
// Input records require: locale, accentGroup, reference, hypothesis.
// The hypothesis MUST come from an actual ASR run; no fabricated accuracy.
import { readFileSync } from 'node:fs';

export function normalize(text, locale = 'en-GB') {
  return String(text).toLocaleLowerCase(locale).normalize('NFKC')
    .replace(/[^\\p{L}\\p{N}\\s']/gu, ' ').replace(/\\s+/g, ' ').trim();
}
export function wordErrorRate(reference, hypothesis, locale = 'en-GB') {
  const a = normalize(reference, locale).split(' ').filter(Boolean);
  const b = normalize(hypothesis, locale).split(' ').filter(Boolean);
  if (!a.length) throw new Error('Reference must contain words');
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(prev[j] + 1, next[j - 1] + 1, prev[j - 1] + Number(a[i - 1] !== b[j - 1]));
    prev = next;
  }
  return { edits: prev[b.length], referenceWords: a.length, wer: prev[b.length] / a.length };
}
export function evaluate(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('Nonempty array required');
  const groups = new Map();
  for (const r of rows) {
    if (!r.locale || !r.accentGroup || !r.reference || typeof r.hypothesis !== 'string')
      throw new Error('Each row requires locale, accentGroup, reference and hypothesis');
    const key = r.locale + ' / ' + r.accentGroup;
    const v = wordErrorRate(r.reference, r.hypothesis, r.locale);
    const g = groups.get(key) ?? { locale: r.locale, accentGroup: r.accentGroup, clips: 0, edits: 0, words: 0 };
    g.clips++; g.edits += v.edits; g.words += v.referenceWords; groups.set(key, g);
  }
  return [...groups.values()].map(g => ({ ...g, wer: g.edits / g.words }));
}
if (process.argv[1]?.endsWith('accent-eval.mjs') && process.argv[2]) {
  const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  console.log(JSON.stringify(evaluate(rows), null, 2));
}
