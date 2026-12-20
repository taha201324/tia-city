// Verifies the Rust/WASM helpers match the JS reference and reports timing for both backends.
import { existsSync } from 'node:fs';
import { loadSim } from '../src/sim-wasm.js';

const wasmPath = new URL('../assets/wasm/tia_sim.wasm', import.meta.url).pathname;
const js = await loadSim('/nonexistent.wasm');
const wasm = await loadSim(wasmPath);
if (!existsSync(wasmPath)) console.log('[INFO] no wasm file present; comparing JS to JS only');
if (existsSync(wasmPath) && wasm.backend !== 'wasm') throw new Error('wasm file exists but failed to load');

let seed = 12345;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
let failures = 0;
const check = (ok, msg) => { console.log(ok ? '[PASS]' : '[FAIL]', msg); if (!ok) failures++; };

for (const count of [1, 112, 5000, 200000]) {
  const xz = new Float32Array(count * 2).map(() => (rand() - 0.5) * 400);
  const a = new Uint8Array(count), b = new Uint8Array(count);
  const va = js.withinRadius(xz, count, 10, -20, 120, a);
  const vb = wasm.withinRadius(xz, count, 10, -20, 120, b);
  check(va === vb && a.every((v, i) => v === b[i]), `withinRadius n=${count} visible=${va}`);
  js.lodBands(xz, count, 10, -20, 30, 90, 180, a);
  wasm.lodBands(xz, count, 10, -20, 30, 90, 180, b);
  check(a.every((v, i) => v === b[i]), `lodBands n=${count}`);
}

for (const [count, iterations] of [[184, 20000], [200000, 50]]) {
  const xz = new Float32Array(count * 2).map(() => (rand() - 0.5) * 400);
  const out = new Uint8Array(count);
  const time = sim => { const t = performance.now(); for (let i = 0; i < iterations; i++) sim.withinRadius(xz, count, 0, 0, 120, out); return (performance.now() - t) / iterations; };
  time(js); time(wasm);
  console.log(`[BENCH] n=${count}: js ${time(js).toFixed(4)} ms/call, ${wasm.backend} ${time(wasm).toFixed(4)} ms/call`);
}
console.log('backend:', wasm.backend);
process.exit(failures ? 1 : 0);
