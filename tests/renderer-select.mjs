// Unit tests for backend choice, then a browser run of the WebGPU/WebGL2 prototype page.
import { chooseBackend } from '../src/renderer-select.js';
let failed = false;
const check = (name, ok, detail = '') => { console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`); if (!ok) failed = true; };

check('WebGPU chosen when adapter exists', chooseBackend({ hasNavigatorGpu: true, adapterAvailable: true, hasWebgl2: true }).backend === 'webgpu');
check('WebGL2 fallback without adapter', chooseBackend({ hasNavigatorGpu: true, adapterAvailable: false, hasWebgl2: true }).backend === 'webgl2');
check('WebGL2 fallback without navigator.gpu', chooseBackend({ hasNavigatorGpu: false, adapterAvailable: false, hasWebgl2: true }).backend === 'webgl2');
check('No backend reported when nothing works', chooseBackend({ hasNavigatorGpu: false, adapterAvailable: false, hasWebgl2: false }).backend === 'none');

if (process.env.BASE_URL) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => console.log('[PAGEERROR]', e.message));
    page.on('console', m => { if (m.type() === 'error') console.log('[CONSOLE]', m.text()); });
    page.on('requestfailed', r => console.log('[REQFAIL]', r.url(), r.failure()?.errorText));
    await page.goto(process.env.BASE_URL + '/webgpu-prototype.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__PROTO && window.__PROTO.done, null, { timeout: 60000 });
    const proto = await page.evaluate(() => window.__PROTO);
    console.log('[INFO] prototype result', JSON.stringify(proto));
    check('Prototype renders frames on the chosen backend', !proto.error && proto.frames === 30 && ['webgpu', 'webgl2'].includes(proto.backend), proto.error || `${proto.backend} ${proto.avgFrameMs.toFixed(1)} ms/frame`);
  } finally { await browser.close(); }
}
process.exit(failed ? 1 : 0);
