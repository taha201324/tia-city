#!/usr/bin/env node
// Technical Director pipeline. Stages: status | implement | review
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { blockedReason, config, createManager, extractJson, pathAllowed, roles, runOpenCode } from './lib.mjs';

const OUT = process.env.TIA_OUT || '.ai-run';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 20e6 });
const summary = (md) => { console.log(md); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n'); };
const save = (name, data) => { mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}/${name}`, data); };
const callTable = (log) => ['| role | model | result |', '|---|---|---|',
  ...log.map((l) => `| ${l.role} | ${l.model} | ${l.ok ? 'ok' : l.skipped ? 'skipped: ' + l.skipped : l.error} |`)].join('\n');

async function status(live) {
  const rows = ['| provider | tier | state |', '|---|---|---|'];
  let working = 0;
  for (const [id, p] of Object.entries(config.providers)) {
    let state = blockedReason(`${id}/${p.models[0]}`) || 'configured (not tested)';
    if (live && state.startsWith('configured')) {
      // try each model so one retired id does not hide a working key
      const failed = [];
      for (const model of p.models) {
        const r = await runOpenCode({ model: `${id}/${model}`, agent: 'prompt-writer', prompt: 'Reply with the single word OK.', timeoutMs: 120000, debug: true });
        if (r.ok) { state = `CONNECTED (${model})`; working++; break; }
        failed.push(`${model}: ${r.kind} ${(r.error.slice(0, 160) + ' ' + (r.cause || '').replace(/^.*?error\.error=|^.*?error=/, '').slice(0, 160))}`);
        state = `FAILED - ${failed.join(' ;; ').replace(/[\n|]/g, ' ')}`;
      }
    }
    rows.push(`| ${p.label} | ${p.tier} | ${state} |`);
  }
  for (const [id, why] of Object.entries(config.unsupported)) rows.push(`| ${id} | - | ${why} |`);
  summary(`## AI provider status\n${rows.join('\n')}`);
  if (live && !working) process.exitCode = 1;
}

const engineers = Object.keys(roles).filter((r) => roles[r].edit);

function parsePlan(text) {
  const p = extractJson(text);
  if (!engineers.includes(p.engineer)) throw new Error('unknown engineer');
  if (!Array.isArray(p.steps) || !p.steps.length) throw new Error('no steps');
  return p;
}

// Anything in .git that can make git execute code. Checked before git runs again after a model.
function gitControlState() {
  const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
  const list = (d) => { try { return readdirSync(d).sort().map((n) => n + read(`${d}/${n}`)).join(); } catch { return ''; } };
  return [read('.git/config'), list('.git/hooks'), list('.git/info')].join('\0');
}

function changedFiles() {
  git('add', '-A', '--', '.', `:(exclude)${OUT}`);
  // --no-renames: a move out of a protected path must show the deleted source too
  return git('diff', '--cached', '--no-renames', '--name-only', '-z').split('\0').filter(Boolean);
}

// Design council: independent proposals from different models, one critique each, one decision.
async function council(m, task, steps) {
  const brief = `TASK:\n${task}\nSTEPS:\n${steps.join('\n')}`;
  const proposals = [];
  for (const prompt of ['Propose a design', 'Propose a different design and name the main risk of the obvious one']) {
    try {
      proposals.push(await m.ask('lead-architect', `${prompt}, at most 200 words.\n${brief}`, { exclude: proposals.map((p) => p.model) }));
    } catch (e) { console.error(e.message); }
  }
  if (!proposals.length) throw new Error('design council: no model answered');
  const { value: design } = await m.ask('technical-director',
    `Compare these proposals against the code. Say where they disagree and why one wins, then give one final plan of at most 300 words.\n${brief}\n\n${proposals.map((p, i) => `PROPOSAL ${i + 1}:\n${p.value}`).join('\n\n')}`);
  return { design, members: proposals.map((p) => p.model) };
}

async function implement() {
  const task = (process.env.TIA_TASK || '').trim();
  if (!task) throw new Error('TIA_TASK is empty');
  if (git('status', '--porcelain', '--', '.', `:(exclude)${OUT}`).trim()) throw new Error('working tree is not clean');
  const trusted = gitControlState();
  const assertGitUntouched = () => {
    if (gitControlState() !== trusted) { console.error('SECURITY: a model changed .git control files; aborting'); process.exit(1); }
  };
  // every attempt starts from a clean tree, so a failed model leaves nothing behind
  const reset = () => { assertGitUntouched(); git('reset', '--hard', '-q'); git('clean', '-fdq', '-e', OUT); };
  const m = createManager();
  try {
    // optional: a sharper brief for the planner and engineer; the task itself stays authoritative
    let brief = '';
    try {
      ({ value: brief } = await m.ask('prompt-writer', `Write the brief for this task.\nTASK:\n${task}`, { timeoutMs: 120000 }));
    } catch (e) { console.error(e.message); }
    const spec = brief ? `${task}\n\nBRIEF (details only; the task above wins on any conflict):\n${brief.slice(0, 2000)}` : task;
    const { value: plan } = await m.ask('technical-director',
      `Plan this task. Answer with JSON only: {"engineer":"one of ${engineers.join('|')}","complex":true|false,"steps":["..."],"risks":["..."]}\n\nTASK:\n${spec}`,
      { parse: parsePlan });
    let design = '', members = [];
    if (plan.complex) ({ design, members } = await council(m, spec, plan.steps));
    const role = plan.engineer;
    const { model } = await m.ask(role, `Implement this task by editing files.\nTASK:\n${spec}\nSTEPS:\n${plan.steps.join('\n')}\n${design}\nWhen done, summarise what you changed.`,
      { before: reset, parse: (t) => { assertGitUntouched(); if (!changedFiles().length) throw new Error('no file changed'); return t; } });
    assertGitUntouched();
    const files = changedFiles();
    const bad = files.filter((f) => !pathAllowed(f, roles[role].paths));
    if (bad.length) throw new Error(`${role} touched protected files: ${bad.join(', ')}`);
    save('change.patch', git('diff', '--cached', '--binary', '--no-renames'));
    // reviewers have no tools, so they get the surrounding lines with the diff
    save('context.patch', git('diff', '--cached', '--no-renames', '-U30'));
    save('plan.json', JSON.stringify({ task, ...plan, author: model, design, members }, null, 2));
  } finally {
    summary(`## Implement\n${callTable(m.log)}`);
  }
}

