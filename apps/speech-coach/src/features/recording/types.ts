import type { AcousticStats, AudioPayload } from '../../core/types';

export interface RecordingResult {
  audio: AudioPayload;
  acoustic: AcousticStats;
}

export interface RecorderApi {
  isRecording: boolean;
  /** 0~1 현재 음량 (레벨 미터 표시용) */
  level: number;
  elapsedSec: number;
  start: () => Promise<void>;
  stop: () => Promise<RecordingResult | null>;
  cancel: () => Promise<void>;
  error: string | null;
}
