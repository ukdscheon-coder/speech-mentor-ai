import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SessionRecord } from '../../core/types';

/**
 * 세션 기록 저장소 – 기기 안(AsyncStorage / 웹은 localStorage)에만 저장.
 * 음성 원본은 저장하지 않고 전사문·지표·리포트만 보관합니다 (개인정보 최소화).
 */
const KEY = 'speech-grok/sessions/v1';
const LIMIT = 200;
let cache: SessionRecord[] | null = null;
const listeners = new Set<() => void>();

export async function listSessions(): Promise<SessionRecord[]> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as SessionRecord[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

async function persist(list: SessionRecord[]) {
  cache = list.slice(0, LIMIT);
  await AsyncStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

export async function saveSession(s: SessionRecord) {
  const list = await listSessions();
  await persist([s, ...list.filter((x) => x.id !== s.id)]);
}

export async function getSession(id: string) {
  return (await listSessions()).find((s) => s.id === id) ?? null;
}

export async function deleteSession(id: string) {
  await persist((await listSessions()).filter((s) => s.id !== id));
}

export async function clearSessions() {
  await persist([]);
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
