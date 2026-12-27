import test from 'node:test';
import assert from 'node:assert/strict';
import { blockedReason, childEnv, classify, config, createManager, extractJson, pathAllowed, roles } from '../lib.mjs';

test('paid providers are blocked even with a key and when enabled', () => {
  const cfg = structuredClone(config);
  cfg.providers.openai.enabled = true;
  assert.match(blockedReason('openai/gpt-5.6', { OPENAI_API_KEY: 'x' }, cfg), /paid/);
});

test('only allowlisted free models pass', () => {
  assert.equal(blockedReason('opencode/deepseek-v4.1-flash-free', {}), null);
  assert.match(blockedReason('openrouter/cohere/north-mini-code', { OPENROUTER_API_KEY: 'x' }), /allowlist/);
  assert.match(blockedReason('openrouter/cohere/north-mini-code:free', {}), /missing secret/);
  assert.match(blockedReason('opencode/deepseek-v4.1-flash-free', { TIA_DISABLED_PROVIDERS: 'opencode' }), /disabled/);
});

test('Cloudflare needs both secrets and passes both to the model process', () => {
  const ref = 'cloudflare-workers-ai/@cf/zai-org/glm-4.7-flash';
  assert.match(blockedReason(ref, { CLOUDFLARE_API_KEY: 'k' }), /ACCOUNT_ID/);
  assert.deepEqual(childEnv(ref, { CLOUDFLARE_API_KEY: 'k', CLOUDFLARE_ACCOUNT_ID: 'a', ZHIPU_API_KEY: 'z' }), { CLOUDFLARE_API_KEY: 'k', CLOUDFLARE_ACCOUNT_ID: 'a' });
});

test('every role uses known, free-tier, allowlisted models', () => {
  for (const [name, r] of Object.entries(roles)) for (const ref of r.models) {
    const i = ref.indexOf('/');
    const p = config.providers[ref.slice(0, i)];
    assert.equal(p?.tier, 'free', `${name}: ${ref}`);
    assert.ok(p.models.includes(ref.slice(i + 1)), `${name}: ${ref}`);
  }
});

test('the model process sees only its own provider key', () => {
  const env = { PATH: '/bin', OPENROUTER_API_KEY: 'a', OPENAI_API_KEY: 'b', GH_TOKEN: 'c', GITHUB_TOKEN: 'd' };
  assert.deepEqual(childEnv('openrouter/cohere/north-mini-code:free', env), { PATH: '/bin', OPENROUTER_API_KEY: 'a' });
});

test('rate limit cools the provider and falls back to another', async () => {
  const seen = [];
  const m = createManager({
    env: { OPENROUTER_API_KEY: 'x' }, sleep: async () => {},
    run: async ({ model }) => { seen.push(model); return model.startsWith('opencode/') ? { ok: false, kind: 'rate_limit', error: '429' } : { ok: true, text: 'hi' }; },
  });
  const r = await m.ask('gameplay-engineer', 'x');
  assert.equal(r.model, 'openrouter/cohere/north-mini-code:free');
  assert.equal(seen.filter((s) => s.startsWith('opencode/')).length, 1);
});

test('a timeout cools only that model', async () => {
  const seen = [];
  const m = createManager({
    env: {}, sleep: async () => {},
    run: async ({ model }) => { seen.push(model); return seen.length === 1 ? { ok: false, kind: 'network', error: 'timeout' } : { ok: true, text: 'x' }; },
  });
  assert.match((await m.ask('gameplay-engineer', 'x')).model, /^opencode\//);
  assert.notEqual(seen[0], seen[1]);
});

test('call budget is enforced', async () => {
  const cfg = structuredClone(config);
  cfg.limits.maxCallsPerRun = 1;
  const m = createManager({ cfg, env: {}, sleep: async () => {}, run: async () => ({ ok: false, kind: 'network', error: 'x' }) });
  await assert.rejects(m.ask('gameplay-engineer', 'x'), /budget/);
});

test('protected paths and parsing', () => {
  const paths = roles['gameplay-engineer'].paths;
  assert.ok(pathAllowed('src/main.js', paths));
  for (const f of ['.github/workflows/ci.yml', 'ai-org/lib.mjs', 'tests/smoke.mjs', 'src/../ai-org/x', 'opencode.json']) assert.ok(!pathAllowed(f, paths), f);
  assert.equal(extractJson('text ```json\n{"a":1}\n``` end').a, 1);
  assert.equal(classify('Error 429 Too Many Requests'), 'rate_limit');
});
