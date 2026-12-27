// Provider Manager: key presence, free-only guard, fallback, rate limits, OpenCode runner.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const here = (f) => new URL(f, import.meta.url);
export const readJson = (f) => JSON.parse(readFileSync(here(f), 'utf8'));
export const config = readJson('./providers.json');
export const roles = readJson('./roles.json');

export function splitModel(ref) {
  const i = ref.indexOf('/');
  return [ref.slice(0, i), ref.slice(i + 1)];
}

/** Returns null when the model may be called, otherwise the reason it may not. */
export function blockedReason(ref, env = process.env, cfg = config) {
  const [id, model] = splitModel(ref);
  const p = cfg.providers[id];
  if (!p) return 'unknown provider';
  const disabled = (env.TIA_DISABLED_PROVIDERS || '').split(',').map((s) => s.trim());
  if (!p.enabled || disabled.includes(id)) return 'provider disabled';
  if (p.tier !== 'free') return 'paid provider (free-only policy)';
  if (!p.models.includes(model)) return 'model not in allowlist';
  if (p.modelSuffix && !model.endsWith(p.modelSuffix)) return 'not a free model id';
  if (!p.keyOptional && !env[p.keyEnv]) return `missing secret ${p.keyEnv}`;
  const missing = (p.extraEnv || []).find((k) => !env[k]);
  if (missing) return `missing secret ${missing}`;
  return null;
}

export function classify(text) {
  if (/\b429\b|rate.?limit|quota|too many requests/i.test(text)) return 'rate_limit';
  if (/\b40[13]\b|unauthori[sz]ed|invalid.*api.?key|forbidden/i.test(text)) return 'auth';
  if (/model.*not (found|supported)|\b404\b/i.test(text)) return 'model_gone';
  if (/timeout|ECONN|ENOTFOUND|network|\b5\d\d\b/i.test(text)) return 'network';
  return 'unknown';
}

// The model process gets only the key of the provider it is calling: no other keys, no GitHub tokens.
export function childEnv(ref, env = process.env, cfg = config) {
  const keep = ['PATH', 'HOME', 'LANG', 'TMPDIR', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME',
    'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'OPENCODE_CONFIG', 'OPENCODE_CONFIG_CONTENT', 'OPENCODE_DISABLE_MODELS_FETCH'];
  const out = {};
  for (const k of keep) if (env[k]) out[k] = env[k];
  const p = cfg.providers[splitModel(ref)[0]];
  for (const k of [p?.keyEnv, ...(p?.extraEnv || [])]) if (k && env[k]) out[k] = env[k];
  return out;
}

export function parseEvents(stdout) {
  let text = '';
  const errors = [];
  for (const line of stdout.split('\n')) {
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'text' && e.part?.text) text += e.part.text;
    if (e.type === 'error') errors.push(JSON.stringify(e.error ?? e));
  }
  return { text: text.trim(), errors: errors.join('; ') };
}

export function runOpenCode({ model, agent, prompt, cwd = process.cwd(), env = process.env, timeoutMs = config.limits.callTimeoutMs }) {
  const bin = env.OPENCODE_BIN || 'opencode';
  const args = ['run', '--format', 'json', '--model', model, '--agent', agent, '--title', `tia-${agent}`];
  return new Promise((resolve) => {
    // detached: the whole process group can be killed on timeout
    const child = spawn(bin, args, { cwd, env: childEnv(model, env), stdio: ['pipe', 'pipe', 'pipe'], detached: true });
    let out = '', err = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGKILL'); } catch {} }, timeoutMs);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, error: e.message, kind: 'unknown' }); });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt); // prompt via stdin, never through a shell
    child.on('close', (code) => {
      clearTimeout(timer);
      const { text, errors } = parseEvents(out);
      if (code === 0 && !errors && text && !timedOut) return resolve({ ok: true, text });
      const error = (timedOut ? 'timeout' : errors || err || `exit ${code}, empty answer`).slice(-800);
      resolve({ ok: false, error, kind: classify(error) });
    });
  });
}

/** Ask one role. Walks the fallback chain; `parse` rejects unusable answers. */
export function createManager({ run = runOpenCode, env = process.env, cfg = config, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const cooled = new Set();
  const lastCall = {};
  const log = [];
  let calls = 0;
  async function ask(role, prompt, { parse = (t) => t, exclude = [], before = () => {} } = {}) {
    const override = env[`TIA_MODEL_${role.toUpperCase().replaceAll('-', '_')}`];
    const chain = [...new Set([override, ...roles[role].models].filter(Boolean))];
    // Prefer a model other than the excluded ones, but use them rather than fail.
    chain.sort((a, b) => exclude.includes(a) - exclude.includes(b));
    for (const model of chain) {
      const [provider] = splitModel(model);
      const why = blockedReason(model, env, cfg) || (cooled.has(provider) && 'provider cooling down') || (cooled.has(model) && 'model timed out earlier');
      if (why) { log.push({ role, model, skipped: why }); continue; }
      if (calls >= cfg.limits.maxCallsPerRun) throw new Error(`call budget (${cfg.limits.maxCallsPerRun}) exhausted`);
      const wait = (lastCall[provider] ?? -Infinity) + (cfg.providers[provider].minIntervalMs ?? 0) - Date.now();
      if (wait > 0) await sleep(wait);
      lastCall[provider] = Date.now();
      calls++;
      before();
      const res = await run({ model, agent: role, prompt, env });
      if (res.ok) {
        try {
          const value = parse(res.text);
          log.push({ role, model, ok: true });
          return { value, model };
        } catch (e) { log.push({ role, model, error: `bad answer: ${e.message}` }); continue; }
      }
      log.push({ role, model, error: res.kind, detail: res.error });
      if (res.kind === 'rate_limit' || res.kind === 'auth') cooled.add(provider);
      // one slow model says nothing about the provider's other models
      if (/timeout/i.test(res.error)) cooled.add(model);
    }
    throw new Error(`no free model could serve ${role}: ${JSON.stringify(log.filter((l) => l.role === role))}`);
  }
  return { ask, log };
}

export function extractJson(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no JSON object');
  return JSON.parse(text.slice(a, b + 1));
}

export const pathAllowed = (file, allowed) =>
  !file.split('/').includes('..') && allowed.some((a) => (a.endsWith('/') ? file.startsWith(a) : file === a));
