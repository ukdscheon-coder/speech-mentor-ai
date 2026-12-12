import { DEFAULT_MAX_TURNS } from '../../core/modes';
import type { ModeId, SessionContext } from '../../core/types';

/** 설정 화면 → 세션 화면으로 넘기는 초안 (긴 자료를 URL 파라미터로 넘기지 않기 위해 메모리에 보관) */
export interface Draft {
  mode: ModeId;
  scenarioId: string;
  context: SessionContext;
  maxTurns: number;
  retryOf?: string;
  /** 재도전 시 화면 상단에 보여 줄 집중 포인트 */
  focus?: string;
}

let current: Draft | null = null;

export function setDraft(d: Draft) {
  current = d;
}

export function getDraft(mode: ModeId): Draft {
  if (current && current.mode === mode) return current;
  return { mode, scenarioId: '', context: {}, maxTurns: DEFAULT_MAX_TURNS };
}

export function currentDraft(): Draft | null {
  return current;
}
