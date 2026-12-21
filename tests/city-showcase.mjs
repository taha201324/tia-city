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
    game.life.mixerUpdates = 0;
    const t0 = performance.now();
    for (let i = 0; i < 180; i++) game.life.update(1 / 30, 100 + i / 30, game.player.position, false);
    window.__lifeUpdateMs = (performance.now() - t0) / 180;
    window.__mixerPerFrame = game.life.mixerUpdates / 180;
  });
  // Mean colour of the sky band (top quarter) and the whole frame, read in the same task as the render.
  const colour = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    game.renderOnce();
    const src = game.renderer.domElement;
    const probe = document.createElement('canvas');
    probe.width = 64; probe.height = 36;
    const ctx = probe.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, 64, 36);
    const mean = (y0, y1) => {
      const d = ctx.getImageData(0, y0, 64, y1 - y0).data;
      let r = 0, g = 0, b = 0, n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
    };
    // Approximate triangle budget by category (all visible meshes, ignoring frustum): shows where the load is.
    const budget = { trees: 0, pedestrians: 0, instancedOther: 0, other: 0 };
    const biggest = [];
    game.renderer.domElement && game.scene && game.scene.traverseVisible(object => {
      if (!object.isMesh || !object.geometry) return;
      const g = object.geometry;
      const base = (g.index ? g.index.count : g.attributes.position.count) / 3;
      const tris = base * (object.isInstancedMesh ? object.count : 1);
      if (object.name && object.name.startsWith('real-tree')) budget.trees += tris;
      else if (object.isSkinnedMesh) budget.pedestrians += tris;
      else if (object.isInstancedMesh) budget.instancedOther += tris;
      else budget.other += tris;
      biggest.push([object.name || object.type + (object.isSkinnedMesh ? ':skinned' : ''), Math.round(tris)]);
    });
    biggest.sort((x, y) => y[1] - x[1]);
    Object.keys(budget).forEach(k => { budget[k] = Math.round(budget[k]); });
    return { budget, biggest: biggest.slice(0, 6), sky: mean(0, 9), frame: mean(0, 36), mixerPerFrame: window.__mixerPerFrame, lifeUpdateMs: window.__lifeUpdateMs, culledPeople: game.life.lastCulledPedestrians, trees: game.city.treeLodStats };
  });
  await page.screenshot({ path: path.join(out, name), timeout: 60000 });
  const stats = await page.evaluate(() => {
    const info = window.TIA_CITY_TEST.renderer.info;
    return { drawCalls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs ? info.programs.length : null };
  });
  stats.skyRGB = colour.sky;
  stats.frameRGB = colour.frame;
  stats.mixerUpdatesPerFrame = colour.mixerPerFrame;
  stats.culledPedestrians = colour.culledPeople;
  stats.trees = colour.trees;
  stats.triangleBudget = colour.budget;
  stats.biggestMeshes = colour.biggest;
  stats.lifeUpdateMs = colour.lifeUpdateMs;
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
// Golden hour from both sides of the sun (sun is in the west, slightly north, at 18:30).
const sunFacing = { from: [40, -70], to: [-95, -92, 20] };
const sunBehind = { from: [-40, -70], to: [95, -48, 8] };
results['city-06b-sunset-facing-sun.png'] = await shot('city-06b-sunset-facing-sun.png', sunFacing);
results['city-06c-sunset-back-to-sun.png'] = await shot('city-06c-sunset-back-to-sun.png', sunBehind);
await page.evaluate(() => window.TIA_CITY_TEST.setTime(6.8));
await sleep(400);
results['city-06d-sunrise-facing-sun.png'] = await shot('city-06d-sunrise-facing-sun.png', { from: [-40, -70], to: [95, -70, 16] });
results['city-06e-sunrise-back-to-sun.png'] = await shot('city-06e-sunrise-back-to-sun.png', { from: [40, -70], to: [-95, -70, 8] });
await page.evaluate(() => window.TIA_CITY_TEST.setTime(22.5));
await sleep(400);
results['city-07-night-avenue.png'] = await shot('city-07-night-avenue.png', views['city-01-avenue-day.png']);
results['city-08-night-intersection.png'] = await shot('city-08-night-intersection.png', views['city-02-intersection-day.png']);
await page.evaluate(() => { const g = window.TIA_CITY_TEST; g.setTime(15); g.setWeather('rain'); });
await sleep(600);
results['city-09-rain-avenue.png'] = await shot('city-09-rain-avenue.png', views['city-01-avenue-day.png']);
// Grazing views over wet ground: puddles show up as dark, mirror-like patches.
results['city-09b-rain-puddles-road.png'] = await shot('city-09b-rain-puddles-road.png', { from: [3.6, -40], to: [3.6, 10, 1.4] });
results['city-09c-rain-puddles-paving.png'] = await shot('city-09c-rain-puddles-paving.png', { from: [-10.5, 20], to: [-10.5, 50, 1.2] });
await page.evaluate(() => { const g = window.TIA_CITY_TEST; g.setWeather('clear'); });
await sleep(600);
results['city-09d-dry-road-same-view.png'] = await shot('city-09d-dry-road-same-view.png', { from: [3.6, -40], to: [3.6, 10, 1.4] });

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
