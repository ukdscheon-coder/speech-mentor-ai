// POST /api/tts: neural voice proxy (Gemini 3.8 Flash-Lite TTS with fallback). The key stays in the Worker.
import { json, readJson, methodNotAllowed } from '../util.js';

const DEFAULT_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const FALLBACK_TTS_MODEL = 'gemini-2.5-flash-preview-tts';

async function requestTts(apiKey, model, prompt, voiceName) {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: String(prompt).slice(0, 4000) }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: String(voiceName) } } },
      },
    }),
    signal: AbortSignal.timeout(20000),
  });
}

export default async function tts(request, env) {
  const bad = methodNotAllowed(request.method, 'POST');
  if (bad) return bad;
  if (!env.GEMINI_API_KEY) return json({ error: 'Neural voice is not configured.' }, 503);

  const { prompt = '', voiceName = 'Charon' } = await readJson(request);
  if (!String(prompt).trim()) return json({ error: 'Send a prompt.' }, 400);

  const primary = env.GEMINI_TTS_MODEL || DEFAULT_TTS_MODEL;
  let upstream = await requestTts(env.GEMINI_API_KEY, primary, prompt, voiceName);
  if (!upstream.ok && [404, 429, 503].includes(upstream.status) && primary !== FALLBACK_TTS_MODEL) {
    upstream = await requestTts(env.GEMINI_API_KEY, FALLBACK_TTS_MODEL, prompt, voiceName);
  }
  if (!upstream.ok) return json({ error: `Neural voice failed (${upstream.status}).` }, 502);

  const data = await upstream.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part?.inlineData?.data) return json({ error: 'No audio returned.' }, 502);

  const rate = String(part.inlineData.mimeType || '').match(/rate=(\d+)/);
  return json({ audio: part.inlineData.data, sampleRate: rate ? parseInt(rate[1], 10) : 24000 });
}
