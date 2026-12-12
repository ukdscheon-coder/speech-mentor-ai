import { computeMetrics } from '../../core/metrics';
import { MODES, getScenario } from '../../core/modes';
import { recurringIssues } from '../../core/progress';
import type { AcousticStats, DialogueTurn, SessionRecord } from '../../core/types';
import { api } from '../../services/api';
import type { RecordingResult } from '../recording/types';
import { listSessions, newId, saveSession } from '../sessions/store';
import type { Draft } from './draft';

/**
 * 코칭 파이프라인 (docs/ARCHITECTURE.md 의 시퀀스 다이어그램 참고)
 *  단방향: 녹음 → /api/transcribe → computeMetrics(로컬) → /api/coach → 저장
 *  양방향: 턴마다 /api/turn (전사+평가+다음 질문) → 종료 시 computeMetrics → /api/coach → 저장
 */

export type Stage = 'transcribing' | 'measuring' | 'coaching' | 'saving';

async function recurring(): Promise<string[]> {
  return recurringIssues(await listSessions()).map((i) => i.label);
}

function titleFor(d: Draft) {
  const sc = getScenario(d.mode, d.scenarioId);
  return d.context.topic?.trim() || `${MODES[d.mode].title} · ${sc.label}`;
}

export async function runMonologue(d: Draft, rec: RecordingResult, onStage: (s: Stage) => void): Promise<SessionRecord> {
  const sc = getScenario(d.mode, d.scenarioId);
  onStage('transcribing');
  const tr = await api.transcribe(d.mode, rec.audio, sc.language);
  if (!tr.transcript.trim()) throw new Error('말소리를 인식하지 못했어요. 마이크 가까이에서 다시 말해 주세요.');
  onStage('measuring');
  const metrics = computeMetrics({
    transcript: tr.transcript,
    durationSec: rec.acoustic.durationSec,
    acoustic: rec.acoustic,
    segments: tr.segments,
  });
  onStage('coaching');
  const report = await api.coach({
    mode: d.mode,
    scenarioId: sc.id,
    context: d.context,
    transcript: tr.transcript,
    segments: tr.segments,
    metrics,
    recurringIssues: await recurring(),
  });
  onStage('saving');
  const record: SessionRecord = {
    id: newId(),
    createdAt: Date.now(),
    mode: d.mode,
    scenarioId: sc.id,
    title: titleFor(d),
    context: d.context,
    transcript: tr.transcript,
    segments: tr.segments,
    metrics,
    report,
    retryOf: d.retryOf,
  };
  await saveSession(record);
  return record;
}

/** 여러 답변 녹음의 음향 통계를 길이 가중 평균으로 합치기 */
export function mergeAcoustics(list: AcousticStats[]): AcousticStats | undefined {
  const xs = list.filter((a) => a.measured);
  if (!xs.length) return undefined;
  const total = xs.reduce((s, a) => s + a.durationSec, 0) || 1;
  const w = (f: (a: AcousticStats) => number) => xs.reduce((s, a) => s + f(a) * a.durationSec, 0) / total;
  return {
    durationSec: list.reduce((s, a) => s + a.durationSec, 0),
    silenceRatio: Math.round(w((a) => a.silenceRatio) * 100) / 100,
    longPauses: xs.reduce((s, a) => s + a.longPauses, 0),
    avgLevel: Math.round(w((a) => a.avgLevel) * 100) / 100,
    levelVariation: Math.round(w((a) => a.levelVariation) * 1000) / 1000,
    measured: true,
  };
}

export async function finishDialogue(
  d: Draft,
  turns: DialogueTurn[],
  acoustics: AcousticStats[],
  onStage: (s: Stage) => void,
): Promise<SessionRecord> {
  const sc = getScenario(d.mode, d.scenarioId);
  const answers = turns.filter((t) => t.role === 'user').map((t) => t.text);
  const transcript = answers.join('\n');
  if (!transcript.trim()) throw new Error('답변이 없어 리포트를 만들 수 없어요.');
  onStage('measuring');
  const durationSec = acoustics.reduce((s, a) => s + a.durationSec, 0);
  const metrics = computeMetrics({ transcript, durationSec, acoustic: mergeAcoustics(acoustics) });
  onStage('coaching');
  const report = await api.coach({
    mode: d.mode,
    scenarioId: sc.id,
    context: d.context,
    transcript,
    metrics,
    turns,
    recurringIssues: await recurring(),
  });
  onStage('saving');
  const record: SessionRecord = {
    id: newId(),
    createdAt: Date.now(),
    mode: d.mode,
    scenarioId: sc.id,
    title: titleFor(d),
    context: d.context,
    transcript,
    turns,
    metrics,
    report,
  };
  await saveSession(record);
  return record;
}

export const STAGE_LABEL: Record<Stage, string> = {
  transcribing: '말한 내용을 받아 적는 중…',
  measuring: '속도·군말·쉼을 측정하는 중…',
  coaching: 'AI 코치가 피드백을 작성하는 중…',
  saving: '기록을 저장하는 중…',
};
