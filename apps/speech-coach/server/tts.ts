import type { Config } from '@netlify/functions';
import { isLangCode, type LangCode } from '../src/core/languages';
import { HttpError, handler, json, rateLimit, readJson, str } from './_lib/http';
import { TTS_MAX_CHARS, synthesize, ttsAvailable, type Gender } from './_lib/tts';

/** POST /api/tts  { text, lang, gender } → { audio(base64 mp3), mime, voice } */
export default handler(async (req) => {
  const body = await readJson<{ text?: unknown; lang?: unknown; gender?: unknown }>(req);
  const text = str(body.text, TTS_MAX_CHARS).trim();
  if (!text) throw new HttpError(400, '읽을 문장이 없습니다.');
  if (!ttsAvailable()) throw new HttpError(503, '서버 음성이 꺼져 있어요. 기기 음성을 사용합니다.');
  const lang: LangCode = isLangCode(body.lang) ? body.lang : 'ko';
  const gender: Gender = body.gender === 'male' ? 'male' : 'female';
  return json(await synthesize(text, lang, gender));
}, { perMinute: 60 });

export const config: Config = { path: '/api/tts', method: ['POST', 'OPTIONS'], rateLimit: rateLimit(60) };
