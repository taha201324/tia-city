// Every graphics module must load, run by day and night, and stay inside its budget.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8000';
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
});
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on('pageerror', (e) => problems.push('page error: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => Boolean(window.TIA_CITY_TEST), null, { timeout: 120000, polling: 1000 });
  mkdirSync('test-output/gfx', { recursive: true });
  for (const [label, hour] of [['day', 12.5], ['night', 22.5]]) {
    await page.evaluate((h) => { const game = window.TIA_CITY_TEST; game.setQuality(1); game.setTime(h); game.locked = true; }, hour);
    await page.waitForFunction(() => window.TIA_CITY_TEST.gfx.ready, null, { timeout: 240000, polling: 500 });
    await page.evaluate(() => window.TIA_CITY_TEST.gfx.ready);
    await page.waitForTimeout(8000);
    await page.screenshot({ path: `test-output/gfx/${label}.png`, timeout: 120000 }).catch(() => {});
  }
  const report = await page.evaluate(async () => {
    const { ENABLED } = await import('/src/gfx/enabled.js');
    const gfx = window.TIA_CITY_TEST.gfx;
    return {
      enabled: ENABLED,
      errors: gfx.errors,
      modules: gfx.modules.map(({ name, group }) => {
        let drawables = 0, triangles = 0;
        group.traverse((o) => {
          if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return;
          drawables++;
          if (!o.isMesh) return;
          const g = o.geometry;
          triangles += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
        });
        return { name, drawables, triangles: Math.round(triangles) };
      })
    };
  });
  console.log(JSON.stringify(report.modules));
  problems.push(...report.errors);
  for (const name of report.enabled) if (!report.modules.some((m) => m.name === name)) problems.push('not loaded: ' + name);
  for (const m of report.modules) {
    if (m.drawables < 1 || m.drawables > 6) problems.push(`${m.name}: ${m.drawables} drawables (1-6 allowed)`);
    if (m.triangles > 40000) problems.push(`${m.name}: ${m.triangles} triangles (40000 allowed)`);
  }
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
}
if (problems.length) { console.error('FAIL\n' + problems.join('\n')); process.exit(1); }
console.log('PASS graphics modules');
process.exit(0);
