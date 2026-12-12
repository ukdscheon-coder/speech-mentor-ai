import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/** 오늘의 문장을 따라 말한 날짜 목록. 기기 안에만 저장합니다. 최근 400일까지 보관합니다. */
const KEY = 'speech-coach/daily/v1';

async function readDone(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** 특정 날짜(dateKey)를 연습했는지 보고, 누르면 표시를 바꿉니다. */
export function useDailyDone(dateKey: string): [boolean, () => void] {
  const [done, setDone] = useState(false);

  useEffect(() => {
    let alive = true;
    readDone().then((list) => {
      if (alive) setDone(list.includes(dateKey));
    });
    return () => {
      alive = false;
    };
  }, [dateKey]);

  const toggle = () => {
    setDone((prev) => {
      const next = !prev;
      readDone().then((list) => {
        const set = new Set(list);
        if (next) set.add(dateKey);
        else set.delete(dateKey);
        AsyncStorage.setItem(KEY, JSON.stringify([...set].slice(-400))).catch(() => {});
      });
      return next;
    });
  };

  return [done, toggle];
}
