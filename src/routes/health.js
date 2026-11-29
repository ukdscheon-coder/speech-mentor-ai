import { firebaseConfigured } from '../auth.js';
import { json } from '../util.js';

export default async function health(request, env) {
  return json({
    ai: Boolean(env.ANTHROPIC_API_KEY),
    tts: Boolean(env.GEMINI_API_KEY),
    history: env.AUTH_PROVIDER === 'firebase' ? firebaseConfigured(env) && Boolean(env.PRACTICE_DB) : Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY),
    freeMode: env.ALLOW_PAID_AI !== 'true',
    model: env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
  });
}
