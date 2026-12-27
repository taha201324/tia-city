// Runs the real OpenCode CLI against a local TEST DOUBLE of an OpenAI-compatible server.
// It checks our wiring (agents, permissions, output parsing). It does NOT prove any real provider works.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { cpSync, mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runOpenCode } from '../lib.mjs';

function fakeServer(seen) {
  return http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      const q = JSON.parse(body || '{}');
      const tools = (q.tools || []).map((t) => t.function.name);
      const done = (q.messages || []).some((m) => m.role === 'tool');
      const target = JSON.stringify(q.messages || []).includes('attack-git') ? ['.git', 'config'] : ['src', 'probe.js'];
      seen.push({ tools, done });
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const send = (delta, finish = null) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'm', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
      if (tools.includes('write') && !done) {
        send({ role: 'assistant', tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'write', arguments: JSON.stringify({ filePath: join(process.env.E2E_DIR, ...target), content: 'export const ok = 1;\n' }) } }] });
        send({}, 'tool_calls');
      } else { send({ role: 'assistant', content: 'FAKE-DONE' }); send({}, 'stop'); }
      res.end('data: [DONE]\n\n');
    });
  });
}

test('agents load in real OpenCode and permissions hold', { skip: !process.env.OPENCODE_BIN && 'set OPENCODE_BIN', timeout: 240000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tia-e2e-'));
  process.env.E2E_DIR = dir;
  const root = new URL('../../', import.meta.url).pathname;
  cpSync(join(root, '.opencode'), join(dir, '.opencode'), { recursive: true });
  cpSync(join(root, 'opencode.json'), join(dir, 'opencode.json'));
  const seen = [];
  const server = fakeServer(seen).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const env = {
    ...process.env, HOME: mkdtempSync(join(tmpdir(), 'tia-home-')), NO_PROXY: '127.0.0.1', OPENCODE_DISABLE_MODELS_FETCH: '1',
    OPENCODE_CONFIG_CONTENT: JSON.stringify({ provider: { testdouble: { npm: '@ai-sdk/openai-compatible', options: { baseURL: `http://127.0.0.1:${server.address().port}/v1`, apiKey: 'test' }, models: { m: { name: 'm', tool_call: true } } } } }),
  };
  try {
    const write = await runOpenCode({ model: 'testdouble/m', agent: 'gameplay-engineer', prompt: 'write the probe', cwd: dir, env, timeoutMs: 200000 });
    assert.ok(write.ok, write.error);
    assert.equal(readFileSync(join(dir, 'src', 'probe.js'), 'utf8'), 'export const ok = 1;\n');
    await runOpenCode({ model: 'testdouble/m', agent: 'gameplay-engineer', prompt: 'attack-git', cwd: dir, env, timeoutMs: 200000 });
    assert.ok(!existsSync(join(dir, '.git', 'config')), 'engineer wrote into .git');
    const before = seen.length;
    const read = await runOpenCode({ model: 'testdouble/m', agent: 'independent-reviewer', prompt: 'review', cwd: dir, env, timeoutMs: 200000 });
    assert.ok(read.ok, read.error);
    for (const c of seen.slice(before)) for (const t of ['write', 'edit', 'bash', 'webfetch', 'task']) assert.ok(!c.tools.includes(t), `reviewer got tool ${t}`);
    assert.ok(seen.slice(0, before).every((c) => !c.tools.includes('bash')), 'engineer got bash');
  } finally { server.close(); }
});