function parseReview(text) {
  const r = extractJson(text);
  if (!['approve', 'changes'].includes(r.verdict) || !Array.isArray(r.findings)) throw new Error('bad review format');
  return r;
}

async function review() {
  const plan = JSON.parse(readFileSync(`${OUT}/plan.json`, 'utf8'));
  const patch = readFileSync(`${OUT}/change.patch`, 'utf8');
  if (patch.length > 60000) throw new Error('patch too large to review reliably; split the task');
  let shown = patch;
  try {
    const wide = readFileSync(`${OUT}/context.patch`, 'utf8');
    if (wide.length <= 60000) shown = wide;
  } catch {}
  const m = createManager();
  const ask = `Review this change. Answer with JSON only: {"verdict":"approve"|"changes","findings":["..."]}\nTASK:\n${plan.task}\nTEST RESULT: ${process.env.TIA_TESTS || 'unknown'}\nDIFF:\n${shown}`;
  const opts = { parse: parseReview, exclude: [plan.author], timeoutMs: 300000,
    repair: 'Your whole answer must be one JSON object like {"verdict":"approve","findings":[]} and nothing else.' };
  const result = { reviews: {}, approved: false };
  try {
    const first = await m.ask('independent-reviewer', ask, opts);
    const second = await m.ask('security-reviewer', ask, opts);
    for (const [name, r] of [['independent-reviewer', first], ['security-reviewer', second]]) result.reviews[name] = { model: r.model, ...r.value };
    result.selfReview = [first.model, second.model].includes(plan.author);
    let verdict = first.value.verdict;
    if (first.value.verdict !== second.value.verdict) {
      const d = await m.ask('technical-director', `The reviewers disagree. Check the code and decide. JSON only, same format.\n${JSON.stringify(result.reviews)}\nDIFF:\n${patch}`, { parse: parseReview });
      result.reviews.arbitration = { model: d.model, ...d.value };
      verdict = d.value.verdict;
    }
    // a model approving its own change does not count
    result.approved = verdict === 'approve' && process.env.TIA_TESTS === 'success' && !result.selfReview;
  } finally {
    const body = [`## AI organisation report`, `**Task:** ${plan.task}`, `**Engineer:** ${plan.engineer} (${plan.author})`,
      plan.design ? `### Design council (${plan.members.join(', ')})\n${plan.design}` : '',
      `**Tests:** ${process.env.TIA_TESTS || 'unknown'}`, `**AI verdict:** ${result.approved ? 'approve' : 'needs work'} (advisory; a human merges)`,
      result.selfReview ? '**Warning:** only the author model was available for one review.' : '',
      ...Object.entries(result.reviews).map(([n, r]) => `### ${n} (${r.model}): ${r.verdict}\n${r.findings.map((f) => '- ' + String(f)).join('\n') || '- no findings'}`),
      `### Model calls\n${callTable(m.log)}`].filter(Boolean).join('\n\n').replace(/@/g, '@\u200b'); // no accidental mentions
    save('report.md', body);
    save('verdict.json', JSON.stringify({ approved: result.approved }));
    summary(body);
  }
}

// Can a model really edit a file as a coder? The written file is only read, never executed.
async function probe(refs) {
  const rows = ['| model | result |', '|---|---|'];
  const root = process.cwd();
  for (const ref of refs) {
    const why = blockedReason(ref);
    let result = why;
    if (!why) {
      const dir = mkdtempSync(join(tmpdir(), 'tia-probe-'));
      cpSync(join(root, '.opencode'), join(dir, '.opencode'), { recursive: true });
      cpSync(join(root, 'opencode.json'), join(dir, 'opencode.json'));
      const r = await runOpenCode({ model: ref, agent: 'gameplay-engineer', cwd: dir, timeoutMs: 180000,
        prompt: 'Create the file src/probe.js containing an exported JavaScript function named add that returns the sum of its two arguments.' });
      let written = '';
      try { written = readFileSync(join(dir, 'src', 'probe.js'), 'utf8'); } catch {}
      result = /export[\s\S]*add/.test(written) ? 'CODES' : `no usable file (${r.ok ? 'answered without writing' : r.kind + ': ' + r.error.slice(0, 160)})`;
    }
    rows.push(`| ${ref} | ${result.replace(/[\n|]/g, ' ')} |`);
  }
  summary(`## Coder probe\n${rows.join('\n')}`);
}

const [cmd, flag] = process.argv.slice(2);
const stages = { status: () => status(flag === '--live'), probe: () => probe(process.argv.slice(3)), implement, review };
if (!stages[cmd]) { console.error('usage: org.mjs status [--live] | implement | review'); process.exit(2); }
stages[cmd]().catch((e) => { console.error(e.message); process.exit(1); });
