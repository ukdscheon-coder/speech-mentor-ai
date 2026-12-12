import type { Config } from '@netlify/functions';
import { isModeId } from '../src/core/modes';
import type { CoachRequest } from '../src/core/types';
import { aiAvailable, generateJson } from './_lib/ai';
import { demoReport } from './_lib/demo';
import { HttpError, handler, json, rateLimit, readJson } from './_lib/http';
import { normalizeReport } from './_lib/normalize';
import { coachPrompt } from './_lib/prompts';
import { coachSchema } from './_lib/schemas';
import { MODES } from '../src/core/modes';

/** POST /api/coach CoachRequest → CoachReport (내용 + 전달 종합 멘토링 리포트) */
export default handler(async (req) => {
  const body = await readJson<CoachRequest>(req);
  if (!isModeId(body.mode)) throw new HttpError(400, '알 수 없는 모드입니다.');
  if (typeof body.transcript !== 'string' || !body.metrics) throw new HttpError(400, 'transcript 와 metrics 가 필요합니다.');
  body.context = body.context ?? {};
  if (!aiAvailable()) return json(normalizeReport(demoReport(body), body, true));
  const extra = body.mode === 'proof' ? 'proof' : body.mode === 'conversation' ? 'conversation' : null;
  const schema = coachSchema(MODES[body.mode].rubric.map((r) => r.key), extra);
  const { data, model } = await generateJson<unknown>({ ...coachPrompt(body), schema, temperature: 0.5 });
  return json({ ...normalizeReport(data, body, false), model });
}, { perMinute: 20 });

export const config: Config = { path: '/api/coach', method: ['POST', 'OPTIONS'], rateLimit: rateLimit(20) };
