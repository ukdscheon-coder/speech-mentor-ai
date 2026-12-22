// Text-based delivery metrics, ported and expanded for Korean & multilingual coaching.
// Everything here is computed from the transcript alone. No acoustic or pronunciation claims.
// Pace (SPM for Korean, WPM for English) is only reported when a duration is supplied.

const KO_FILLERS = ['음', '어', '엄', '에', '아', '뭐', '이제', '약간', '그러니까', '그니까', '막', '좀', '진짜', '그냥', '뭔가', '솔직히', '일단', '어떻게 보면', '그런 거', '뭐랄까'];
const EN_FILLERS = ['um', 'uh', 'erm', 'er', 'hmm', 'like', 'basically', 'actually', 'literally', 'you know', 'i mean', 'kind of', 'sort of'];

const INTRO = ['오늘', '먼저', '소개', '말씀드리', '주제', '여러분', '안녕하세요', 'today', 'first', "i'd like to", 'i want to talk', 'introduce'];
const TRANSITIONS = ['첫째', '둘째', '셋째', '첫 번째', '두 번째', '세 번째', '다음으로', '또한', '반면', '그래서', '따라서', '하지만', 'second', 'next', 'however', 'therefore', 'moreover', 'on the other hand'];
const EXAMPLE = ['예를 들어', '예를 들면', '예컨대', '실제로', '사례', '경험', '데이터', '%', 'for example', 'for instance', 'such as', 'in my experience'];
const CONCLUSION = ['결론', '마지막으로', '정리하면', '요약하면', '요약하자면', '결국', '핵심은', '감사합니다', 'in conclusion', 'to sum up', 'finally', 'in summary', 'thank you'];

export const PACE_RANGE = {
  ko: [250, 340], // 음절/분 (SPM)
  en: [120, 165], // 단어/분 (WPM)
};

export function detectLang(text) {
  const hangul = (String(text || '').match(/[가-힣]/g) || []).length;
  const latin = (String(text || '').match(/[A-Za-z]/g) || []).length;
  return hangul * 2 >= latin ? 'ko' : 'en';
}

export function normalize(text) {
  return String(text || '').replace(/[“”"'‘’()[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function tokenize(text) {
  return normalize(text)
    .toLowerCase()
    .split(' ')
    .map((t) => t.replace(/[.,!?…~:;·]+/g, ''))
    .filter(Boolean);
}

const KO_END = /(니다|어요|아요|에요|예요|해요|죠|네요|군요|거든요|는데요|습니까|까요|나요|다)$/;

export function splitSentences(text) {
  const words = normalize(text).split(' ').filter(Boolean);
  const out = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    const bare = w.replace(/[,~]+$/g, '');
    if (/[.!?。？！…]$/.test(bare) || KO_END.test(bare.replace(/[.!?]+$/, ''))) {
      out.push(cur.join(' '));
      cur = [];
    }
  }
  if (cur.length) out.push(cur.join(' '));
  return out.filter((s) => s.trim().length > 0);
}

export function countFillers(text, lang) {
  const list = lang === 'ko' ? KO_FILLERS : EN_FILLERS;
  const tokens = tokenize(text);
  const byWord = {};
  let count = 0;
  const multi = list.filter((f) => f.includes(' '));
  const single = new Set(list.filter((f) => !f.includes(' ')));
  for (let i = 0; i < tokens.length; i++) {
    let matched = false;
    for (const m of multi) {
      const parts = m.split(' ');
      if (parts.every((p, k) => tokens[i + k] === p)) {
        byWord[m] = (byWord[m] || 0) + 1;
        count++;
        i += parts.length - 1;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const t = tokens[i];
    const squashed = t.replace(/(.)\1+/g, '$1');
    if (single.has(t) || (lang === 'ko' && ['음', '어', '엄', '에'].includes(squashed))) {
      const key = single.has(t) ? t : squashed;
      byWord[key] = (byWord[key] || 0) + 1;
      count++;
    }
  }
  return { count, byWord };
}

export function countRepeats(text) {
  const tokens = tokenize(text);
  let count = 0;
  const words = [];
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i].length >= 2 && tokens[i] === tokens[i - 1]) {
      count++;
      if (!words.includes(tokens[i])) words.push(tokens[i]);
    }
  }
  return { count, words: words.slice(0, 5) };
}

