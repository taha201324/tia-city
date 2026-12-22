// Kenney vehicle verification inside the real traffic system: close-up, mid and distant screenshots, wheel
// spin and steering values, floating-leaf size check and console/asset errors. Fails (exit 1) on any problem.
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
const out = path.resolve(process.env.KENNEY_OUT || 'artifacts/kenney');
await fs.mkdir(out, { recursive: true });
const failures = [];
const expect = (name, ok, detail) => { console.log((ok ? '[PASS] ' : '[FAIL] ') + name + ' - ' + detail); if (!ok) failures.push(name); };
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('console', m => { if (m.type() === 'error') problems.push(m.type() + ': ' + m.text()); });
page.on('pageerror', e => problems.push('pageerror: ' + e.message));
page.on('response', r => { if (r.status() >= 400) problems.push('HTTP ' + r.status() + ' ' + r.url()); });
await page.goto(process.env.BASE_URL || 'http://127.0.0.1:8000', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.TIA_CITY_TEST?.tower && (window.TIA_CITY_TEST?.realPeopleLoaded || window.TIA_CITY_TEST?.realPeopleError), null, { timeout: 150000, polling: 250 });
const info = await page.evaluate(async () => {
  const g = window.TIA_CITY_TEST;
  const count = await g.life.kenneyVehiclesReady;
  g.locked = true; g.setWeather('clear'); g.setTime(12.5);
  const swapped = g.life.vehicles.filter(v => v.glbWheels);
  return { count, error: g.life.kenneyVehicleError || null, swapped: swapped.length, parked: swapped.filter(v => v.parked).length, types: [...new Set(swapped.map(v => v.glbWheels.length))] };
});
console.log('kenney', JSON.stringify(info));
async function shot(name, dist, lateral, height = 1.7) {
  const r = await page.evaluate(({ dist, lateral, height }) => {
    const g = window.TIA_CITY_TEST;
    if (g.inTower) g.tower.exit(g.player);
    // Pick a moving Kenney vehicle in the real traffic.
    const v = g.life.vehicles.find(x => x.glbWheels && x.active && !x.parked && Math.abs(x.group.position.x) < 120 && Math.abs(x.group.position.z) < 120) || g.life.vehicles.find(x => x.glbWheels);
    const vx = v.group.position.x, vz = v.group.position.z, h = v.group.rotation.y;
    const fx = Math.sin(h), fz = Math.cos(h);
    const px = vx + fz * lateral - fx * dist * 0.4 + (-fx) * 0, pz = vz - fx * lateral - fz * 0 - fz * dist * 0.4;
    const p = g.player;
    p.position.set(px, 0, pz); p.setBaseY(0);
    p.yaw = Math.atan2(-(vx - px), -(vz - pz));
    p.pitch = Math.atan2(0.7 - height, Math.hypot(vx - px, vz - pz));
    p.update(1 / 60, g.keys, true);
    g.renderOnce();
    const rot = v.glbWheels.map(w => +w.node.rotation.x.toFixed(2));
    const steer = v.glbWheels.filter(w => w.steer).map(w => +w.node.rotation.y.toFixed(3));
    return { pos: [+vx.toFixed(1), +vz.toFixed(1)], dist: +Math.hypot(vx - px, vz - pz).toFixed(1), rot, steer, speed: +v.speed.toFixed(1), halfLength: +v.halfLength.toFixed(2), halfWidth: +v.halfWidth.toFixed(2) };
  }, { dist, lateral, height });
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(r));
  return r;
}
async function advance(n, dt = 1 / 30) {
  await page.evaluate(({ n, dt }) => { const g = window.TIA_CITY_TEST; for (let i = 0; i < n; i++) g.life.update(dt, 100 + i * dt, g.player.position, false); }, { n, dt });
}
await advance(120);
await shot('01-closeup-side', 6, 5);
await advance(20);
await shot('02-closeup-rear', 7, 1.2);
await advance(20);
await shot('03-mid', 16, 6, 2.5);
await advance(20);
await shot('04-distant', 45, 8, 3);
// wheel rotation check: two frames
const w1 = await shot('05-wheels-a', 7, 5);
await advance(15);
const w2 = await page.evaluate(() => { const v = window.TIA_CITY_TEST.life.vehicles.find(x => x.glbWheels && x.active && !x.parked); return v.glbWheels.map(w => +w.node.rotation.x.toFixed(2)); });
console.log('wheel rotation sample before/after', JSON.stringify(w1.rot), JSON.stringify(w2));
// steering: force a steer angle on a kenney car and render
const steer = await page.evaluate(() => {
  const g = window.TIA_CITY_TEST;
  const v = g.life.vehicles.find(x => x.glbWheels && x.active && !x.parked);
  v.steerAngle = 0.5;
  g.life.update(1 / 60, 200, g.player.position, false);
  return v.glbWheels.map(w => ({ steer: w.steer, y: +w.node.rotation.y.toFixed(2) }));
});
console.log('steer', JSON.stringify(steer));
// leaves
const leaves = await page.evaluate(() => {
  const g = window.TIA_CITY_TEST;
  const l = g.scene.getObjectByName('leaves');
  return l ? { visible: l.visible, sizeAttenuation: l.material.sizeAttenuation, size: l.material.size } : null;
});
console.log('leaves', JSON.stringify(leaves));
await page.evaluate(() => { const g = window.TIA_CITY_TEST; const p = g.player; p.position.set(3.6, 0, 20); p.setBaseY(0); p.yaw = 0; p.pitch = 0.05; p.update(1 / 60, g.keys, true); for (let i = 0; i < 90; i++) g.life.update(1 / 30, 300 + i / 30, p.position, false); g.renderOnce(); });
await page.screenshot({ path: `${out}/06-leaves-near-camera.png` });
expect('Kenney vehicles are part of the live traffic', info.swapped >= 3 && !info.error, JSON.stringify(info));
expect('Wheels rotate over time', JSON.stringify(w1.rot) !== JSON.stringify(w2), JSON.stringify(w1.rot) + ' -> ' + JSON.stringify(w2));
expect('Front wheels steer', steer.some(w => w.steer && Math.abs(w.y) > 0.1) && steer.every(w => w.steer || w.y === 0), JSON.stringify(steer));
expect('Floating leaves use fixed pixel size', leaves && leaves.sizeAttenuation === false && leaves.size < 6, JSON.stringify(leaves));
expect('Vehicle scale is plausible', w1.halfLength > 0.9 && w1.halfLength < 2.6 && w1.halfWidth > 0.4 && w1.halfWidth < 1.4, 'halfLength ' + w1.halfLength + ' halfWidth ' + w1.halfWidth);
expect('No console errors or failed asset requests', problems.length === 0, JSON.stringify(problems.slice(0, 10)));
await browser.close();
if (failures.length) { console.error('Failed: ' + failures.join('; ')); process.exit(1); }
