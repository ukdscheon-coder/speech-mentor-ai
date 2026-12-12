import { MODES } from '../../src/core/modes';
import type { CoachReport, CoachRequest, Segment, TranscriptResult, TurnResponse } from '../../src/core/types';

const s = (v: unknown, d = '') => (typeof v === 'string' ? v.trim() : d);
/** 앱이 따옴표로 감싸 보여 주므로 AI가 붙인 따옴표는 제거 */
const unquote = (v: string) => v.replace(/^["'“”‘’「」]+|["'“”‘’「」]+$/g, '').trim();
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => s(x)).filter(Boolean) : []);
const num = (v: unknown, d = 0) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : d;
};

export function normalizeTranscript(raw: any, demo: boolean): TranscriptResult {
  const segments: Segment[] = (Array.isArray(raw?.segments) ? raw.segments : [])
    .map((x: any) => ({ speaker: s(x?.speaker, '나') || '나', text: s(x?.text) }))
    .filter((x: Segment) => x.text);
  const lang = raw?.language === 'en' || raw?.language === 'other' ? raw.language : 'ko';
  return { transcript: segments.map((x) => x.text).join(' '), segments, language: lang, demo };
}

/**
 * LLM 출력을 신뢰 가능한 리포트로 정규화.
 * - 평가 축이 빠지면 채우고, 모르는 축은 버림
 * - '전달력(delivery)'은 결정론적 지표 70% + AI 30% 로 고정 (측정 가능한 건 측정값을 따름)
 * - 종합 점수는 서버에서 평균 계산 (LLM 산수에 의존하지 않음)
 */
export function normalizeReport(raw: any, req: CoachRequest, demo: boolean): CoachReport {
  const rubric = MODES[req.mode].rubric;
  const byKey = new Map<string, any>((Array.isArray(raw?.scores) ? raw.scores : []).map((x: any) => [x?.key, x]));
  const scores = rubric.map((r) => {
    const x = byKey.get(r.key);
    let score = num(x?.score, 60);
    if (r.key === 'delivery') score = Math.round(req.metrics.deliveryScore * 0.7 + score * 0.3);
    return { key: r.key, label: r.label, score, comment: s(x?.comment, '') };
  });
  const overall = Math.round(scores.reduce((a, b) => a + b.score, 0) / scores.length);
  const report: CoachReport = {
    overall,
    headline: s(raw?.headline, '분석이 완료됐어요.'),
    scores,
    strengths: arr(raw?.strengths).slice(0, 4),
    topFix: {
      title: s(raw?.topFix?.title, '핵심 먼저 말하기'),
      why: s(raw?.topFix?.why),
      how: s(raw?.topFix?.how),
      example: unquote(s(raw?.topFix?.example)),
    },
    rewrite: raw?.rewrite?.before && raw?.rewrite?.after ? { before: unquote(s(raw.rewrite.before)), after: unquote(s(raw.rewrite.after)) } : undefined,
    drills: arr(raw?.drills).slice(0, 3),
    nextGoal: s(raw?.nextGoal, '다음에는 핵심 메시지를 첫 문장에 말해 보세요.'),
    demo,
  };
  if (req.mode === 'proof' && raw?.understanding) {
    const u = raw.understanding;
    report.understanding = {
      level: ['surface', 'working', 'deep'].includes(u.level) ? u.level : 'working',
      verifiedPoints: arr(u.verifiedPoints),
      gaps: arr(u.gaps),
      ownershipSignal: ['low', 'medium', 'high'].includes(u.ownershipSignal) ? u.ownershipSignal : 'medium',
      ownershipReason: s(u.ownershipReason),
    };
  }
  if (req.mode === 'conversation' && raw?.conversation) {
    report.conversation = {
      balance: s(raw.conversation.balance),
      listening: s(raw.conversation.listening),
      pivotalMoment: s(raw.conversation.pivotalMoment),
    };
  }
  return report;
}

export function normalizeTurn(raw: any, demo: boolean, typed?: string): TurnResponse {
  const kinds = ['opening', 'follow_up', 'challenge', 'new_topic', 'closing'] as const;
  const kind = kinds.includes(raw?.next?.kind) ? raw.next.kind : 'follow_up';
  return {
    userTranscript: s(raw?.userTranscript) || typed || '',
    feedback: s(raw?.feedback),
    turnScore: num(raw?.turnScore, 0),
    next: { question: s(raw?.next?.question, '조금 더 자세히 설명해 주시겠어요?'), intent: s(raw?.next?.intent), kind },
    done: Boolean(raw?.done) || kind === 'closing',
    demo,
  };
}
