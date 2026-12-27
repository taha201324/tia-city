// Features load in the real game, mission points are reachable and completing one saves progress.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8000';
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
});
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => problems.push('page error: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problems.push(m.text()); });
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => Boolean(window.TIA_CITY_TEST), null, { timeout: 200000, polling: 1000 });
  await page.evaluate(() => window.TIA_CITY_TEST.features.ready);
  const blocked = await page.evaluate(async () => {
    const { MISSIONS } = await import('/src/features/mission-logic.js');
    const { player } = window.TIA_CITY_TEST;
    const dynamic = player.dynamicColliders;
    player.setDynamicColliders([]);
    const list = MISSIONS.flatMap((m) => m.points.filter((p) => player.collides(p.x, p.z, 0.3)).map((p) => `${m.id} ${p.x},${p.z}`));
    player.setDynamicColliders(dynamic);
    return list;
  });
  if (blocked.length) problems.push('mission points inside obstacles: ' + blocked.join('; '));
  await page.evaluate(() => { const g = window.TIA_CITY_TEST; g.locked = true; g.player.position.set(8.7, 0, 24); });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('tia-city-save-v1') || '{}').mission === 1, null, { timeout: 60000, polling: 500 });
  await page.waitForTimeout(3000);
  mkdirSync('test-output', { recursive: true });
  await page.screenshot({ path: 'test-output/features.png', timeout: 120000 }).catch(() => {});
  const report = await page.evaluate(() => ({ errors: window.TIA_CITY_TEST.features.errors, loaded: window.TIA_CITY_TEST.features.modules.map((m) => m.name) }));
  problems.push(...report.errors);
  const { ENABLED } = await page.evaluate(async () => ({ ENABLED: (await import('/src/features/enabled.js')).ENABLED }));
  for (const name of ENABLED) if (!report.loaded.includes(name)) problems.push('not loaded: ' + name);
  console.log('loaded: ' + report.loaded.join(', '));
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
}
if (problems.length) { console.error('FAIL\n' + problems.join('\n')); process.exit(1); }
console.log('PASS features');
process.exit(0);
