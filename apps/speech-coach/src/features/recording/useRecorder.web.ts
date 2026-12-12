/**
 * 웹(PWA) 녹음기 – MediaRecorder + Web Audio AnalyserNode.
 * 브라우저마다 지원 코덱이 달라 (iOS Safari: mp4, Chrome/Android: webm/opus) 지원 형식을 자동 선택합니다.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { LevelTracker } from './acoustics';
import type { RecorderApi, RecordingResult } from './types';

const INTERVAL = 100;
const CANDIDATES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/aac'];

function pickMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return CANDIDATES.find((m) => MediaRecorder.isTypeSupported?.(m));
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export function useRecorder(): RecorderApi {
  const [isRecording, setIsRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [elapsedSec, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);
  const tracker = useRef(new LevelTracker(INTERVAL));

  const cleanup = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    ctx.current?.close().catch(() => undefined);
    ctx.current = null;
    setIsRecording(false);
    setLevel(0);
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('이 브라우저는 녹음을 지원하지 않아요. 최신 Chrome 또는 Safari를 사용해 주세요.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      stream.current = s;
      const mimeType = pickMime();
      const r = new MediaRecorder(s, mimeType ? { mimeType, audioBitsPerSecond: 64000 } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.start(1000);
      rec.current = r;

      // 음량 측정
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ac = new AC();
      ctx.current = ac;
      const analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      ac.createMediaStreamSource(s).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      tracker.current.reset();
      startedAt.current = Date.now();
      setElapsed(0);
      timer.current = setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        const lv = Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-8) + 60) / 60));
        tracker.current.push(lv);
        setLevel(lv);
        setElapsed(Math.floor((Date.now() - startedAt.current) / 1000));
      }, INTERVAL);
      setIsRecording(true);
    } catch (e) {
      cleanup();
      setError((e as Error).name === 'NotAllowedError' ? '마이크 권한이 거부됐어요. 브라우저 주소창의 권한 설정에서 허용해 주세요.' : '마이크를 시작할 수 없어요.');
    }
  }, [cleanup]);

  const stop = useCallback(async (): Promise<RecordingResult | null> => {
    const r = rec.current;
    if (!r) return null;
    const durationSec = (Date.now() - startedAt.current) / 1000;
    const done = new Promise<void>((res) => (r.onstop = () => res()));
    if (r.state !== 'inactive') r.stop();
    await done;
    rec.current = null;
    const acoustic = tracker.current.stats(durationSec);
    cleanup();
    const type = (r.mimeType || chunks.current[0]?.type || 'audio/webm').split(';')[0];
    const blob = new Blob(chunks.current, { type });
    if (blob.size < 500) {
      setError('녹음된 소리가 없어요. 다시 시도해 주세요.');
      return null;
    }
    return { audio: { base64: await blobToBase64(blob), mimeType: type }, acoustic };
  }, [cleanup]);

  const cancel = useCallback(async () => {
    const r = rec.current;
    if (r && r.state !== 'inactive') r.stop();
    rec.current = null;
    cleanup();
  }, [cleanup]);

  return { isRecording, level, elapsedSec, start, stop, cancel, error };
}
