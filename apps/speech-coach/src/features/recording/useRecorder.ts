/**
 * 네이티브(iOS/Android) 녹음기 – expo-audio.
 * 웹은 같은 폴더의 useRecorder.web.ts 가 자동으로 대신 쓰입니다 (Metro 플랫폼 확장자).
 */
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LevelTracker, dbToLevel } from './acoustics';
import type { RecorderApi, RecordingResult } from './types';

const INTERVAL = 100;
// 음성 분석에는 모노 64kbps 면 충분 – 업로드 크기를 줄여 응답 속도 향상
const OPTIONS: RecordingOptions = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000, isMeteringEnabled: true };

export function useRecorder(): RecorderApi {
  const recorder = useAudioRecorder(OPTIONS);
  const state = useAudioRecorderState(recorder, INTERVAL);
  const tracker = useRef(new LevelTracker(INTERVAL));
  const [error, setError] = useState<string | null>(null);
  const level = dbToLevel(state.metering);

  useEffect(() => {
    if (state.isRecording) tracker.current.push(level);
  }, [state.durationMillis, state.isRecording, level]);

  const start = useCallback(async () => {
    setError(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError('마이크 권한이 필요해요. 설정에서 마이크 접근을 허용해 주세요.');
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    tracker.current.reset();
    await recorder.prepareToRecordAsync();
    recorder.record();
  }, [recorder]);

  const stop = useCallback(async (): Promise<RecordingResult | null> => {
    const durationSec = (recorder.getStatus?.().durationMillis ?? state.durationMillis) / 1000;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const uri = recorder.uri;
    if (!uri) {
      setError('녹음 파일을 찾을 수 없어요.');
      return null;
    }
    const base64 = await new File(uri).base64();
    const mimeType = uri.endsWith('.m4a') || uri.endsWith('.mp4') ? 'audio/mp4' : uri.endsWith('.3gp') ? 'audio/3gpp' : 'audio/mp4';
    return { audio: { base64, mimeType }, acoustic: tracker.current.stats(durationSec) };
  }, [recorder, state.durationMillis]);

  const cancel = useCallback(async () => {
    if (state.isRecording) await recorder.stop();
    tracker.current.reset();
  }, [recorder, state.isRecording]);

  return { isRecording: state.isRecording, level, elapsedSec: Math.floor(state.durationMillis / 1000), start, stop, cancel, error };
}
