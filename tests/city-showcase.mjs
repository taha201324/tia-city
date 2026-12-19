// City showcase QA: street views, intersections, park, evening, night and rain, with render statistics.
// Used to review realism and crowd density by eye and to compare draw calls before and after changes.
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const out = process.env.SHOWCASE_OUT ? path.resolve(process.env.SHOWCASE_OUT) : path.join(root, 'artifacts', 'screenshots');
await fs.mkdir(out, { recursive: true });
const quality = Number.isInteger(Number(process.env.SHOWCASE_QUALITY)) ? Number(process.env.SHOWCASE_QUALITY) : 1;
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

await page.goto(process.env.BASE_URL || 'http://127.0.0.1:8000', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.TIA_CITY_TEST?.tower && (window.TIA_CITY_TEST?.realPeopleLoaded || window.TIA_CITY_TEST?.realPeopleError), null, { timeout: 150000, polling: 250 });
await page.evaluate(q => {
  const game = window.TIA_CITY_TEST;
  game.setQuality ? game.setQuality(q) : null;
  game.locked = true;
  game.setWeather('clear');
  game.setTime(12.5);
}, quality);
await sleep(800);

async function shot(name, view) {
  await page.evaluate(({ from, to }) => {
    const game = window.TIA_CITY_TEST;
    const p = game.player;
    if (game.inTower) game.tower.exit(p);
    p.position.set(from[0], 0, from[1]);
    p.setBaseY(0);
    p.yaw = Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]));
    const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
    p.pitch = Math.atan2(to[2] - 1.7, distance);
    p.update(1 / 60, game.keys, true);
  }, view);
  // Let traffic and pedestrians advance a little so the street is not caught at the spawn pose.
  await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    for (let i = 0; i < 180; i++) game.life.update(1 / 30, 100 + i / 30, game.player.position, false);
  });
  await page.evaluate(() => window.TIA_CITY_TEST.renderOnce());
  await page.screenshot({ path: path.join(out, name), timeout: 60000 });
  const stats = await page.evaluate(() => {
    const info = window.TIA_CITY_TEST.renderer.info;
    return { drawCalls: info.render.calls, triangles: info.render.triangles };
  });
  console.log('[SHOT]', name, JSON.stringify(stats));
  return stats;
}

const views = {
  'city-01-avenue-day.png': { from: [3.6, -128], to: [3.6, -20, 8] },
  'city-02-intersection-day.png': { from: [64, 32], to: [70, 78, 5] },
  'city-03-sidewalk-crowd.png': { from: [-10.5, 20], to: [-10.5, 70, 3] },
  'city-04-park-and-blocks.png': { from: [35, 62], to: [35, 30, 6] },
  'city-05-tower-from-avenue.png': { from: [105, 196], to: [105, 105, 55] }
};
const results = {};
for (const [name, view] of Object.entries(views)) results[name] = await shot(name, view);

await page.evaluate(() => window.TIA_CITY_TEST.setTime(18.5));
await sleep(400);
results['city-06-evening-avenue.png'] = await shot('city-06-evening-avenue.png', views['city-01-avenue-day.png']);
await page.evaluate(() => window.TIA_CITY_TEST.setTime(22.5));
await sleep(400);
results['city-07-night-avenue.png'] = await shot('city-07-night-avenue.png', views['city-01-avenue-day.png']);
results['city-08-night-intersection.png'] = await shot('city-08-night-intersection.png', views['city-02-intersection-day.png']);
await page.evaluate(() => { const g = window.TIA_CITY_TEST; g.setTime(15); g.setWeather('rain'); });
await sleep(600);
results['city-09-rain-avenue.png'] = await shot('city-09-rain-avenue.png', views['city-01-avenue-day.png']);

const census = await page.evaluate(() => {
  const life = window.TIA_CITY_TEST.life;
  return { vehicles: life.vehicles?.length ?? null, people: life.people?.length ?? null, activePedestrians: life.activePedestrians ?? null };
});
const timing = await page.evaluate(() => {
  const game = window.TIA_CITY_TEST;
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) game.renderOnce();
  return { msPerFrameSoftware: (performance.now() - t0) / 20 };
});
const summary = { quality, census, timing, views: results };
console.log('[SUMMARY]', JSON.stringify(summary));
await fs.writeFile(path.join(out, 'city-showcase-stats.json'), JSON.stringify(summary, null, 2));
await browser.close();
