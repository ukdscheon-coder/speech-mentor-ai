import type { AudioPayload } from '../../src/core/types';

/** 공통 HTTP 유틸: JSON 응답, CORS(네이티브 앱에서 호출), 입력 검증 */
export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
  });
}

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function readJson<T>(req: Request): Promise<T> {
  if (req.method !== 'POST') throw new HttpError(405, 'POST만 지원합니다.');
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, '요청 본문이 올바른 JSON이 아닙니다.');
  }
}

/** 핸들러 래퍼: OPTIONS 처리 + 에러를 JSON으로 변환 (스택/비밀값은 노출하지 않음) */
export function handler(fn: (req: Request) => Promise<Response>, opts: { perMinute?: number } = {}) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const ip = clientIp(req);
    if (!ip || !allowRequest(`${new URL(req.url).pathname}|${ip}`, opts.perMinute ?? DEFAULT_PER_MINUTE)) {
      return json({ error: '요청이 너무 많아요. 1분 뒤 다시 시도해 주세요.' }, 429);
    }
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error('[speech-grok]', e instanceof Error ? e.message : e);
      return json({ error: 'AI 분석 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.' }, 502);
    }
  };
}

/* ---------- IP 기준 요청 제한 (서버리스 인스턴스 단위, 최선 노력) ----------
 * 인스턴스가 여러 개면 각자 집계합니다. 정확한 제한이 필요하면 KV/Redis 같은 공유 저장소로 옮기세요.
 * AI 비용 폭주를 1차로 막는 용도입니다. */
export const DEFAULT_PER_MINUTE = 30;
const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return fwd || req.headers.get('x-real-ip') || req.headers.get('x-vercel-forwarded-for') || 'unknown';
}

export function allowRequest(key: string, limit: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  }
  return true;
}

export const MAX_AUDIO_BASE64 = 5_500_000; // 6MB 요청 한도 안쪽

export function str(v: unknown, max = 20000): string {
  return typeof v === 'string' ? v.slice(0, max) : '';
}

/** 함수별 IP 기준 요청 제한 (AI 비용 폭주 방지) */
export const rateLimit = (perMinute: number) => ({
  windowLimit: perMinute,
  windowSize: 60,
  aggregateBy: ['ip', 'domain'] as ('ip' | 'domain')[],
});

export function validateAudio(a: AudioPayload | undefined): AudioPayload {
  if (!a || typeof a.base64 !== 'string' || a.base64.length < 100) throw new HttpError(400, '녹음 데이터가 없습니다.');
  if (a.base64.length > MAX_AUDIO_BASE64) throw new HttpError(413, '녹음이 너무 깁니다. 5분 이내로 녹음해 주세요.');
  return { base64: a.base64.replace(/^data:[^,]+,/, ''), mimeType: str(a.mimeType, 60) || 'audio/webm' };
}