export function scriptMatchRatio(spoken, reference) {
  const refTokens = tokenize(reference || '');
  const spkTokens = tokenize(spoken || '');
  if (!refTokens.length || !spkTokens.length) return null;

  // Token overlap (character 2-gram fallback for Korean agglutinative forms)
  const spkSet = new Set(spkTokens);
  let matched = 0;
  for (const t of refTokens) {
    if (spkSet.has(t)) matched++;
  }
  const tokenRatio = matched / refTokens.length;

  // Character bigram Jaccard-like recall for Korean/CJK morphology resilience
  const bigrams = (s) => {
    const clean = normalize(s).toLowerCase().replace(/\s+/g, '');
    const set = new Set();
    for (let i = 0; i < clean.length - 1; i++) set.add(clean.slice(i, i + 2));
    return set;
  };
  const refBi = bigrams(reference);
  const spkBi = bigrams(spoken);
  let biHit = 0;
  for (const b of refBi) if (spkBi.has(b)) biHit++;
  const biRatio = refBi.size ? biHit / refBi.size : 0;

  return Math.round(Math.max(tokenRatio, biRatio) * 100);
}

function hasAny(text, list) {
  const low = String(text || '').toLowerCase();
  return list.some((k) => low.includes(k));
}

export function structureOf(text) {
  const sentences = splitSentences(text);
  const head = sentences.slice(0, 2).join(' ');
  const tail = sentences.slice(-2).join(' ');
  const flags = {
    intro: hasAny(head, INTRO),
    transitions: hasAny(text, TRANSITIONS),
    example: hasAny(text, EXAMPLE),
    conclusion: hasAny(tail, CONCLUSION),
  };
  const hits = Object.values(flags).filter(Boolean).length;
  return { flags, score: hits * 25 };
}

export function computeTextMetrics(text, opts = {}) {
  const lang = opts.lang || detectLang(text);
  const tokens = tokenize(text);
  const sentences = splitSentences(text);
  const syllables = (String(text || '').match(/[가-힣]/g) || []).length;
  const durationSec = typeof opts.durationSec === 'number' && opts.durationSec > 0.5 ? opts.durationSec : null;

  const wpm = durationSec ? Math.round((tokens.length / durationSec) * 60) : null;
  const spm = durationSec && lang === 'ko' ? Math.round((syllables / durationSec) * 60) : null;
  const paceValue = lang === 'ko' ? spm : wpm;
  const paceUnit = lang === 'ko' ? '음절/분' : 'WPM';
  const [lo, hi] = PACE_RANGE[lang] || PACE_RANGE.en;
  let paceStatus = 'unknown';
  if (paceValue !== null) {
    if (paceValue < lo) paceStatus = 'slow';
    else if (paceValue > hi) paceStatus = 'fast';
    else paceStatus = 'good';
  }

  const fill = countFillers(text, lang);
  const fillerPer100 = tokens.length ? Math.round((fill.count / tokens.length) * 1000) / 10 : 0;
  const repeats = countRepeats(text);

  let longestIdx = -1;
  let maxLen = 0;
  sentences.forEach((s, i) => {
    const n = tokenize(s).length;
    if (n > maxLen) {
      maxLen = n;
      longestIdx = i;
    }
  });

  const st = structureOf(text);
  const questionCount = (String(text || '').match(/\?/g) || []).length;
  const matchPercent = opts.reference ? scriptMatchRatio(text, opts.reference) : null;

  return {
    lang,
    wordCount: tokens.length,
    syllableCount: syllables,
    durationSec,
    wpm,
    spm,
    paceValue,
    paceUnit,
    paceRange: [lo, hi],
    paceStatus,
    fillerCount: fill.count,
    fillerPer100,
    topFillers: Object.entries(fill.byWord).sort((a, b) => b[1] - a[1]).slice(0, 5),
    repeatCount: repeats.count,
    repeatedWords: repeats.words,
    sentenceCount: sentences.length,
    avgSentenceWords: sentences.length ? Math.round((tokens.length / sentences.length) * 10) / 10 : 0,
    longestSentence: longestIdx >= 0 ? sentences[longestIdx] ?? '' : '',
    structure: st.flags,
    structureScore: st.score,
    questionCount,
    matchPercent,
  };
}

