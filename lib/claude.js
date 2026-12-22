// Anthropic Messages API wrapper for Cloudflare Workers with tiering, timeout & automatic fallback.
const API_URL = 'https://api.anthropic.com/v1/messages';

// Dec 2026 recommended production defaults:
// - fast: claude-haiku-5-5 (fastest, $0.10/$0.50 MTok, 1M context) for real-time coaching & interactive turns
// - quality: claude-sonnet-5-6 (best speed/intelligence balance, $2/$10 MTok) for deep script directing
export const DEFAULT_FAST_MODEL = 'claude-haiku-5-5';
export const DEFAULT_QUALITY_MODEL = 'claude-sonnet-5-6';
const RETRYABLE_FALLBACK = new Set([404, 429, 500, 502, 503, 504, 529]);

export function hasClaude(env) {
  return Boolean(env.ANTHROPIC_API_KEY);
}

export function getConfiguredModels(env = {}) {
  return {
    fast: env.ANTHROPIC_MODEL || DEFAULT_FAST_MODEL,
    quality: env.ANTHROPIC_QUALITY_MODEL || DEFAULT_QUALITY_MODEL,
    tts: env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts',
  };
}

async function requestClaude(env, model, { system, content, maxTokens, timeoutMs }) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const detail = await res.text();
    const err = new Error(`Claude API ${res.status}: ${detail.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  return (data.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n');
}

export async function callClaude(env, { system, content, maxTokens = 2000, tier = 'fast', timeoutMs = 25000 }) {
  if (!env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set');

  const models = getConfiguredModels(env);
  const primary = tier === 'quality' ? models.quality : models.fast;
  const fallback = primary === models.fast ? null : models.fast;

  try {
    return await requestClaude(env, primary, { system, content, maxTokens, timeoutMs });
  } catch (err) {
    if (fallback && RETRYABLE_FALLBACK.has(err?.status)) {
      return await requestClaude(env, fallback, { system, content, maxTokens, timeoutMs });
    }
    throw err;
  }
}
