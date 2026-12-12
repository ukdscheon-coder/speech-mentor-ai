import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { guessUiLang, isLangCode, type LangCode } from '../../core/languages';

/** 화면 언어 설정. 기기 안에만 저장합니다. 처음에는 기기 로케일로 정합니다. */
const KEY = 'speech-coach/settings/v1';
let cache: { uiLang: LangCode } | null = null;
const listeners = new Set<() => void>();

function deviceLocale(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return undefined;
  }
}

export async function loadSettings(): Promise<{ uiLang: LangCode }> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as { uiLang?: unknown }) : {};
    cache = { uiLang: isLangCode(saved.uiLang) ? saved.uiLang : guessUiLang(deviceLocale()) };
  } catch {
    cache = { uiLang: guessUiLang(deviceLocale()) };
  }
  return cache;
}

export async function setUiLang(uiLang: LangCode) {
  cache = { uiLang };
  await AsyncStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

export function useUiLang(): LangCode {
  const [lang, setLang] = useState<LangCode>(cache?.uiLang ?? guessUiLang(deviceLocale()));
  useEffect(() => {
    let alive = true;
    loadSettings().then((s) => {
      if (alive) setLang(s.uiLang);
    });
    const sync = () => {
      if (alive && cache) setLang(cache.uiLang);
    };
    listeners.add(sync);
    return () => {
      alive = false;
      listeners.delete(sync);
    };
  }, []);
  return lang;
}
