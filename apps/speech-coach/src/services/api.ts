import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { AudioPayload, CoachReport, CoachRequest, ModeId, TranscriptResult, TurnRequest, TurnResponse } from '../core/types';

/**
 * 서버리스 API 클라이언트.
 * - 웹(PWA): 같은 도메인의 /api/* 호출
 * - 네이티브 앱: app.json extra.apiBase (또는 EXPO_PUBLIC_API_BASE) 의 Netlify 주소 호출
 */
const NATIVE_BASE =
  process.env.EXPO_PUBLIC_API_BASE ?? (Constants.expoConfig?.extra as { apiBase?: string } | undefined)?.apiBase ?? 'https://speech-coach-studio.vercel.app';

export const API_BASE = Platform.OS === 'web' ? (process.env.EXPO_PUBLIC_API_BASE ?? '') : NATIVE_BASE;

export class ApiError extends Error {}

async function call<T>(path: string, body?: unknown, timeoutMs = 60_000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 429) throw new ApiError('요청이 너무 많아요. 1분 뒤에 다시 시도해 주세요.');
      throw new ApiError((data as { error?: string }).error ?? `서버 오류 (${res.status})`);
    }
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if ((e as Error).name === 'AbortError') throw new ApiError('응답이 너무 오래 걸려요. 네트워크를 확인하고 다시 시도해 주세요.');
    throw new ApiError('서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.');
  } finally {
    clearTimeout(timer);
  }
}

export interface Health {
  ok: boolean;
  ai: string;
  model: string | null;
}

export const api = {
  health: () => call<Health>('/api/health', undefined, 8000),
  transcribe: (mode: ModeId, audio: AudioPayload, language?: string) =>
    call<TranscriptResult>('/api/transcribe', { mode, audio, language }),
  coach: (req: CoachRequest) => call<CoachReport>('/api/coach', req),
  turn: (req: TurnRequest) => call<TurnResponse>('/api/turn', req, 55_000),
  tts: (text: string, lang: string, gender: 'female' | 'male' = 'female') =>
    call<{ audio: string; mime: string; voice: string }>('/api/tts', { text, lang, gender }, 20_000),
};
