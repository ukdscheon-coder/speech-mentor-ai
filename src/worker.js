// Speech Mentor AI on Cloudflare Workers.
// /api/* runs as Worker routes (AI agents, neural voice, local metrics, history). Everything else is served from public/.
import health from './routes/health.js';
import interactiveMentor from './routes/interactive-mentor.js';
import script from './routes/script.js';
import coach from './routes/coach.js';
import qa from './routes/qa.js';
import scenarios from './routes/scenarios.js';
import tts from './routes/tts.js';
import history from './routes/history.js';
import profile from './routes/profile.js';
import authConfig from './routes/auth-config.js';
import checkout from './routes/checkout.js';
import { json } from './util.js';

const ROUTES = {
  '/api/paid-coaching-interest': request => {
    if (request.method !== 'POST') return json({error:'Use POST.'},405);
    if (request.headers.get('Origin') !== new URL(request.url).origin) return json({error:'Invalid origin.'},403);
    console.log('paid_coaching_interest');
    return json({recorded:true});
  },
  '/api/health': health,
  '/api/interactive-mentor': interactiveMentor,
  '/api/script': script,
  '/api/coach': coach,
  '/api/qa': qa,
  '/api/scenarios': scenarios,
  '/api/tts': tts,
  '/api/history': history,
  '/api/profile': profile,
  '/api/auth-config': authConfig,
  '/api/billing/checkout': checkout,
  '/api/billing/sandbox-config': (request, env) => {
    if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405);
    const token = env.PADDLE_SANDBOX_CLIENT_TOKEN;
    if (env.BILLING_SANDBOX_ENABLED !== 'true' || !/^test_[a-z0-9]+$/i.test(token || '')) {
      return json({ error: 'Test checkout is not available.' }, 503);
    }
    return json({ token });
  },
};

// Lightweight per-isolate sliding-window rate limiter to protect AI endpoints from burst abuse.
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_POST = 45;
const rateBuckets = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const list = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_LIMIT_POST) {
    rateBuckets.set(ip, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(ip, list);
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets) {
      if (!v.length || now - v[v.length - 1] >= RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  return true;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Redirect plain HTTP to HTTPS on production domains.
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    const route = Object.hasOwn(ROUTES, url.pathname) ? ROUTES[url.pathname] : null;
    if (!route) return env.ASSETS.fetch(request);

    if (request.method === 'POST') {
      const contentLen = Number(request.headers.get('content-length') || '0');
      const maxBytes = url.pathname === '/api/script' ? 8 * 1024 * 1024 : 512 * 1024;
      if (contentLen > maxBytes) {
        return json({ error: 'Request payload is too large.' }, 413);
      }
      const ip = request.headers.get('cf-connecting-ip') || 'local';
      if (!checkRateLimit(ip)) {
        return json({ error: 'Too many requests. Please wait a moment and try again.' }, 429, { 'retry-after': '30' });
      }
    }

    try {
      // Default to zero upstream AI spend, even if production already has provider keys.
      const runtime = env.ALLOW_PAID_AI === 'true'
        ? env
        : { ...env, ANTHROPIC_API_KEY: undefined, GEMINI_API_KEY: undefined };
      return await route(request, runtime);
    } catch (err) {
      console.error(`${url.pathname} failed:`, err?.message || err);
      return json({ error: 'The server could not complete this request.' }, 500);
    }
  },
};
