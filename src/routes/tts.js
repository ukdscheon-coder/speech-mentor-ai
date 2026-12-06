// POST /api/tts: neural voice. Order of preference:
//   1. Self-hosted open-source server (TTS_SERVER_URL), free, no paid key needed:
//      Kokoro-82M (Apache 2.0) for en, es, fr; MeloTTS (MIT) for ko, ja, zh. A Kokoro voice id
//      such as af_heart is forwarded as the voice.
//   2. Gemini TTS (GEMINI_API_KEY), only when paid AI is enabled.
// If neither is available the client falls back to the device voice.
import { json, readJson, methodNotAllowed, wavToPcm16, bytesToBase64 } from '../util.js';

const MODEL = 'gemini-2.5-flash-preview-tts';
const MELO_LANGS = new Set(['en', 'ko', 'ja', 'zh', 'es', 'fr']);

async function meloVoice(env, text, lang, voice) {
  const code = String(lang || 'en').split('-')[0].toLowerCase();
  if (!MELO_LANGS.has(code)) return null;
  const res = await fetch(`${env.TTS_SERVER_URL.replace(/\/$/, '')}/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 2000), lang: code, speed: 1.0, voice: voice || undefined }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`MeloTTS server returned ${res.status}`);
  const { pcm, sampleRate } = wavToPcm16(await res.arrayBuffer());
  return json({ audio: bytesToBase64(pcm), sampleRate, engine: 'melo' });
}

export default async function tts(request, env) {
  const bad = methodNotAllowed(request.method, 'POST');
  if (bad) return bad;

  const body = await readJson(request);
  const { prompt = '', voiceName = 'Charon' } = body;
  const text = String(body.text || prompt || '').trim();
  const freeVoice = /^[a-z]{2}_[a-z]+$/.test(String(voiceName)) ? String(voiceName) : '';
  if (!text) return json({ error: 'Send a prompt.' }, 400);

  if (env.TTS_SERVER_URL) {
    try {
      const free = await meloVoice(env, text, body.lang, freeVoice);
      if (free) return free;
    } catch (err) {
      console.error('MeloTTS failed, trying next option:', err?.message || err);
    }
  }

  if (!env.GEMINI_API_KEY) return json({ error: 'Neural voice is not configured.' }, 503);

  const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: String(prompt || text).slice(0, 4000) }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: freeVoice ? 'Charon' : String(voiceName) } } },
      },
    }),
  });
  if (!upstream.ok) return json({ error: `Neural voice failed (${upstream.status}).` }, 502);

  const data = await upstream.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part?.inlineData?.data) return json({ error: 'No audio returned.' }, 502);

  const rate = String(part.inlineData.mimeType || '').match(/rate=(\d+)/);
  return json({ audio: part.inlineData.data, sampleRate: rate ? parseInt(rate[1], 10) : 24000 });
}
