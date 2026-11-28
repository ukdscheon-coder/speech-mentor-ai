import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { hasPro, paddleConfig, signBillingOwner } from '../src/billing.js';
import worker from '../src/worker.js';

const owner = '2ec0a550-28af-47f0-bbcc-ff6b75ba59cb';
const other = 'd96d4189-08b5-4107-9570-3b3312bfedbc';
const attempt = 'a5851a01-8ee1-45a7-99b0-b3abfa971cb1';
const env = {
  SUPABASE_URL: 'https://supabase.example.test', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_KEY: 'admin',
  BILLING_SANDBOX_ENABLED: 'true', PADDLE_SANDBOX_PRICE_ID: 'pri_test',
  PADDLE_SANDBOX_CLIENT_TOKEN: 'test_123', PADDLE_SANDBOX_API_KEY: 'sandbox-key',
  PADDLE_SANDBOX_WEBHOOK_SECRET: 'sandbox-webhook-key', ANTHROPIC_API_KEY: 'example'
};
const base = 'https://speech-mentor-ai.com/api/billing/';
const post = (endpoint, body, authenticated = true) => new Request(base + endpoint, {
  method: 'POST', headers: authenticated ? { authorization: 'Bearer user-token' } : {},
  body: body === undefined ? undefined : JSON.stringify(body)
});
const call = (request, overrides = {}) => worker.fetch(request, { ...env, ...overrides });

function signed(event, options = {}) {
  const raw = JSON.stringify(event);
  const timestamp = Math.floor(Date.now() / 1000) - (options.age || 0);
  const signature = createHmac('sha256', options.secret || env.PADDLE_SANDBOX_WEBHOOK_SECRET)
    .update(timestamp + ':' + raw).digest('hex');
  return new Request(base + 'webhook/' + (options.mode || 'sandbox'), {
    method: 'POST', headers: { 'paddle-signature': 'ts=' + timestamp + ';h1=' + signature },
    body: raw + (options.tampered ? ' ' : '')
  });
}

test('billing is opt-in and public config exposes only the client token', async () => {
  assert.equal((await call(new Request(base + 'config?mode=live'))).status, 503);
  assert.equal((await call(new Request(base + 'config'), { SUPABASE_SERVICE_KEY: '' })).status, 503);
  const response = await call(new Request(base + 'config'));
  assert.deepEqual(await response.json(), { token: env.PADDLE_SANDBOX_CLIENT_TOKEN, mode: 'sandbox' });
  assert.equal((await call(post('checkout', undefined, false))).status, 401);
});

test('checkout uses the verified owner, configured price and persisted transaction', async t => {
  let saved;
  let metadata;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const body = options.body && JSON.parse(options.body);
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: owner });
    if (url.endsWith('/reserve_paddle_checkout')) {
      assert.equal(body.p_user_id, owner);
      return Response.json({ attempt: body.p_attempt });
    }
    if (url.endsWith('/save_paddle_checkout')) {
      saved = body;
      return Response.json(true);
    }
    assert.equal(url, 'https://sandbox-api.paddle.com/transactions');
    assert.deepEqual(body.items, [{ price_id: 'pri_test', quantity: 1 }]);
    metadata = body.custom_data;
    assert.equal(metadata.user_id, owner);
    assert.equal(metadata.owner_proof, await signBillingOwner(paddleConfig(env, 'sandbox'), owner, metadata.checkout_attempt));
    return Response.json({ data: { id: 'txn_test', checkout: { url: 'https://speech-mentor-ai.com/checkout?_ptxn=txn_test' } } });
  });
  const response = await call(post('checkout', { user_id: other, price: 'pri_other' }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).url, 'https://speech-mentor-ai.com/checkout?_ptxn=txn_test&mode=sandbox');
  assert.equal(saved.p_attempt, metadata.checkout_attempt);
  assert.equal(saved.p_transaction_id, 'txn_test');
});

