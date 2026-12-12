import type { Config } from '@netlify/functions';
import { isModeId } from '../src/core/modes';
import type { AudioPayload, ModeId } from '../src/core/types';
import { aiAvailable, generateJson } from './_lib/ai';
import { demoTranscript } from './_lib/demo';
import { handler, json, rateLimit, readJson, str, validateAudio } from './_lib/http';
import { normalizeTranscript } from './_lib/normalize';
import { transcribePrompt } from './_lib/prompts';
import { transcriptSchema } from './_lib/schemas';

/** POST /api/transcribe { mode, audio:{base64,mimeType}, language? } → TranscriptResult */
export default handler(async (req) => {
  const body = await readJson<{ mode?: ModeId; audio?: AudioPayload; language?: string }>(req);
  const mode: ModeId = isModeId(body.mode) ? body.mode : 'presentation';
  const audio = validateAudio(body.audio);
  if (!aiAvailable()) return json(normalizeTranscript(demoTranscript(mode), true));
  const p = transcribePrompt(mode, str(body.language, 10));
  const { data, model } = await generateJson<unknown>({ ...p, audio, schema: transcriptSchema, temperature: 0 });
  return json({ ...normalizeTranscript(data, false), model });
}, { perMinute: 20 });

export const config: Config = { path: '/api/transcribe', method: ['POST', 'OPTIONS'], rateLimit: rateLimit(20) };
