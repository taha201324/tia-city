import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const out = path.join(root, 'artifacts', 'screenshots');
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
});
await sleep(500);

async function shot(name, setup, arg) {
  await page.evaluate(setup, arg);
  await sleep(200);
  await page.evaluate(() => window.TIA_CITY_TEST.renderOnce());
  await page.screenshot({ path: path.join(out, name), timeout: 60000 });
  console.log('[SHOT]', name);
}

await shot('tower-exterior.png', () => {
  const game = window.TIA_CITY_TEST;
  const p = game.player;
  p.position.set(70, 0, 150);
  p.setBaseY(0);
  p.yaw = -0.66;
  p.pitch = 0.32;
  p.update(1 / 60, game.keys, true);
});
await shot('tower-lobby.png', () => {
  const game = window.TIA_CITY_TEST;
  game.tower.enter(game.player);
  game.player.position.set(105, 0, 125);
  game.player.yaw = 0;
  game.player.pitch = 0;
  game.player.update(1 / 60, game.keys, true);
});
for (let floor = 1; floor <= 10; floor++) {
  await shot(`tower-floor-${floor}.png`, (floorNumber) => {
    const game = window.TIA_CITY_TEST;
    game.tower.setFloor(floorNumber, { announce: false });
    game.player.position.set(105, floorNumber * 7, 122);
    game.player.yaw = 0;
    game.player.pitch = 0;
    game.player.update(1 / 60, game.keys, true);
  }, floor);
}
for (const [index, floor] of [2, 6, 9].entries()) {
  await shot(`tower-lab-${index + 1}.png`, ({ floorNumber, labIndex }) => {
    const game = window.TIA_CITY_TEST;
    const lab = game.tower.floors[floorNumber].labs[labIndex];
    game.tower.ui.openLab(lab);
  }, { floorNumber: floor, labIndex: index });
  await page.evaluate(() => window.TIA_CITY_TEST.tower.ui.close());
}
await browser.close();