test('reuses a ready checkout and rejects checkout after subscription creation', async t => {
  let subscribed = false;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: owner });
    if (url.endsWith('/reserve_paddle_checkout')) {
      return Response.json(subscribed ? { subscribed } : { url: 'https://example.test/saved', transaction_id: 'txn_existing' });
    }
    assert.equal(url, 'https://sandbox-api.paddle.com/transactions/txn_existing');
    assert.equal(options.method, undefined);
    return Response.json({ data: { status: 'ready' } });
  });
  assert.equal((await call(post('checkout'))).status, 200);
  subscribed = true;
  assert.equal((await call(post('checkout'))).status, 409);
});

test('webhook rejects tampering and validates subscription ownership and price', async t => {
  const updates = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /\/rpc\/apply_paddle_subscription$/);
    updates.push(JSON.parse(options.body));
    return new Response(null, { status: 204 });
  });
  const event = {
    event_type: 'subscription.updated', event_id: 'evt_demo', occurred_at: new Date().toISOString(),
    data: { id: 'sub_demo', customer_id: 'ctm_demo', status: 'active', items: [{ price: { id: 'pri_test' } }],
      custom_data: { user_id: owner, checkout_attempt: attempt,
        owner_proof: await signBillingOwner(paddleConfig(env, 'sandbox'), owner, attempt) } }
  };
  assert.equal((await call(signed(event, { tampered: true }))).status, 401);
  assert.equal((await call(signed(event, { age: 90 }))).status, 401);
  assert.equal(updates.length, 0);
  assert.equal((await call(signed(event))).status, 200);
  assert.equal(updates[0].p_attempt, attempt);
  assert.equal(updates[0].p_mode, 'sandbox');
  assert.equal(updates[0].p_user_id, owner);
  assert.equal(updates[0].p_eligible, true);
  event.data.custom_data.user_id = other;
  event.data.items = [{ price: { id: 'pri_other' } }];
  assert.equal((await call(signed(event))).status, 200);
  assert.equal(updates[1].p_user_id, null);
  assert.equal(updates[1].p_eligible, false);
});

test('account and portal look up the caller and sandbox only, with verified portal host', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: owner });
    if (url.includes('paddle_subscriptions?')) {
      const query = new URL(url).searchParams;
      assert.equal(query.get('user_id'), 'eq.' + owner);
      assert.equal(query.get('mode'), 'eq.sandbox');
      return Response.json([{ status: 'active', eligible: true, customer_id: 'ctm_owner', subscription_id: 'sub_owner' }]);
    }
    assert.equal(url, 'https://sandbox-api.paddle.com/customers/ctm_owner/portal-sessions');
    assert.deepEqual(JSON.parse(options.body).subscription_ids, ['sub_owner']);
    return Response.json({ data: { urls: { general: { overview: 'https://sandbox-customer-portal.paddle.com/demo' } } } });
  });
  const account = await call(new Request(base + 'account', { headers: { authorization: 'Bearer user-token' } }));
  assert.deepEqual(await account.json(), { mode: 'sandbox', pro: true, status: 'active', canManage: true, canSubscribe: false });
  assert.equal((await call(post('portal', { customer: 'ctm_other' }))).status, 200);
  assert.equal(hasPro({ eligible: true, status: 'paused' }), false);
  assert.equal(hasPro({ eligible: true, status: 'active', access_until: '2020-01-01' }), false);
});

test('Pro reviews require active access and reject requests beyond the quota', async t => {
  let quota = -1;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: owner });
    assert.match(url, /\/reserve_paddle_review$/);
    assert.equal(JSON.parse(options.body).p_user_id, owner);
    return Response.json(quota);
  });
  const payload = { question: '왜?', answer: '연구 근거가 있습니다.' };
  assert.equal((await call(post('pro-review', payload))).status, 403);
  quota = -2;
  assert.equal((await call(post('pro-review', payload))).status, 429);
});
