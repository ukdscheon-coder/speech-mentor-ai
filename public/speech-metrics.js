// Multilingual speaking metrics (pace, filler words, pauses, script coverage).
// Pure functions with no DOM or network. Works as a browser global and as a Node module.
(function (root) {
// Targets are starting values. Calibrate them against recorded, human-scored samples.

const LEXICON = {
  en: { fillers: ['um', 'uh', 'er', 'like', 'basically', 'you know', 'so'], pace: [120, 160], unit: 'word' },
  ko: { fillers: ['음', '어', '그', '그니까', '뭐', '약간'], pace: [150, 220], unit: 'word' },
  ja: { fillers: ['えー', 'えっと', 'あの', 'その', 'まあ'], pace: [300, 400], unit: 'char' },
  zh: { fillers: ['嗯', '呃', '那个', '就是', '这个'], pace: [220, 300], unit: 'char' },
  es: { fillers: ['eh', 'este', 'o sea', 'pues', 'bueno'], pace: [140, 180], unit: 'word' },
  fr: { fillers: ['euh', 'ben', 'genre', 'du coup', 'bah'], pace: [130, 170], unit: 'word' },
  de: { fillers: ['äh', 'ähm', 'also', 'halt', 'sozusagen'], pace: [120, 160], unit: 'word' },
};

const CJK = new Set(['ja', 'zh']);
const norm = w => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const words = t => t.trim().split(/\s+/).filter(Boolean);

// Counts a filler. CJK has no spaces, so it is matched as a substring. Other languages
// match whole tokens, and multi-word fillers match a token sequence.
function countFillers(text, base) {
  const lex = LEXICON[base] || LEXICON.en;
  if (CJK.has(base)) {
    return lex.fillers.reduce((sum, f) => sum + (text.split(f).length - 1), 0);
  }
  const toks = words(text).map(norm).filter(Boolean);
  let count = 0;
  for (const f of lex.fillers) {
    const parts = f.split(' ').map(norm);
    for (let i = 0; i + parts.length <= toks.length; i++) {
      if (parts.every((p, j) => toks[i + j] === p)) count++;
    }
  }
  return count;
}

// Measures the text in the unit that matters for the language: words, or characters for CJK.
function measure(text, base) {
  if (CJK.has(base)) return text.replace(/\s+/g, '').length;
  return words(text).length;
}

function keywords(text, base) {
  if (CJK.has(base)) {
    // Character bigrams stand in for words in Chinese and Japanese.
    const s = text.replace(/[\s\p{P}]+/gu, '');
    const set = new Set();
    for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
    return [...set];
  }
  return [...new Set(words(text).map(norm).filter(x => x.length >= (base === 'ko' ? 2 : 4)))];
}

function analyse(text, seconds, { base = 'en', pauses = 0, script = '' } = {}) {
  const lex = LEXICON[base] || LEXICON.en;
  const unitCount = measure(text, base);
  const minutes = Math.max(seconds / 60, 1 / 60);
  const perMinute = Math.round(unitCount / minutes);
  const fillers = countFillers(text, base);
  const fillerPer100 = unitCount ? (fillers / unitCount) * 100 : 0;
  const pauseRate = pauses / minutes;

  const sentences = text.split(/[.!?。！？]+/).map(s => s.trim()).filter(Boolean);
  const firstLen = sentences[0] ? measure(sentences[0], base) : 0;
  const firstLimit = CJK.has(base) ? 60 : 25;

  let coverage = null;
  let missed = [];
  if (script.trim()) {
    const keys = keywords(script, base);
    const said = new Set(keywords(text, base));
    missed = keys.filter(k => !said.has(k));
    coverage = keys.length ? ((keys.length - missed.length) / keys.length) * 100 : 100;
  }

  const [pMin, pMax] = lex.pace;
  const paceRaw = perMinute < pMin ? 100 - (pMin - perMinute) * 2
    : perMinute > pMax ? 100 - (perMinute - pMax) * 2 : 100;
  const scores = {
    pace: clamp(paceRaw),
    fluency: clamp(100 - fillerPer100 * 6),
    pausing: clamp(100 - pauseRate * 25),
    structure: clamp(firstLen <= firstLimit ? 100 : 100 - (firstLen - firstLimit) * 3),
  };
  if (coverage !== null) scores.coverage = clamp(coverage);
  const vals = Object.values(scores);
  const overall = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);

  return {
    base, unitCount, unit: CJK.has(base) ? 'char' : 'word', perMinute, fillers, pauses,
    firstLen, scores, overall, missed, seconds,
  };
}

function clamp(v, a = 0, b = 100) {
  return Math.max(a, Math.min(b, Math.round(v)));
}

  const api = { LEXICON, countFillers, measure, analyse, clamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SpeechMetrics = api;
})(typeof window !== 'undefined' ? window : globalThis);
