import type { Config } from '@netlify/functions';
import { DEFAULT_MAX_TURNS } from '../src/core/modes';
import type { TurnRequest } from '../src/core/types';
import { aiAvailable, generateJson } from './_lib/ai';
import { demoTurn } from './_lib/demo';
import { HttpError, handler, json, rateLimit, readJson, str, validateAudio } from './_lib/http';
import { normalizeTurn } from './_lib/normalize';
import { turnPrompt } from './_lib/prompts';
import { turnSchema } from './_lib/schemas';

/**
 * POST /api/turn – 양방향 대화의 한 턴.
 * 사용자 음성 답변을 [전사 + 평가 + 다음 질문 생성] 을 한 번의 AI 호출로 처리해 지연을 최소화합니다.
 */
export default handler(async (req) => {
  const body = await readJson<TurnRequest>(req);
  if (body.mode !== 'interview' && body.mode !== 'proof') throw new HttpError(400, '양방향 모드는 interview / proof 입니다.');
  const turnReq: TurnRequest = {
    mode: body.mode,
    scenarioId: str(body.scenarioId, 40),
    context: body.context ?? {},
    history: Array.isArray(body.history) ? body.history.slice(-30) : [],
    audio: body.audio ? validateAudio(body.audio) : undefined,
    text: str(body.text, 4000) || undefined,
    maxTurns: Math.min(Math.max(Number(body.maxTurns) || DEFAULT_MAX_TURNS, 1), 12),
  };
  if (!aiAvailable()) return json(normalizeTurn(demoTurn(turnReq), true, turnReq.text));
  const { data, model } = await generateJson<unknown>({
    ...turnPrompt(turnReq),
    audio: turnReq.audio,
    schema: turnSchema,
    temperature: 0.6,
    thinking: 'low',
    timeoutMs: 40_000,
  });
  return json({ ...normalizeTurn(data, false, turnReq.text), model });
}, { perMinute: 30 });

export const config: Config = { path: '/api/turn', method: ['POST', 'OPTIONS'], rateLimit: rateLimit(30) };
