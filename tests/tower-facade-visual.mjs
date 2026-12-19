// Facade visual QA for the TIA LAB tower: captures the exterior from the street, at the
// entrance, close to the glass, next to neighbouring blocks and at night, plus the lobby
// and one science floor, so the facade and plaza can be inspected by eye.
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const out = process.env.FACADE_OUT ? path.resolve(process.env.FACADE_OUT) : path.join(root, 'artifacts', 'screenshots');
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

await page.goto(process.env.BASE_URL || 'http://127.0.0.1:8000', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.TIA_CITY_TEST?.tower && window.TIA_CITY_TEST?.realPeopleLoaded, null, { timeout: 120000, polling: 250 });
await page.evaluate(() => {
  const game = window.TIA_CITY_TEST;
  while (game.qualityIndex !== 0) game.cycleQuality();
  game.locked = true;
  game.setTime(12);
});
await sleep(500);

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
  await sleep(200);
  await page.evaluate(() => window.TIA_CITY_TEST.renderOnce());
  await page.screenshot({ path: path.join(out, name), timeout: 60000 });
  console.log('[SHOT]', name);
}

// view = { from: [x, z], to: [x, z, targetHeight] }; the tower stands at x=105, z=105.
const views = {
  'facade-01-full-tower.png': { from: [105, 196], to: [105, 105, 62] },
  'facade-02-front.png': { from: [105, 166], to: [105, 105, 20] },
  'facade-03-entrance-street-level.png': { from: [105, 142], to: [105, 105, 8] },
  'facade-04-close-glass-and-piers.png': { from: [84, 131], to: [92, 105, 14] },
  'facade-05-with-neighbours.png': { from: [30, 150], to: [100, 105, 24] },
  'facade-06-corner-from-road.png': { from: [60, 146], to: [105, 105, 30] }
};
for (const [name, view] of Object.entries(views)) await shot(name, view);

await page.evaluate(() => window.TIA_CITY_TEST.setTime(22));
await sleep(300);
await shot('facade-07-night-full-tower.png', views['facade-01-full-tower.png']);
await shot('facade-08-night-entrance.png', views['facade-03-entrance-street-level.png']);
await page.evaluate(() => window.TIA_CITY_TEST.setTime(12));
await sleep(200);

await page.evaluate(() => {
  const game = window.TIA_CITY_TEST;
  game.tower.enter(game.player);
  game.player.position.set(105, 0, 125);
  game.player.yaw = 0;
  game.player.pitch = 0;
  game.player.update(1 / 60, game.keys, true);
});
await sleep(200);
await page.evaluate(() => window.TIA_CITY_TEST.renderOnce());
await page.screenshot({ path: path.join(out, 'facade-09-lobby-interior.png'), timeout: 60000 });
console.log('[SHOT] facade-09-lobby-interior.png');

await page.evaluate(() => {
  const game = window.TIA_CITY_TEST;
  game.tower.setFloor(4, { announce: false });
  game.player.position.set(105, 28, 122);
  game.player.yaw = 0;
  game.player.pitch = 0;
  game.player.update(1 / 60, game.keys, true);
});
await sleep(200);
await page.evaluate(() => window.TIA_CITY_TEST.renderOnce());
await page.screenshot({ path: path.join(out, 'facade-10-floor-4.png'), timeout: 60000 });
console.log('[SHOT] facade-10-floor-4.png');

const stats = await page.evaluate(() => {
  const game = window.TIA_CITY_TEST;
  const info = game.renderer.info;
  return { drawCalls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries };
});
console.log('[STATS]', JSON.stringify(stats));
await fs.writeFile(path.join(out, 'facade-render-stats.json'), JSON.stringify(stats, null, 2));
await browser.close();
