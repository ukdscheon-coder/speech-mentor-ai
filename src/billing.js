export const subscriptionStatuses = ['active', 'trialing', 'past_due', 'paused', 'canceled'];
export const accessStatuses = ['active', 'trialing', 'past_due'];

export function paddleConfig(env, mode) {
  if (mode !== 'sandbox' && mode !== 'live') return null;
  const sandbox = mode === 'sandbox';
  const prefix = sandbox ? 'PADDLE_SANDBOX_' : 'PADDLE_LIVE_';
  const enabled = env[sandbox ? 'BILLING_SANDBOX_ENABLED' : 'BILLING_LIVE_ENABLED'];
  const priceId = env[prefix + 'PRICE_ID'];
  const token = env[prefix + 'CLIENT_TOKEN'];
  const apiKey = env[prefix + 'API_KEY'];
  const secret = env[prefix + 'WEBHOOK_SECRET'];
  if (enabled !== 'true' || !/^pri_[a-z0-9]+$/.test(priceId || '') ||
      !(sandbox ? /^test_[a-z0-9]+$/i : /^live_[a-z0-9]+$/i).test(token || '') ||
      !apiKey || !secret || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY ||
      !env.SUPABASE_SERVICE_KEY || (!sandbox && !env.ANTHROPIC_API_KEY)) return null;
  return { mode, priceId, token, apiKey, secret,
    api: sandbox ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com' };
}

export function adminFetch(env, path, body) {
  return fetch(env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY,
      'content-type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
}

export async function getSubscriptions(env, user, mode) {
  const query = new URLSearchParams({
    select: 'status,eligible,subscription_id,customer_id,access_until',
    user_id: 'eq.' + user.id, mode: 'eq.' + mode, order: 'occurred_at.desc'
  });
  const response = await adminFetch(env, 'paddle_subscriptions?' + query);
  if (!response.ok) throw new Error('Billing database unavailable');
  return response.json();
}

export function hasPro(subscription) {
  return subscription.eligible && accessStatuses.includes(subscription.status) &&
    (!subscription.access_until || Date.parse(subscription.access_until) > Date.now());
}

export function paddleFetch(config, path, body) {
  return fetch(config.api + path, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + config.apiKey, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
}

const encoder = new TextEncoder();

function bindingKey(config) {
  return crypto.subtle.importKey('raw', encoder.encode(config.secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function bindingPayload(config, userId, attempt) {
  return encoder.encode('speech-mentor:checkout:' + config.mode + ':' + userId + ':' + attempt);
}

export async function signBillingOwner(config, userId, attempt) {
  const mac = await crypto.subtle.sign('HMAC', await bindingKey(config), bindingPayload(config, userId, attempt));
  return Array.from(new Uint8Array(mac), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function verifyBillingOwner(config, userId, attempt, proof) {
  if (typeof proof !== 'string' || !/^[a-f0-9]{64}$/.test(proof)) return false;
  const digest = Uint8Array.from(proof.match(/../g), hex => Number.parseInt(hex, 16));
  return crypto.subtle.verify('HMAC', await bindingKey(config), digest, bindingPayload(config, userId, attempt));
}
