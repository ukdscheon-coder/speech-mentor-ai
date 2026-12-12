import type { AcousticStats } from '../../core/types';

/**
 * 녹음 중 일정 간격으로 수집한 음량 샘플(0~1)로 '말하는 방식' 통계를 계산합니다.
 * 텍스트 전사로는 알 수 없는 쉼·침묵·억양 변화(음량 변화)를 근사합니다.
 */
export class LevelTracker {
  private samples: number[] = [];
  constructor(private intervalMs: number) {}

  push(level: number) {
    if (Number.isFinite(level)) this.samples.push(Math.max(0, Math.min(1, level)));
  }

  reset() {
    this.samples = [];
  }

  stats(durationSec: number): AcousticStats {
    const xs = this.samples;
    if (xs.length < 10) return { durationSec, silenceRatio: 0, longPauses: 0, avgLevel: 0, levelVariation: 0, measured: false };
    // 적응형 임계값: 하위 20% (배경 소음) 와 상위 값 사이
    const sorted = [...xs].sort((a, b) => a - b);
    const noise = sorted[Math.floor(sorted.length * 0.2)];
    const peak = sorted[Math.floor(sorted.length * 0.95)];
    const threshold = noise + (peak - noise) * 0.25;
    let silent = 0;
    let run = 0;
    let longPauses = 0;
    const longFrames = Math.ceil(2000 / this.intervalMs);
    const voiced: number[] = [];
    for (const x of xs) {
      if (x < threshold) {
        silent++;
        run++;
        if (run === longFrames) longPauses++;
      } else {
        run = 0;
        voiced.push(x);
      }
    }
    const mean = voiced.reduce((a, b) => a + b, 0) / Math.max(voiced.length, 1);
    const sd = Math.sqrt(voiced.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(voiced.length, 1));
    return {
      durationSec,
      silenceRatio: Math.round((silent / xs.length) * 100) / 100,
      longPauses,
      avgLevel: Math.round(mean * 100) / 100,
      levelVariation: Math.round(sd * 1000) / 1000,
      measured: peak - noise > 0.05,
    };
  }
}

/** dBFS(-160~0) → 0~1 */
export function dbToLevel(db: number | undefined): number {
  if (db === undefined || !Number.isFinite(db)) return 0;
  return Math.max(0, Math.min(1, (db + 60) / 60));
}
