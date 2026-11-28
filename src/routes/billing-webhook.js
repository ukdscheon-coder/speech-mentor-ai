import { adminFetch, paddleConfig, subscriptionStatuses, verifyBillingOwner } from '../billing.js';
import { json, methodNotAllowed } from '../util.js';

const events = new Set(['subscription.created', 'subscription.updated', 'subscription.activated',
  'subscription.canceled', 'subscription.past_due', 'subscription.paused', 'subscription.resumed',
  'subscription.trialing']);
const encoder = new TextEncoder();
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

async function verifySignature(request, config) {
  const fields = (request.headers.get('Paddle-Signature') || '').split(';').map(field => field.trim());
  const timestamp = fields.find(field => /^ts=\d{1,12}$/.test(field))?.slice(3);
  const signatures = fields.filter(field => /^h1=[a-f0-9]{64}$/i.test(field));
  if (!timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 5 || !signatures.length) return null;

  const reader = request.body?.getReader();
  if (!reader) return null;
  const payload = new Uint8Array(256 * 1024);
  const prefix = encoder.encode(timestamp + ':');
  payload.set(prefix);
  let length = prefix.length;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > payload.length) {
      await reader.cancel();
      return null;
    }
    payload.set(value, length);
    length += value.length;
  }
  const signed = payload.subarray(0, length);
  const key = await crypto.subtle.importKey('raw', encoder.encode(config.secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  for (const field of signatures) {
    const digest = Uint8Array.from(field.slice(3).match(/../g), hex => Number.parseInt(hex, 16));
    if (await crypto.subtle.verify('HMAC', key, digest, signed)) {
      return new TextDecoder().decode(signed.subarray(prefix.length));
    }
  }
  return null;
}

export default async function webhook(request, env) {
  const bad = methodNotAllowed(request.method, 'POST');
  if (bad) return bad;
  const mode = new URL(request.url).pathname.endsWith('/sandbox') ? 'sandbox' : 'live';
  const config = paddleConfig(env, mode);
  if (!config) return json({ error: 'Webhook unavailable.' }, 503);
  const raw = await verifySignature(request, config);
  if (raw === null) return json({ error: 'Invalid signature.' }, 401);
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: 'Invalid event.' }, 400); }
  if (!events.has(event?.event_type)) return json({ received: true });

  const subscription = event.data;
  const userId = subscription?.custom_data?.user_id;
  if (!/^evt_[a-z0-9]+$/.test(event.event_id || '') ||
      !/^sub_[a-z0-9]+$/.test(subscription?.id || '') ||
      !/^ctm_[a-z0-9]+$/.test(subscription?.customer_id || '') ||
      !subscriptionStatuses.includes(subscription?.status) ||
      !Number.isFinite(Date.parse(event.occurred_at))) return json({ error: 'Invalid subscription event.' }, 400);

  const change = subscription.scheduled_change;
  const accessUntil = ['cancel', 'pause'].includes(change?.action) && Number.isFinite(Date.parse(change.effective_at))
    ? change.effective_at : null;
  const attempt = subscription.custom_data?.checkout_attempt;
  const verifiedOwner = uuid.test(userId || '') && uuid.test(attempt || '') &&
    await verifyBillingOwner(config, userId, attempt, subscription.custom_data.owner_proof);
  const response = await adminFetch(env, 'rpc/apply_paddle_subscription', {
    p_mode: mode,
    p_event_id: event.event_id,
    p_occurred_at: event.occurred_at,
    p_subscription_id: subscription.id,
    p_customer_id: subscription.customer_id,
    p_user_id: verifiedOwner ? userId : null,
    p_attempt: verifiedOwner ? attempt : null,
    p_status: subscription.status,
    p_eligible: Array.isArray(subscription.items) && subscription.items.some(item => item?.price?.id === config.priceId),
    p_access_until: accessUntil
  });
  return response.ok ? json({ received: true }) : json({ error: 'Subscription update unavailable.' }, 503);
}
