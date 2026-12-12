import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aiAvailable, modelName, parseJsonText, paidAiEnabled, provider } from '../server/_lib/ai.ts';
import { allowRequest, clientIp } from '../server/_lib/http.ts';

const KEYS = ['LLM_PROVIDER', 'ALLOW_PAID_AI', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'XAI_API_KEY', 'OPENAI_MODEL'];

/** 테스트 중 환경변수를 바꾼 뒤 원래대로 되돌립니다 (실제 키는 사용하지 않음) */
function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const saved: Record<string, string | undefined> = {};
  for (const k of KEYS) saved[k] = process.env[k];
  try {
    for (const k of KEYS) delete process.env[k];
    Object.assign(process.env, Object.fromEntries(Object.entries(vars).filter(([, v]) => v !== undefined)));
    fn();
  } finally {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}

test('paid AI is off by default even when a key exists (cost guard)', () => {
  withEnv({ GEMINI_API_KEY: 'test-not-real' }, () => {
    assert.equal(paidAiEnabled(), false);
    assert.equal(aiAvailable(), false);
  });
});

test('AI is available only when ALLOW_PAID_AI=true and the chosen provider has a key', () => {
  withEnv({ ALLOW_PAID_AI: 'true', LLM_PROVIDER: 'anthropic', GEMINI_API_KEY: 'x' }, () => {
    assert.equal(aiAvailable(), false, 'Gemini key must not satisfy an Anthropic selection');
  });
  withEnv({ ALLOW_PAID_AI: 'true', LLM_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'x' }, () => {
    assert.equal(provider(), 'anthropic');
    assert.equal(aiAvailable(), true);
  });
});

test('unknown provider falls back to gemini', () => {
  withEnv({ LLM_PROVIDER: 'something-else' }, () => assert.equal(provider(), 'gemini'));
});

test('model name reports provider and model, honouring overrides', () => {
  withEnv({ LLM_PROVIDER: 'openai', OPENAI_MODEL: 'gpt-test' }, () => assert.equal(modelName(), 'openai:gpt-test'));
  withEnv({ LLM_PROVIDER: 'openai' }, () => assert.equal(modelName(), 'openai:gpt-5.4-mini'));
});

test('parseJsonText strips code fences and surrounding prose', () => {
  assert.deepEqual(parseJsonText('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonText('Here you go: {"reply":"좋아요"} thanks'), { reply: '좋아요' });
});

test('rate limiter allows up to the limit per window, then blocks', () => {
  const key = 'test-path|1.2.3.4';
  const t0 = 1_000_000;
  assert.equal(allowRequest(key, 2, t0), true);
  assert.equal(allowRequest(key, 2, t0 + 1), true);
  assert.equal(allowRequest(key, 2, t0 + 2), false);
  assert.equal(allowRequest(key, 2, t0 + 61_000), true, 'window expired');
});

test('client IP uses the first forwarded address', () => {
  const req = new Request('https://x.test/api/coach', { headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' } });
  assert.equal(clientIp(req), '203.0.113.7');
});
