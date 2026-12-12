import type { Config } from '@netlify/functions';
import { aiAvailable, modelName, provider } from './_lib/ai';
import { handler, json } from './_lib/http';

/** GET /api/health – 앱이 시작할 때 AI 연결 상태(실제/데모)를 확인 */
export default handler(async () =>
  json({ ok: true, ai: aiAvailable() ? provider() : 'demo', model: aiAvailable() ? modelName() : null, version: '1.0.0' }),
);

export const config: Config = { path: '/api/health' };
