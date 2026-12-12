import type { AcousticStats, Segment, SpeakerStat, SpeechMetrics } from './types';

/**
 * 결정론적 말하기 지표.
 * - AI 없이도 항상 같은 결과가 나오므로 '성장 그래프'의 기준선으로 씁니다.
 * - AI 코치는 이 숫자를 근거로 받아 피드백을 생성합니다 (환각 방지).
 * 자세한 정의는 docs/METRICS.md 참고.
 */

/** 소리로 내는 군말 (단독 토큰일 때만 셈) */
const VOCAL_FILLERS_KO = ['음', '음..', '음...', '으음', '어', '어..', '어...', '엄', '에', '에..', '아..', '저기', '그..', '그...'];
/** 말버릇 단어 (의미 없이 반복되면 군말) */
const HABIT_WORDS_KO = ['이제', '약간', '뭔가', '막', '좀', '그러니까', '그니까', '사실', '일단', '뭐', '그냥', '진짜'];
const FILLERS_EN = ['um', 'uh', 'erm', 'hmm', 'like', 'basically', 'actually', 'literally'];
const FILLER_PHRASES_EN = ['you know', 'i mean', 'sort of', 'kind of'];
const HEDGES_KO = ['것 같', '거 같', '아마', '일 수도', '수도 있', '잘 모르', '어쩌면', '듯합니다', '듯해요'];
const HEDGES_EN = ['i think', 'maybe', 'probably', 'i guess', 'perhaps', 'not sure'];

export const RATE_BANDS = {
  ko: { slow: 230, fast: 360, unit: '음절/분' as const },
  en: { slow: 110, fast: 170, unit: '단어/분' as const },
};

