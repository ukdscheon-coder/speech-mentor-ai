import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/worker.js';

const env = { SUPABASE_URL: 'https://example.test', SUPABASE_ANON_KEY: 'public-key' };
const request = (method, token, body) => new Request('https://speech-mentor-ai.com/api/daily', {
  method,
  headers: token ? { authorization: 'Bearer ' + token } : {},
  body: body === undefined ? undefined : JSON.stringify(body)
});

test('daily prompts are public, but records require authentication', async () => {
  const prompt = await worker.fetch(new Request('https://speech-mentor-ai.com/api/daily?mode=prompt'), env);
  assert.ok((await prompt.json()).prompt.id);
  assert.equal((await worker.fetch(request('GET'), env)).status, 401);
  assert.equal((await worker.fetch(request('POST', null, {}), env)).status, 401);
});

test('daily records use the verified identity and caller token', async t => {
  const records = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const token = options.headers.authorization.split(' ')[1];
    const user = { id: token === 'one' ? 'owner-one' : 'owner-two' };
    if (url.endsWith('/auth/v1/user')) return Response.json(user);
    const target = new URL(url);
    assert.equal(target.pathname, '/rest/v1/daily_practices');
    if (options.method === 'POST') {
      const row = JSON.parse(options.body);
      assert.equal(row.user_id, user.id);
      records.push(row);
      return Response.json([row]);
    }
    assert.equal(target.searchParams.get('user_id'), 'eq.' + user.id);
    return Response.json(records.filter(row => row.user_id === user.id));
  });
  const invalid = await worker.fetch(request('POST', 'one', null), env);
  assert.equal(invalid.status, 400);
  const saved = await worker.fetch(request('POST', 'one', {
    user_id: 'owner-two', rewrittenText: '음 주장입니다. 어 근거입니다.', durationSeconds: 180
  }), env);
  assert.equal(saved.status, 201);
  assert.equal((await saved.json()).practice.feedback.filler_count, 2);
  const own = await worker.fetch(request('GET', 'one'), env);
  assert.equal((await own.json()).practices.length, 1);
  const other = await worker.fetch(request('GET', 'two'), env);
  assert.deepEqual((await other.json()).practices, []);
});
