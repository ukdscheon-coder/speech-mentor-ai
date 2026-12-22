import { firebaseConfigured } from '../auth.js';
import { getConfiguredModels } from '../../lib/claude.js';
import { json } from '../util.js';

export default async function health(request, env) {
  const ai = Boolean(env.ANTHROPIC_API_KEY);
  const tts = Boolean(env.GEMINI_API_KEY);
  const models = getConfiguredModels(env);
  return json({
    ai,
    tts,
    history: env.AUTH_PROVIDER === 'firebase' ? firebaseConfigured(env) && Boolean(env.PRACTICE_DB) : Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY),
    freeMode: env.ALLOW_PAID_AI !== 'true',
    mode: ai ? 'ai' : 'free-local',
    interactiveGuest: true,
    model: models.fast,
    models,
  });
}
