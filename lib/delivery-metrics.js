// Text-based delivery metrics, ported from the speech-mentor app (shared/metrics.ts).
// Everything here is computed from the transcript alone. No acoustic or pronunciation claims.
// Pace (WPM) is only reported when a duration is supplied, so it is never guessed.

const KO_FILLERS = ['음', '어', '엄', '에', '아', '뭐', '이제', '약간', '그러니까', '그니까', '막', '좀', '진짜', '그냥', '뭔가', '솔직히', '일단', '어떻게 보면', '그런 거', '뭐랄까'];
const EN_FILLERS = ['um', 'uh', 'erm', 'er', 'hmm', 'like', 'basically', 'actually', 'literally', 'you know', 'i mean', 'kind of', 'sort of'];

const INTRO = ['오늘', '먼저', '소개', '말씀드리', '주제', '여러분', '안녕하세요', 'today', 'first', "i'd like to", 'i want to talk', 'introduce'];
const TRANSITIONS = ['첫째', '둘째', '셋째', '첫 번째', '두 번째', '세 번째', '다음으로', '또한', '반면', '그래서', '따라서', '하지만', 'second', 'next', 'however', 'therefore', 'moreover', 'on the other hand'];
const EXAMPLE = ['예를 들어', '예를 들면', '예컨대', '실제로', '사례', '경험', '데이터', '%', 'for example', 'for instance', 'such as', 'in my experience'];
const CONCLUSION = ['결론', '마지막으로', '정리하면', '요약하면', '요약하자면', '결국', '핵심은', '감사합니다', 'in conclusion', 'to sum up', 'finally', 'in summary', 'thank you'];

export const PACE_RANGE = {
  ko: [250, 340], // 음절/분
  en: [120, 165], // WPM
};

export function detectLang(text) {
  const hangul = (text.match(/[가-힣]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  return hangul * 2 >= latin ? 'ko' : 'en';
}

export function normalize(text) {
  return String(text).replace(/[“”"'‘’()[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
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
    const squashed = t.replace(/(.)\1+/g, '$1'); // "어어", "음…" style lengthening
    if (single.has(t) || (lang === 'ko' && ['음', '어', '엄', '에'].includes(squashed))) {
      const key = single.has(t) ? t : squashed;
      byWord[key] = (byWord[key] || 0) + 1;
      count++;
    }
  }
  return { count, byWord };
}

function hasAny(text, list) {
  const low = text.toLowerCase();
  return list.some((k) => low.includes(k));
}

export function structureOf(text) {
  const sentences = splitSentences(text);
  const head = sentences.slice(0, 2).join(' ');
  const tail = sentences.slice(-2).join(' ');
  const flags = {
    intro: hasAny(head, INTRO) || sentences.length >= 3,
    transitions: hasAny(text, TRANSITIONS),
    example: hasAny(text, EXAMPLE) || /\d/.test(text),
    conclusion: hasAny(tail, CONCLUSION),
  };
  let score = 20;
  if (flags.intro) score += 20;
  if (flags.transitions) score += 20;
  if (flags.example) score += 20;
  if (flags.conclusion) score += 20;
  if (sentences.length < 2) score = Math.min(score, 40);
  return { flags, score };
}

export function paceStatusOf(value, lang) {
  if (!value) return 'unknown';
  const [lo, hi] = PACE_RANGE[lang];
  if (value < lo) return 'slow';
  if (value > hi) return 'fast';
  return 'good';
}

/**
 * Compute transcript-only delivery metrics.
 * @param {string} text transcript
 * @param {{ durationSec?: number, lang?: 'ko'|'en' }} opts durationSec is optional; pace is null without it
 */
export function computeTextMetrics(text, opts = {}) {
  const clean = normalize(text);
  const lang = opts.lang ?? detectLang(clean);
  const tokens = tokenize(clean);
  const syllableCount = (clean.match(/[가-힣]/g) || []).length;
  const durationSec = Number(opts.durationSec) > 0 ? Number(opts.durationSec) : null;
  const minutes = durationSec ? durationSec / 60 : null;
  const wpm = minutes ? Math.round(tokens.length / minutes) : null;
  const spm = minutes ? Math.round(syllableCount / minutes) : null;
  const paceValue = lang === 'ko' ? spm : wpm;
  const fill = countFillers(clean, lang);
  const sentences = splitSentences(clean);
  const sentenceWords = sentences.map((s) => s.split(' ').length);
  const longestIdx = sentenceWords.indexOf(Math.max(0, ...sentenceWords));
  const st = structureOf(clean);
  const questionCount = sentences.filter((s) => /\?$|까요$|나요$|습니까$|니\?*$|어때요/.test(s.replace(/[.!]+$/, ''))).length;
  return {
    lang,
    wordCount: tokens.length,
    syllableCount,
    durationSec,
    wpm,
    spm,
    paceUnit: lang === 'ko' ? '음절/분' : 'WPM',
    paceValue,
    paceStatus: paceStatusOf(paceValue, lang),
    fillerCount: fill.count,
    fillerPer100: tokens.length ? Math.round((fill.count / tokens.length) * 1000) / 10 : 0,
    topFillers: Object.entries(fill.byWord).sort((a, b) => b[1] - a[1]).slice(0, 5),
    sentenceCount: sentences.length,
    avgSentenceWords: sentences.length ? Math.round((tokens.length / sentences.length) * 10) / 10 : 0,
    longestSentence: longestIdx >= 0 ? sentences[longestIdx] ?? '' : '',
    structure: st.flags,
    structureScore: st.score,
    questionCount,
  };
}

/** Plain-language facts for the AI prompt. Only measured values are listed. */
export function describeMetrics(m) {
  const lines = [
    `language=${m.lang}`,
    `words=${m.wordCount}`,
    `fillers=${m.fillerCount} (per 100 words ${m.fillerPer100})${m.topFillers.length ? ' top: ' + m.topFillers.map(([w, n]) => `${w}x${n}`).join(', ') : ''}`,
    `sentences=${m.sentenceCount}, average ${m.avgSentenceWords} words, longest: "${m.longestSentence.slice(0, 160)}"`,
    `structure: intro=${m.structure.intro} transitions=${m.structure.transitions} example=${m.structure.example} conclusion=${m.structure.conclusion} (score ${m.structureScore}/100)`,
    `questions=${m.questionCount}`,
  ];
  if (m.paceValue) lines.push(`pace=${m.paceValue} ${m.paceUnit} (${m.paceStatus})`);
  else lines.push('pace=not measured (no duration supplied)');
  return lines.join('\n');
}
