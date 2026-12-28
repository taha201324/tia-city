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
    if (e.type === 'error') {
      // keep the status and message; response headers would push them out of the log
      const d = e.error?.data;
      errors.push(d?.statusCode ? `${d.statusCode} ${d.message} ${String(d.responseBody ?? '').slice(0, 200)}` : JSON.stringify(e.error ?? e));
    }
  }
  return { text: text.trim(), errors: errors.join('; ') };
}

export function runOpenCode({ model, agent, prompt, cwd = process.cwd(), env = process.env, timeoutMs = config.limits.callTimeoutMs, debug = false }) {
  const bin = env.OPENCODE_BIN || 'opencode';
  const args = ['run', '--format', 'json', '--model', model, '--agent', agent, '--title', `tia-${agent}`, ...(debug ? ['--print-logs', '--log-level', 'ERROR'] : [])];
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
      const cause = debug ? err.split('\n').filter((l) => /error/i.test(l)).join(' ').slice(0, 400) : '';
      resolve({ ok: false, error, kind: classify(error), cause });
    });
  });
}

/** Ask one role. Walks the fallback chain; `parse` rejects unusable answers. */
export function createManager({ run = runOpenCode, env = process.env, cfg = config, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const cooled = new Set();
  const lastCall = {};
  const log = [];
  let calls = 0;
  async function ask(role, prompt, { parse = (t) => t, exclude = [], before = () => {}, timeoutMs, repair = '' } = {}) {
    const override = env[`TIA_MODEL_${role.toUpperCase().replaceAll('-', '_')}`];
    const chain = [...new Set([override, ...roles[role].models].filter(Boolean))];
    // Prefer a model other than the excluded ones, but use them rather than fail.
    chain.sort((a, b) => exclude.includes(a) - exclude.includes(b));
    let repaired = null;
    for (let i = 0; i < chain.length; i++) {
      const model = chain[i];
      const [provider] = splitModel(model);
      const why = blockedReason(model, env, cfg) || (cooled.has(provider) && 'provider cooling down') || (cooled.has(model) && 'model timed out earlier');
      if (why) { log.push({ role, model, skipped: why }); continue; }
      if (calls >= cfg.limits.maxCallsPerRun) throw new Error(`call budget (${cfg.limits.maxCallsPerRun}) exhausted`);
      const wait = (lastCall[provider] ?? -Infinity) + (cfg.providers[provider].minIntervalMs ?? 0) - Date.now();
      if (wait > 0) await sleep(wait);
      lastCall[provider] = Date.now();
      calls++;
      before();
      const res = await run({ model, agent: role, prompt: repaired === model ? `${prompt}\n\n${repair}` : prompt, env, timeoutMs });
      if (res.ok) {
        try {
          const value = parse(res.text);
          log.push({ role, model, ok: true });
          return { value, model };
        } catch (e) {
          log.push({ role, model, error: `bad answer: ${e.message}` });
          // one more try for a model that answered in the wrong format
          if (repair && repaired !== model) { repaired = model; i--; }
          continue;
        }
      }
      log.push({ role, model, error: res.kind, detail: res.error });
      // a per-model quota leaves the provider's other models usable
      if (res.kind === 'rate_limit' && /PerModel/i.test(res.error)) cooled.add(model);
      else if (res.kind === 'rate_limit' || res.kind === 'auth') cooled.add(provider);
      // one slow model says nothing about the provider's other models
      if (/timeout/i.test(res.error)) cooled.add(model);
    }
    throw new Error(`no free model could serve ${role}: ${JSON.stringify(log.filter((l) => l.role === role))}`);
  }
  return { ask, log };
}

/** The last complete JSON object in an answer that may also contain prose or code fences. */
export function extractJson(text) {
  let end = text.lastIndexOf('}');
  while (end >= 0) {
    // smallest start that parses = the outermost object ending here
    for (let a = text.indexOf('{'); a >= 0 && a < end; a = text.indexOf('{', a + 1)) {
      try { return JSON.parse(text.slice(a, end + 1)); } catch {}
    }
    end = text.lastIndexOf('}', end - 1);
    if (end === 0) break;
  }
  throw new Error('no JSON object');
}

export const pathAllowed = (file, allowed) =>
  !file.split('/').includes('..') &&
  // existing test scripts stay protected: agents may only add or edit *.test.mjs
  (!file.startsWith('tests/') || /^tests\/[a-z0-9-]+\.test\.mjs$/.test(file)) && allowed.some((a) => (a.endsWith('/') ? file.startsWith(a) : file === a));
