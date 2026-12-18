import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl']
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:8000', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForSelector('canvas', { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('hidden'), { timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.TIA_CITY_TEST), { timeout: 30000 });
  await page.waitForTimeout(500);

  const initial = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    return {
      title: document.title,
      canvas: {
        width: document.querySelector('canvas').width,
        height: document.querySelector('canvas').height
      },
      characterParts: game.player.object3D.children.length,
      cameraDistance: game.player.camera.position.distanceTo(game.player.position),
      qualityButton: document.querySelector('#qualityButton')?.textContent
    };
  });

  if (!initial.title.includes('TIA CITY')) throw new Error('Unexpected page title');
  if (initial.canvas.width < 640 || initial.canvas.height < 400) throw new Error('3D canvas has an invalid size');
  if (initial.characterParts < 1) throw new Error('Third-person character was not attached');
  if (initial.cameraDistance < 2) throw new Error('Third-person camera is too close to the player');
  if (!initial.qualityButton) throw new Error('Graphics quality control is missing');

  const movement = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const player = game.player;
    const startZ = player.position.z;
    game.locked = true;
    game.keys.add('KeyW');
    for (let i = 0; i < 45; i++) player.update(1 / 60, game.keys, true);
    game.keys.clear();
    const walked = player.position.z - startZ;

    const runStart = player.position.z;
    game.keys.add('KeyW');
    game.keys.add('ShiftLeft');
    for (let i = 0; i < 45; i++) player.update(1 / 60, game.keys, true);
    game.keys.clear();
    const ran = player.position.z - runStart;

    const oldYaw = player.yaw;
    player.look(120, -20);
    const cameraRotated = Math.abs(player.yaw - oldYaw) > 0.1;

    game.keys.add('Space');
    player.update(1 / 60, game.keys, true);
    const jumpStarted = !player.onGround && player.velocity.y > 0;
    game.keys.clear();
    for (let i = 0; i < 150; i++) player.update(1 / 60, game.keys, true);
    const landed = player.onGround && player.position.y === 0;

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

  if (movement.walked < 0.8) throw new Error('WASD movement did not move the character');
  if (movement.ran <= movement.walked) throw new Error('Shift did not increase movement speed');
  if (!movement.cameraRotated) throw new Error('Mouse input did not rotate the camera');
  if (!movement.jumpStarted) throw new Error('Space did not start a jump');
  if (!movement.landed) throw new Error('Player did not return to the ground');
  if (!movement.wallStopped) throw new Error('Building collision did not stop the player');

  await page.waitForTimeout(250);
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Third-person browser test passed:', initial, movement);
} finally {
  await browser.close();
}
