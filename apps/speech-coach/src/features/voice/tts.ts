import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { LANGUAGES, type LangCode } from '../../core/languages';
import { api } from '../../services/api';

/**
 * 질문을 소리 내어 읽기.
 * - 웹: 서버의 Chirp 3: HD 언어별 대표 음성을 먼저 씁니다. 서버 음성이 꺼져 있거나 실패하면 기기 음성으로 바꿉니다.
 * - 네이티브: 기기 음성(언어 코드 지정). 네이티브에서 서버 음성을 재생하는 기능은 다음 단계입니다.
 */
let audio: HTMLAudioElement | null = null;
let serverVoiceDown = false;

export async function speak(text: string, lang: LangCode = 'ko', onDone?: () => void, gender: 'female' | 'male' = 'female') {
  stopSpeaking();
  const clean = text.replace(/^\(데모\)\s*/, '').trim();
  if (!clean) {
    onDone?.();
    return;
  }
  if (Platform.OS === 'web' && !serverVoiceDown && typeof Audio !== 'undefined') {
    try {
      const r = await api.tts(clean, lang, gender);
      const a = new Audio(`data:${r.mime};base64,${r.audio}`);
      audio = a;
      a.onended = () => {
        audio = null;
        onDone?.();
      };
      a.onerror = () => {
        audio = null;
        onDone?.();
      };
      await a.play();
      return;
    } catch {
      serverVoiceDown = true; // 이번 방문 동안에는 기기 음성을 씁니다
    }
  }
  Speech.speak(clean, { language: LANGUAGES[lang].ttsLocale, rate: 0.92, onDone, onStopped: onDone, onError: onDone });
}

export function stopSpeaking() {
  Speech.stop();
  if (audio) {
    audio.pause();
    audio = null;
  }
}