const HANGUL = /[\uAC00-\uD7A3]/g;
const LATIN_WORD = /[A-Za-z]+(?:'[A-Za-z]+)?/g;

export function detectLanguage(text: string): 'ko' | 'en' | 'other' {
  const ko = (text.match(HANGUL) || []).length;
  const en = (text.match(LATIN_WORD) || []).length;
  if (ko === 0 && en === 0) return 'other';
  return ko >= en ? 'ko' : 'en';
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[“”"(),!?;:·]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.,]+|,+$/g, ''))
    .filter(Boolean);
}

function countPhrase(text: string, phrase: string): number {
  let n = 0;
  let i = text.indexOf(phrase);
  while (i !== -1) {
    n++;
    i = text.indexOf(phrase, i + phrase.length);
  }
  return n;
}

export function splitSentences(text: string): string[] {
  // lookbehind 없이 구현 (Hermes 엔진 호환): 문장 끝 뒤에 구분자를 넣고 자릅니다.
  return text
    .replace(/([.!?。？！])\s+/g, '$1\u0000')
    .replace(/((?:니다|어요|아요|에요|예요|해요|세요|까요|죠|었다|았다|했다|이다|한다))\s+(?=[가-힣A-Z])/g, '$1\u0000')
    .split(/\u0000|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
}

export function speakingUnits(text: string): number {
  return (text.match(HANGUL) || []).length + (text.match(LATIN_WORD) || []).length;
}

export function countFillers(text: string, lang: 'ko' | 'en' | 'other') {
  const counts = new Map<string, number>();
  const toks = tokens(text);
  const add = (w: string, n = 1) => counts.set(w, (counts.get(w) || 0) + n);
  if (lang === 'en') {
    for (const t of toks) if (FILLERS_EN.includes(t.replace(/\.+$/, ''))) add(t.replace(/\.+$/, ''));
    const lower = text.toLowerCase();
    for (const p of FILLER_PHRASES_EN) {
      const c = countPhrase(lower, p);
      if (c) add(p, c);
    }
  } else {
    for (const t of toks) {
      const bare = t.replace(/[.…]+$/, '');
      if (VOCAL_FILLERS_KO.includes(t) || ['음', '으음', '어', '엄', '에'].includes(bare)) add(bare || t);
      else if (HABIT_WORDS_KO.includes(bare)) add(bare);
    }
  }
  const list = [...counts.entries()].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count);
  return { total: list.reduce((s, x) => s + x.count, 0), top: list.slice(0, 5) };
}

export function countHedges(text: string, lang: 'ko' | 'en' | 'other'): number {
  const lower = text.toLowerCase();
  const list = lang === 'en' ? HEDGES_EN : HEDGES_KO;
  return list.reduce((s, h) => s + countPhrase(lower, h), 0);
}

/** "그 그", "저는 저는" 같은 즉시 반복 */
export function countRepeats(text: string): number {
  const toks = tokens(text);
  let n = 0;
  for (let i = 1; i < toks.length; i++) if (toks[i] === toks[i - 1] && toks[i].length <= 6) n++;
  return n;
}

export function speakerStats(segments: Segment[]): SpeakerStat[] {
  const map = new Map<string, SpeakerStat & { chars: number }>();
  let total = 0;
  let prev = '';
  for (const s of segments) {
    const chars = s.text.replace(/\s/g, '').length;
    total += chars;
    const cur = map.get(s.speaker) ?? { speaker: s.speaker, share: 0, turns: 0, questions: 0, longestTurnChars: 0, chars: 0 };
    cur.chars += chars;
    if (s.speaker !== prev) cur.turns += 1;
    cur.questions += (s.text.match(/\?|？/g) || []).length;
    cur.longestTurnChars = Math.max(cur.longestTurnChars, chars);
    map.set(s.speaker, cur);
    prev = s.speaker;
  }
  return [...map.values()]
    .map(({ chars, ...rest }) => ({ ...rest, share: total ? chars / total : 0 }))
    .sort((a, b) => b.share - a.share);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 지표 → 0~100 전달력 점수. 감점 규칙은 docs/METRICS.md 에 표로 정리돼 있습니다. */
export function deliveryScore(m: Omit<SpeechMetrics, 'deliveryScore'>): number {
  let score = 100;
  const band = m.language === 'en' ? RATE_BANDS.en : RATE_BANDS.ko;
  if (m.rate > 0) {
    if (m.rate < band.slow) score -= clamp(((band.slow - m.rate) / band.slow) * 60, 0, 20);
    if (m.rate > band.fast) score -= clamp(((m.rate - band.fast) / band.fast) * 80, 0, 25);
  }
  score -= clamp((m.fillersPerMin - 2) * 3, 0, 25);
  score -= clamp(m.hedgeCount * 1.5, 0, 10);
  score -= clamp(m.repeatCount * 2, 0, 10);
  score -= clamp(m.longSentenceRatio * 15, 0, 10);
  const a = m.acoustic;
  if (a?.measured) {
    if (a.silenceRatio > 0.45) score -= clamp((a.silenceRatio - 0.45) * 60, 0, 15);
    if (a.silenceRatio < 0.06 && a.durationSec > 20) score -= 5; // 쉼 없이 몰아치기
    score -= clamp((a.longPauses - 1) * 2, 0, 10);
    if (a.levelVariation < 0.04 && a.durationSec > 15) score -= 6; // 단조로움
  }
  return Math.round(clamp(score, 20, 100));
}

export function computeMetrics(input: {
  transcript: string;
  durationSec: number;
  acoustic?: AcousticStats;
  segments?: Segment[];
  /** 대화 모드에서 '나'로 지정된 화자 – 지정 시 그 화자의 말만으로 속도/군말 계산 */
  focusSpeaker?: string;
}): SpeechMetrics {
  const { transcript, segments, acoustic, focusSpeaker } = input;
  const ownText = focusSpeaker && segments?.length
    ? segments.filter((s) => s.speaker === focusSpeaker).map((s) => s.text).join(' ')
    : transcript;
  const language = detectLanguage(ownText || transcript);
  const minutes = Math.max(input.durationSec, 1) / 60;
  const units = language === 'en' ? (ownText.match(LATIN_WORD) || []).length : speakingUnits(ownText);
  // 대화 모드: 내 발화 비율만큼만 시간을 배분해 속도를 추정
  const share = focusSpeaker && segments?.length
    ? speakerStats(segments).find((s) => s.speaker === focusSpeaker)?.share ?? 1
    : 1;
  const rate = input.durationSec >= 3 && units > 0 ? Math.round(units / (minutes * Math.max(share, 0.1))) : 0;
  const band = language === 'en' ? RATE_BANDS.en : RATE_BANDS.ko;
  const rateBand: SpeechMetrics['rateBand'] = rate === 0 ? 'unknown' : rate < band.slow ? 'slow' : rate > band.fast ? 'fast' : 'good';
  const fillers = countFillers(ownText, language);
  const sentences = splitSentences(ownText);
  const lens = sentences.map((s) => s.replace(/\s/g, '').length);
  const avgSentenceLen = lens.length ? Math.round(lens.reduce((a, b) => a + b, 0) / lens.length) : 0;
  const longLimit = language === 'en' ? 140 : 70;
  const longSentenceRatio = lens.length ? lens.filter((l) => l > longLimit).length / lens.length : 0;

  const base: Omit<SpeechMetrics, 'deliveryScore'> = {
    language,
    rate,
    rateUnit: band.unit,
    rateBand,
    fillerCount: fillers.total,
    fillersPerMin: Math.round((fillers.total / (minutes * Math.max(share, 0.1))) * 10) / 10,
    topFillers: fillers.top,
    hedgeCount: countHedges(ownText, language),
    repeatCount: countRepeats(ownText),
    avgSentenceLen,
    longSentenceRatio: Math.round(longSentenceRatio * 100) / 100,
    questionCount: (ownText.match(/\?|？/g) || []).length,
    acoustic,
    speakers: segments && new Set(segments.map((s) => s.speaker)).size > 1 ? speakerStats(segments) : undefined,
  };
  return { ...base, deliveryScore: deliveryScore(base) };
}

/** 두 세션 비교 (재도전 전/후) */
export function compareMetrics(before: SpeechMetrics, after: SpeechMetrics) {
  return {
    deliveryDelta: after.deliveryScore - before.deliveryScore,
    fillerDelta: Math.round((after.fillersPerMin - before.fillersPerMin) * 10) / 10,
    rateDelta: after.rate - before.rate,
  };
}

export function rateBandLabel(b: SpeechMetrics['rateBand']): string {
  return { slow: '느림', good: '적정', fast: '빠름', unknown: '측정 불가' }[b];
}
