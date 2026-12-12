import { useEffect, useState } from 'react';
import type { SessionRecord } from '../../core/types';
import { listSessions, subscribe } from './store';

export function useSessions() {
  const [sessions, setSessions] = useState<SessionRecord[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => listSessions().then((s) => alive && setSessions([...s]));
    load();
    const off = subscribe(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return sessions;
}
