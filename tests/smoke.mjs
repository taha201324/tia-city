import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl']
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  console.log('[SMOKE] Navigating to local game...');
  await page.goto('http://127.0.0.1:8000', { waitUntil: 'domcontentloaded', timeout: 60000 });
  console.log('[SMOKE] DOM content loaded.');
  await page.waitForSelector('canvas', { state: 'attached', timeout: 30000 });
  await page.waitForFunction(() => { const canvas = document.querySelector('canvas'); const rect = canvas?.getBoundingClientRect(); return Boolean(canvas && canvas.width >= 640 && canvas.height >= 400 && rect && rect.width > 0 && rect.height > 0); }, { timeout: 30000 });
  console.log('[SMOKE] WebGL canvas attached.');
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('hidden'), { timeout: 30000 });
  console.log('[SMOKE] City construction completed.');
  await page.waitForFunction(() => Boolean(window.TIA_CITY_TEST), { timeout: 30000 });
  console.log('[SMOKE] Game test interface ready.');
  const assetResponse = await page.request.get('http://127.0.0.1:8000/assets/people/quaternius-human.glb', { timeout: 15000 });
  console.log('[SMOKE] Local GLB HTTP status:', assetResponse.status(), 'bytes:', (await assetResponse.body()).length);

  const initial = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const player = game.player;
    return {
      title: document.title,
      canvas: {
        width: document.querySelector('canvas').width,
        height: document.querySelector('canvas').height
      },
      cameraHeight: player.camera.position.y,
      cameraDistance: player.camera.position.distanceTo(player.position),
      handModels: player.object3D.children.length,
      qualityButton: document.querySelector('#qualityButton')?.textContent,
      startVisible: !document.querySelector('#startScreen')?.classList.contains('hidden')
    };
  });

  if (!initial.title.includes('TIA CITY')) throw new Error('Unexpected page title');
  if (initial.canvas.width < 640 || initial.canvas.height < 400) throw new Error('3D canvas has an invalid size');
  if (initial.cameraHeight < 1.5 || initial.cameraHeight > 2.0) throw new Error('Camera is not positioned at human eye height');
  if (initial.cameraDistance > 2.2) throw new Error('Camera is not in first-person mode');
  if (initial.handModels < 2) throw new Error('First-person hands were not attached to the camera');
  if (!initial.qualityButton) throw new Error('Graphics quality control is missing');
  if (!initial.startVisible) throw new Error('Initial start screen is missing');

  await page.evaluate(() => document.querySelector('#startScreen')?.classList.add('hidden'));
  console.log('[SMOKE] Start overlay dismissed for HUD testing.');

  await page.waitForFunction(() => window.TIA_CITY_TEST?.realPeopleLoaded || window.TIA_CITY_TEST?.realPeopleError, { timeout: 30000 });
  console.log('[SMOKE] Pedestrian model loading finished.');
  const pedestrianStatus = await page.evaluate(() => ({
    loaded: window.TIA_CITY_TEST.realPeopleLoaded,
    error: window.TIA_CITY_TEST.realPeopleError,
    modeled: window.TIA_CITY_TEST.life.people.filter(person => person.model).length
  }));
  if (!pedestrianStatus.loaded || pedestrianStatus.modeled < 8) {
    throw new Error('Real rigged pedestrians were not loaded: ' + (pedestrianStatus.error || 'unknown error'));
  }

  console.log('[SMOKE] Initial first-person assertions passed.');
  const movement = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const player = game.player;

    const startZ = player.position.z;
    player.velocity.set(0, 0, 0);
    game.locked = true;
    game.keys.add('KeyW');
    for (let i = 0; i < 45; i++) player.update(1 / 60, game.keys, true);
    game.keys.clear();
    const walked = player.position.z - startZ;

    const runStart = player.position.z;
    player.velocity.set(0, 0, 0);
    game.keys.add('KeyW');
    game.keys.add('ShiftLeft');
    for (let i = 0; i < 45; i++) player.update(1 / 60, game.keys, true);
    game.keys.clear();
    const ran = player.position.z - runStart;

    const oldYaw = player.yaw;
    player.look(120, -20);
    player.update(1 / 60, game.keys, true);
    const cameraRotated = Math.abs(player.yaw - oldYaw) > 0.1;

    game.keys.add('Space');
    player.update(1 / 60, game.keys, true);
    const jumpStarted = !player.onGround && player.verticalVelocity > 0 && player.jumpHeight > 0;
    game.keys.clear();
    for (let i = 0; i < 150; i++) player.update(1 / 60, game.keys, true);
    const landed = player.onGround && player.jumpHeight === 0;

    const wall = player.colliders[0];
    const wallStart = wall.minX - 0.7;
    player.position.set(wallStart, 0, (wall.minZ + wall.maxZ) / 2);
    player.velocity.set(0, 0, 0);
    player.yaw = 0;
    game.keys.add('KeyD');
    for (let i = 0; i < 150; i++) player.update(1 / 60, game.keys, true);
    game.keys.clear();
    const wallStopped = player.position.x <= wall.minX - player.radius + 0.06;
    game.locked = false;

    return { walked, ran, cameraRotated, jumpStarted, landed, wallStopped };
  });

  if (movement.walked < 0.8) throw new Error('WASD movement did not move the first-person player');
  if (movement.ran <= movement.walked) throw new Error('Shift did not increase movement speed');
  if (!movement.cameraRotated) throw new Error('Mouse input did not rotate the first-person camera');
  if (!movement.jumpStarted) throw new Error('Space did not start a jump');
  if (!movement.landed) throw new Error('Player did not return to the ground');
  if (!movement.wallStopped) throw new Error('Building collision did not stop the player');

  console.log('[SMOKE] Movement, jump, mouse-look and collision assertions passed.');
  await page.locator('#qualityButton').click();
  console.log('[SMOKE] Graphics quality control clicked.');
  const quality = await page.evaluate(() => ({
    index: window.TIA_CITY_TEST.qualityIndex,
    text: document.querySelector('#qualityButton').textContent
  }));
  if (quality.index !== 2 || !quality.text.includes('فوق')) throw new Error('High graphics preset did not activate');

  await page.locator('#weatherButton').click();
  await page.locator('#timeButton').click();
  await page.locator('#soundButton').click();

  await page.waitForTimeout(500);
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('First-person cinematic browser test passed:', initial, pedestrianStatus, movement, quality);
} finally {
  await browser.close();
}
