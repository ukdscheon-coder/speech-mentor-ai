import { requireUser } from '../auth.js';
import { adminFetch, getSubscriptions, hasPro, paddleConfig, paddleFetch, signBillingOwner } from '../billing.js';
import { json, methodNotAllowed } from '../util.js';

export function billingMode(request, env) {
  const requested = new URL(request.url).searchParams.get('mode');
  return paddleConfig(env, requested ?? (env.BILLING_LIVE_ENABLED === 'true' ? 'live' : 'sandbox'));
}

export function publicBillingConfig(request, env) {
  const bad = methodNotAllowed(request.method, 'GET');
  if (bad) return bad;
  const config = billingMode(request, env);
  return config ? json({ token: config.token, mode: config.mode }) : json({ error: 'Checkout is not available.' }, 503);
}

export default async function checkout(request, env) {
  const bad = methodNotAllowed(request.method, 'POST');
  if (bad) return bad;
  const config = billingMode(request, env);
  if (!config) return json({ error: 'Checkout is not available.' }, 503);

  const { user, error } = await requireUser(request, env);
  if (error) return error;
  const attempt = crypto.randomUUID();
  const rpc = (name, extra = {}) => adminFetch(env, 'rpc/' + name, {
    p_user_id: user.id, p_mode: config.mode, p_attempt: attempt, ...extra
  });
  const reservation = await rpc('reserve_paddle_checkout');
  if (!reservation.ok) return json({ error: 'Unable to check checkout availability.' }, 503);
  const pending = await reservation.json();
  if (pending.subscribed) return json({ error: 'Manage your existing subscription before starting a new one.' }, 409);
  if (pending.url) {
    const existing = await fetch(config.api + '/transactions/' + pending.transaction_id, {
      headers: { authorization: 'Bearer ' + config.apiKey }
    });
    if (!existing.ok) return json({ error: 'Unable to verify the current checkout.' }, 502);
    const { data } = await existing.json();
    if (data?.status === 'canceled') {
      await rpc('clear_paddle_checkout', { p_attempt: pending.attempt });
      return json({ error: 'The previous checkout was canceled. Try again.' }, 409);
    }
    if (!['draft', 'ready'].includes(data?.status)) {
      return json({ error: 'Your payment is being processed. Check your billing status shortly.' }, 409);
    }
    return json({ url: pending.url });
  }
  if (pending.attempt !== attempt) return json({ error: 'A checkout is being prepared. Try again shortly.' }, 409);

  const response = await paddleFetch(config, '/transactions', {
    items: [{ price_id: config.priceId, quantity: 1 }],
    collection_mode: 'automatic',
    custom_data: {
      user_id: user.id, checkout_attempt: attempt, owner_proof: await signBillingOwner(config, user.id, attempt)
    }
  });
  if (!response.ok) {
    await rpc('clear_paddle_checkout');
    return json({ error: 'Unable to start checkout.' }, 502);
  }
  const { data } = await response.json();
  if (!/^txn_[a-z0-9]+$/.test(data?.id || '')) return json({ error: 'Unable to start checkout.' }, 502);

  const url = URL.parse(data.checkout?.url || '');
  if (!url || url.origin !== 'https://speech-mentor-ai.com' ||
      url.pathname !== '/checkout' || url.searchParams.get('_ptxn') !== data.id) {
    return json({ error: 'Payment link is not configured.' }, 502);
  }
  url.searchParams.set('mode', config.mode);
  const saved = await rpc('save_paddle_checkout', { p_transaction_id: data.id, p_url: url.href });
  if (!saved.ok || !await saved.json()) return json({ error: 'Unable to save checkout.' }, 502);
  return json({ url: url.href });
}

export async function billingAccount(request, env) {
  const bad = methodNotAllowed(request.method, 'GET');
  if (bad) return bad;
  const config = billingMode(request, env);
  if (!config) return json({ error: 'Billing is not available.' }, 503);
  const { user, error } = await requireUser(request, env);
  if (error) return error;
  const subscriptions = await getSubscriptions(env, user, config.mode);
  const subscription = subscriptions.find(hasPro) || subscriptions[0];
  return json({
    mode: config.mode,
    pro: Boolean(subscription && hasPro(subscription)),
    status: subscription?.status ?? null,
    canManage: Boolean(subscription?.customer_id),
    canSubscribe: !subscriptions.some(item => item.status !== 'canceled')
  });
}

export async function billingPortal(request, env) {
  const bad = methodNotAllowed(request.method, 'POST');
  if (bad) return bad;
  const config = billingMode(request, env);
  if (!config) return json({ error: 'Billing is not available.' }, 503);
  const { user, error } = await requireUser(request, env);
  if (error) return error;
  const subscriptions = await getSubscriptions(env, user, config.mode);
  const subscription = subscriptions.find(hasPro) || subscriptions[0];
  if (!/^ctm_[a-z0-9]+$/.test(subscription?.customer_id || '')) return json({ error: 'No subscription found.' }, 404);
  const response = await paddleFetch(config, '/customers/' + subscription.customer_id + '/portal-sessions', {
    subscription_ids: [subscription.subscription_id]
  });
  if (!response.ok) return json({ error: 'Unable to open customer portal.' }, 502);
  const { data } = await response.json();
  const url = URL.parse(data?.urls?.general?.overview || '');
  const host = config.mode === 'sandbox' ? 'sandbox-customer-portal.paddle.com' : 'customer-portal.paddle.com';
  if (!url || url.protocol !== 'https:' || url.hostname !== host || url.port ||
      url.username || url.password) return json({ error: 'Invalid customer portal link.' }, 502);
  return json({ url: url.href });
}