/** Honest delivery score (0-100) with no artificial floor. */
export function scoreDelivery(metrics, opts = {}) {
  if (!metrics || metrics.wordCount === 0) {
    return { total: 0, pace: 0, clarity: 0, structure: 0, match: metrics?.matchPercent ?? null };
  }

  // 1. Pace score (0-100)
  let pace = 75;
  if (metrics.paceValue !== null) {
    const [lo, hi] = metrics.paceRange || [120, 165];
    const mid = (lo + hi) / 2;
    if (metrics.paceValue >= lo && metrics.paceValue <= hi) {
      pace = 96;
    } else {
      const dist = metrics.paceValue < lo ? lo - metrics.paceValue : metrics.paceValue - hi;
      pace = Math.max(20, Math.round(90 - (dist / Math.max(20, mid * 0.5)) * 55));
    }
  }

  // 2. Clarity score: penalize fillers and consecutive repeats honestly
  const fillerPenalty = Math.min(60, Math.round(metrics.fillerPer100 * 4.5));
  const repeatPenalty = Math.min(25, metrics.repeatCount * 7);
  const clarity = Math.max(10, 100 - fillerPenalty - repeatPenalty);

  // 3. Structure / completeness score
  const lengthBonus = Math.min(30, metrics.wordCount * 1.5);
  const structure = Math.min(100, Math.round(metrics.structureScore * 0.7 + lengthBonus));

  // 4. Optional energy score (if acoustic RMS provided by browser)
  const energy = typeof opts.energyScore === 'number' ? opts.energyScore : null;

  // 5. Script match score (heavily weighted when a reference script is provided)
  const match = typeof metrics.matchPercent === 'number' ? metrics.matchPercent : null;

  let total;
  if (match !== null) {
    const base = energy !== null
      ? pace * 0.25 + clarity * 0.25 + energy * 0.15 + match * 0.35
      : pace * 0.30 + clarity * 0.30 + match * 0.40;
    // If someone reads completely unrelated text (<15% match), cap score honestly
    total = match < 15 ? Math.min(Math.round(base), Math.max(15, match * 2 + 12)) : Math.round(base);
  } else {
    const base = energy !== null
      ? pace * 0.30 + clarity * 0.35 + structure * 0.20 + energy * 0.15
      : pace * 0.35 + clarity * 0.40 + structure * 0.25;
    total = Math.round(base);
  }

  return {
    total: Math.max(0, Math.min(100, total)),
    pace,
    clarity,
    structure,
    match,
  };
}

/** Plain-language facts for the AI prompt. Only measured values are listed. */
export function describeMetrics(m) {
  const lines = [
    `language=${m.lang}`,
    `words=${m.wordCount}`,
    `fillers=${m.fillerCount} (per 100 words ${m.fillerPer100})${m.topFillers.length ? ' top: ' + m.topFillers.map(([w, n]) => `${w}x${n}`).join(', ') : ''}`,
    `repeats=${m.repeatCount}${m.repeatedWords?.length ? ' (' + m.repeatedWords.join(', ') + ')' : ''}`,
    `sentences=${m.sentenceCount}, average ${m.avgSentenceWords} words, longest: "${m.longestSentence.slice(0, 160)}"`,
    `structure: intro=${m.structure.intro} transitions=${m.structure.transitions} example=${m.structure.example} conclusion=${m.structure.conclusion} (score ${m.structureScore}/100)`,
    `questions=${m.questionCount}`,
  ];
  if (m.paceValue !== null) lines.push(`pace=${m.paceValue} ${m.paceUnit} (${m.paceStatus}, target ${m.paceRange[0]}-${m.paceRange[1]})`);
  else lines.push('pace=not measured (no duration supplied)');
  if (m.matchPercent !== null) lines.push(`script_match=${m.matchPercent}%`);
  return lines.join('\n');
}
