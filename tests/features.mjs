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
  const extra = await page.evaluate(async () => {
    const { ITEMS } = await import('/src/features/lost-items.js');
    const { START, FINISH } = await import('/src/features/walk-race.js');
    const g = window.TIA_CITY_TEST;
    const { player, features } = g;

    // Exercise the real player class in Chromium, where the same import map
    // resolves Three.js as the running game (the Node test runner uses no CDN).
    const { FirstPersonPlayer } = await import('/src/player.js');
    const THREE = await import('three');
    const probe = new FirstPersonPlayer(new THREE.PerspectiveCamera(), []);
    probe.cameraBob = 0.04; probe.landDip = 0.08; probe.gait = 3;
    probe.speed = 7; probe.isRunning = true;
    const probeVehicle = { group: new THREE.Group(), halfWidth: 1, halfLength: 2, driveSpeed: 12 };
    if (!probe.enterVehicle(probeVehicle) || probe.lastDriveSpeed !== 12
      || probe.cameraBob !== 0 || probe.landDip !== 0 || probe.gait !== 0
      || probe.speed !== 0 || probe.isRunning) problems.push('entering a vehicle retained walking camera state');
    probe.cockpitPitch = 0.03; probe.cockpitRoll = -0.04;
    probe.lastDriveSpeed = 18; probe.cameraBob = 0.03; probe.landDip = 0.04;
    probe.gait = 9; probe.speed = 10; probe.isRunning = true;
    if (!probe.exitVehicle() || probe.isDriving || probe.lastDriveSpeed !== 0
      || probe.cockpitPitch !== 0 || probe.cockpitRoll !== 0
      || probe.cameraBob !== 0 || probe.landDip !== 0 || probe.gait !== 0
      || probe.speed !== 0 || probe.isRunning) problems.push('exiting a vehicle retained stale cockpit motion');

    const dynamic = player.dynamicColliders;
    player.setDynamicColliders([]);
    const stuck = [...ITEMS, START, FINISH].filter((p) => player.collides(p.x, p.z, 0.3)).map((p) => `${p.x},${p.z}`);
    player.setDynamicColliders(dynamic);
    const problems = stuck.length ? ['points inside obstacles: ' + stuck.join('; ')] : [];
    const { KIOSKS } = await import('/src/features/quiz-data.js');
    const { CLUES } = await import('/src/features/treasure-logic.js');
    const { LANDMARKS } = await import('/src/features/places.js');
    const { SPOTS: CROUCH_SPOTS } = await import('/src/features/crouch-explorer.js');
    player.setDynamicColliders([]);
    const blockedSpots = [...KIOSKS, ...CLUES, ...LANDMARKS, ...CROUCH_SPOTS, { x: -61.3, z: 12 }].filter((p) => player.collides(p.x, p.z, 0.3)).map((p) => `${p.x},${p.z}`);
    player.setDynamicColliders(dynamic);
    if (blockedSpots.length) problems.push('interactive and exploration markers inside obstacles: ' + blockedSpots.join('; '));
    // every key twice, with a few frames of movement and weather changes in between
    for (let round = 0; round < 2; round++) {
      for (const code of ['KeyZ', 'KeyX', 'KeyV', 'Digit5', 'KeyU', 'Digit7', 'Digit8', 'Digit9', 'KeyC', 'KeyT', 'Digit1', 'Minus', 'Equal', 'Digit4', 'Digit0']) {
        dispatchEvent(new KeyboardEvent('keydown', { code }));
        player.position.x += 2.5;
        features.update(0.6, { playing: true, night: round === 1, weather: round ? 'rain' : 'clear', hour: round ? 6.2 : 5.9, indoors: false });
      }
    }
    features.game.emit('mission:done', { id: 'test' });
    // the hub: every job point and station must be open, and one job must be playable to the end
    const { JOBS, STATIONS } = await import('/src/features/job-data.js');
    const { SPOTS } = await import('/src/features/photo-counter.js');
    player.setDynamicColliders([]);
    const closed = [...JOBS.flatMap((j) => j.points), ...STATIONS, ...SPOTS, { x: 8.7, z: -105 }, { x: -8.7, z: -35 }]
      .filter((p) => player.collides(p.x, p.z, 0.3)).map((p) => `${p.x},${p.z}`);
    player.setDynamicColliders(dynamic);
    if (closed.length) problems.push('job points inside obstacles: ' + [...new Set(closed)].join('; '));
    const tick = () => features.update(0.1, { playing: true, night: false, weather: 'clear', hour: 12, indoors: false });
    const tap = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }));
    const before = features.game.shared.wallet.balance;
    tap('Backslash'); tap('Period');
    for (const p of JOBS[0].points) { player.position.set(p.x, 0, p.z); tick(); }
    if (features.game.shared.wallet.balance !== before + JOBS[0].cash) problems.push('delivery job did not pay');
    features.update(0.2, { playing: true, night: false, weather: 'clear', hour: 12, indoors: false });
    const step = () => features.update(0.1, { playing: true, night: false, weather: 0, hour: 12, indoors: false });
    const press = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }));
    player.position.set(ITEMS[0].x, 0, ITEMS[0].z); step();
    const save = () => JSON.parse(localStorage.getItem('tia-city-save-v1') || '{}');
    if (!String(save()['lost-items']).includes('item_0')) problems.push('gem not collected');
    player.position.set(START.x, 0, START.z); step(); press('KeyG'); step(); step();
    if (save().walkRaceBest !== undefined) problems.push('race ended at its own start');
    player.position.set(FINISH.x, 0, FINISH.z); step();
    if (!(save().walkRaceBest > 0)) problems.push('race did not finish');

    // The memory kiosk must reveal a sequence, accept the matching order, and
    // keep a newly opened round alive after an earlier round's close timer.
    const memoryBox = document.querySelector('[data-memory-kiosk]');
    if (!memoryBox) problems.push('memory kiosk panel is missing');
    else {
      press('Numpad0');
      const sequence = [...memoryBox.querySelectorAll('.slot')].map((slot) => slot.textContent);
      if (sequence.length !== 4 || sequence.some((value) => !/^[1-4]$/.test(value))) {
        problems.push('memory kiosk did not show its four-symbol preview: ' + sequence.join(','));
      }
      await new Promise((resolve) => setTimeout(resolve, 2300));
      if ([...memoryBox.querySelectorAll('.slot')].some((slot) => slot.textContent !== '')) {
        problems.push('memory kiosk did not hide the preview before input');
      }
      for (const value of sequence) press('Numpad' + value);
      if (!memoryBox.textContent.includes('آفرین')) problems.push('memory kiosk rejected a correct sequence');
      press('Numpad0');
      press('Numpad0');
      await new Promise((resolve) => setTimeout(resolve, 1600));
      if (memoryBox.hidden) problems.push('an old memory timer closed a newly opened round');
      press('Numpad0');
    }

    for (const code of ['KeyO', 'KeyK', 'KeyI', 'KeyB', 'KeyL']) press(code);
    step();
    if (!features.game.shared.objects.beacon) problems.push('mission beacon was removed from shared objects');
    const boxes = [...features.game.dock.querySelectorAll('.feature-chip')].filter((e) => e.offsetParent !== null || e.getClientRects().length);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].getBoundingClientRect(), b = boxes[j].getBoundingClientRect();
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) problems.push(`readouts overlap: ${boxes[i].textContent} / ${boxes[j].textContent}`);
    }
    const stray = [...features.game.hud.children].filter((e) => !e.hidden && e.id !== 'features-dock' && getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().right > innerWidth - 40 && e.getBoundingClientRect().top < 400 && e.getBoundingClientRect().width < innerWidth / 2);
    if (stray.length) problems.push('readouts outside the dock: ' + stray.map((e) => e.textContent).join(' | '));
    for (const code of ['KeyO', 'KeyK', 'KeyI', 'KeyB', 'KeyL']) press(code);
    return problems;
  });
  problems.push(...extra);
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
