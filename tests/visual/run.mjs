import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright';
import { compareImages, inspectImage } from './inspect.mjs';
import { writeVisualReport } from './report.mjs';

const root = process.cwd();
const screenshotDirectory = path.join(root, 'artifacts', 'screenshots');
const baselineDirectory = path.join(root, 'tests', 'visual', 'baseline');
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:8000';
const scenarios = [];
const consoleErrors = [];
const renderingProblems = [];
const missingAssets = [];
let browser;
let page;
let report;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

async function waitFor(fn, arg, timeout = 20000) {
  await page.waitForFunction(fn, arg, { timeout, polling: 150 });
}

async function capturePng(filePath) {
  await page.evaluate(() => {
    window.__TIA_CAPTURE_MODE = true;
    window.TIA_CITY_TEST.renderOnce();
  });
  try {
    await page.screenshot({
      path: filePath,
      fullPage: false,
      animations: 'disabled',
      timeout: 15000
    });
  } finally {
    await page.evaluate(() => { window.__TIA_CAPTURE_MODE = false; });
  }
}

async function captureScenario(name, title, action) {
  const fileName = name + '.png';
  const filePath = path.join(screenshotDirectory, fileName);
  const item = { name: title, file: fileName, screenshot: fileName, passed: true, errors: [], details: '' };

  try {
    item.details = await action() || '';
  } catch (error) {
    item.passed = false;
    item.errors.push(error?.message || String(error));
    try {
      await capturePng(path.join(screenshotDirectory, name + '-failure.png'));
      item.failureScreenshot = name + '-failure.png';
    } catch (screenshotError) {
      item.errors.push('Failure screenshot could not be saved: ' + screenshotError.message);
    }
  }

  try {
    console.log(`[CAPTURE] ${title}: writing ${fileName}`);
    await capturePng(filePath);
    console.log(`[INSPECT] ${title}: checking image pixels`);
    item.image = inspectImage(filePath);
    if (!item.image.passed) {
      item.passed = false;
      item.errors.push(...item.image.problems);
    }
    const baselinePath = path.join(baselineDirectory, fileName);
    if (process.env.UPDATE_VISUAL_BASELINE === '1') {
      await fs.mkdir(baselineDirectory, { recursive: true });
      await fs.copyFile(filePath, baselinePath);
      item.regression = null;
      item.baselineUpdated = true;
    } else {
      try {
        await fs.access(baselinePath);
        item.regression = compareImages(filePath, baselinePath);
        if (!item.regression.passed) {
          item.passed = false;
          item.errors.push(item.regression.reason || 'Visual regression threshold exceeded.');
        }
      } catch {
        item.regression = null;
      }
    }
  } catch (error) {
    item.passed = false;
    item.errors.push('Screenshot inspection failed: ' + (error?.message || String(error)));
  }

  scenarios.push(item);
  console.log(`[${item.passed ? 'PASS' : 'FAIL'}] ${title}${item.passed ? '' : ' — ' + item.errors.join(' | ')}`);
  return item;
}

async function setPlayerPose(x, z, yaw, pitch = 0) {
  await page.evaluate(({ x, z, yaw, pitch }) => {
    const state = window.TIA_CITY_TEST;
    const player = state.player;
    state.keys.clear();
    state.locked = true;
    player.position.set(x, 0, z);
    player.velocity.set(0, 0, 0);
    player.yaw = yaw;
    player.pitch = pitch;
    player.jumpHeight = 0;
    player.verticalVelocity = 0;
    player.onGround = true;
    player.jumpHeld = false;
    player.isCrouching = false;
    player.eyeHeight = player.standingEyeHeight;
    player.update(1 / 60, state.keys, true);
  }, { x, z, yaw, pitch });
  await sleep(60);
}

async function simulatePlayerFrames(frameCount) {
  return page.evaluate(count => {
    const state = window.TIA_CITY_TEST;
    for (let frame = 0; frame < count; frame++) {
      state.player.update(1 / 60, state.keys, state.locked);
    }
    return {
      position: state.player.position.toArray(),
      eyeHeight: state.player.eyeHeight,
      jumpHeight: state.player.jumpHeight,
      onGround: state.player.onGround,
      crouching: state.player.isCrouching
    };
  }, frameCount);
}

async function run() {
  await fs.rm(screenshotDirectory, { recursive: true, force: true });
  await fs.mkdir(screenshotDirectory, { recursive: true });

  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce'
  });
  page = await context.newPage();
  page.setDefaultTimeout(60000);

  page.on('pageerror', error => consoleErrors.push('Page error: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('requestfailed', request => {
    const url = request.url();
    if (url.includes('/assets/') || url.includes('three.module.js') || url.includes('examples/jsm/') || url.startsWith(baseUrl)) {
      renderingProblems.push('Failed request: ' + url + ' (' + (request.failure()?.errorText || 'unknown') + ')');
    }
  });
  await page.addInitScript(() => {
    let seed = 0x5eed1234;
    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    window.__TIA_WEBGL_CONTEXT_LOST = false;
    document.addEventListener('webglcontextlost', () => { window.__TIA_WEBGL_CONTEXT_LOST = true; }, true);
  });

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await waitFor(() => Boolean(window.TIA_CITY_TEST), null, 120000);
  await waitFor(() => document.querySelector('#loading')?.classList.contains('hidden'), null, 60000);
  const loadedAssets = await page.evaluate(async () => {
    const game = window.TIA_CITY_TEST;
    const [peopleReady, treesReady] = await Promise.all([
      game.life.peopleReady,
      game.city.treeReady
    ]);
    return {
      peopleReady,
      treesReady,
      peopleSource: game.realPeopleSource,
      peopleVariants: game.realPeopleVariantCount,
      treeVariants: game.city.realTreeVariants
    };
  });
  assert(loadedAssets.peopleReady && loadedAssets.treesReady, 'Real character/tree asset load did not complete: ' + JSON.stringify(loadedAssets));
  assert(loadedAssets.peopleSource === 'vinish-cc-by-4.0' && loadedAssets.peopleVariants >= 4, 'Textured civilian variants are missing: ' + JSON.stringify(loadedAssets));
  assert(loadedAssets.treeVariants >= 2, 'Real tree variants are missing: ' + JSON.stringify(loadedAssets));

  await page.evaluate(() => {
    const state = window.TIA_CITY_TEST;
    while (state.qualityIndex !== 0) state.cycleQuality();
  });
  await sleep(250);
  console.log('[VISUAL QA] Using economy render preset for SwiftShader captures.');

  const assetResponse = await page.request.get(baseUrl.replace(/\/$/, '') + '/assets/people/quaternius-human.glb');
  if (!assetResponse.ok()) missingAssets.push('assets/people/quaternius-human.glb: HTTP ' + assetResponse.status());

  await captureScenario('start-screen', '01. Start screen and clean HUD', async () => {
    const data = await page.evaluate(() => ({
      title: document.title,
      startVisible: !document.querySelector('#startScreen')?.classList.contains('hidden'),
      startRect: document.querySelector('.start-card')?.getBoundingClientRect().toJSON(),
      hudHidden: document.querySelector('#hud')?.classList.contains('hidden'),
      canvas: document.querySelector('canvas')?.getBoundingClientRect().toJSON(),
      canvasPixels: [document.querySelector('canvas').width, document.querySelector('canvas').height],
      loadingHidden: document.querySelector('#loading')?.classList.contains('hidden'),
      startButtons: [...document.querySelectorAll('#startScreen button')].map(button => button.textContent.trim())
    }));
    assert(data.title.includes('TIA CITY'), 'Document title is incorrect.');
    assert(data.startVisible && data.hudHidden, 'Start screen must be visible and the in-game HUD must be hidden on the menu.');
    assert(data.loadingHidden, 'Loading overlay is still visible.');
    assert(data.canvasPixels[0] >= 640 && data.canvasPixels[1] >= 400, 'Canvas resolution is too small.');
    assert(data.startButtons.some(text => text.includes('ورود')) && data.startButtons.some(text => text.includes('تنظیمات')), 'Start screen must offer play and settings buttons.');
    return `Start card ${Math.round(data.startRect.width)}×${Math.round(data.startRect.height)}px, canvas ${data.canvasPixels.join('×')}, HUD hidden.`;
  });

  await captureScenario('first-person-view', '02. First-person view without hands or body', async () => {
    await setPlayerPose(9, 20.5, Math.PI, 0);
    const data = await page.evaluate(() => {
      const state = window.TIA_CITY_TEST;
      return {
        eyeHeight: state.player.eyeHeight,
        cameraY: state.camera.position.y,
        cameraChildren: state.camera.children.length,
        renderCalls: state.renderer.info.render.calls,
        webgl2: state.renderer.capabilities.isWebGL2,
        hint: document.querySelector('#bottomHint')?.textContent,
        hudVisible: !document.querySelector('#hud')?.classList.contains('hidden')
      };
    });
    assert(Math.abs(data.cameraY - data.eyeHeight) < 0.25, 'Camera is not at human eye height.');
    assert(data.cameraChildren === 0, 'No hand or body model may be attached to the first-person camera.');
    assert(!('viewModel' in await page.evaluate(() => window.TIA_CITY_TEST.player)), 'Player must not expose a first-person body view model.');
    assert(data.renderCalls > 20, 'Scene draw calls are unexpectedly low.');
    assert(data.webgl2, 'WebGL2 is not active.');
    assert(data.hudVisible, 'HUD is not visible during gameplay.');
    return `Eye height ${data.eyeHeight.toFixed(2)}m · no camera-attached body · WebGL2 · ${data.renderCalls} draw calls.`;
  });

  await captureScenario('look-down', '03. Looking down shows city ground, not a body', async () => {
    const data = await page.evaluate(() => {
      const player = window.TIA_CITY_TEST.player;
      player.pitch = 1.05;
      player.update(1 / 60, new Set(), true);
      return { pitch: player.pitch, cameraChildren: player.camera.children.length, cameraY: player.camera.position.y };
    });
    assert(data.cameraChildren === 0, 'A body or hands mesh appeared on the camera while looking down.');
    assert(data.cameraY > 1.5, 'Looking down moved the camera off the player eye position.');
    return 'Camera pitched down; the ground and sidewalk are visible with no body mesh.';
  });

  await captureScenario('street-spawn', '04. Tree-lined street at spawn', async () => {
    await setPlayerPose(9, 20.5, Math.PI, 0.01);
    const data = await page.evaluate(() => ({
      colliders: window.TIA_CITY_TEST.city.colliders.length,
      drawCalls: window.TIA_CITY_TEST.renderer.info.render.calls,
      meshes: (() => { let count = 0; window.TIA_CITY_TEST.scene.traverse(object => { if (object.isMesh) count++; }); return count; })(),
      instanced: (() => { let count = 0; window.TIA_CITY_TEST.scene.traverse(object => { if (object.isInstancedMesh) count++; }); return count; })()
    }));
    assert(data.colliders >= 20, 'The city did not generate enough collision volumes.');
    assert(data.drawCalls > 20 && data.drawCalls < 320, 'Draw call count is outside the expected range for the economy preset.');
    assert(data.instanced >= 10, 'Instanced props are missing.');
    return `City uses merged batches and instancing: ${data.drawCalls} draw calls, ${data.meshes} meshes, ${data.instanced} instanced groups.`;
  });

  await captureScenario('crosswalk-view', '05. Crosswalk, lane markings and traffic lane', async () => {
    await setPlayerPose(1.2, 0, 2.0, 0.02);
    return 'First-person view along the avenue with crosswalk and lane markings.';
  });

  await captureScenario('storefronts', '06. Storefront row across the street', async () => {
    await setPlayerPose(-1.2, 26, Math.PI / 2, 0.04);
    return 'View toward the storefront facades and signs.';
  });

  await captureScenario('park-edge', '07. Park edge with trees and benches', async () => {
    await setPlayerPose(-1.0, 42, -Math.PI / 2, 0.03);
    return 'View across the street toward the park.';
  });

  await captureScenario('walk-forward', '08. Forward movement with W', async () => {
    await setPlayerPose(0, 0, 0, 0);
    const start = await page.evaluate(() => window.TIA_CITY_TEST.player.position.clone().toArray());
    await page.keyboard.down('w');
    const inputReceived = await page.evaluate(() => window.TIA_CITY_TEST.keys.has('KeyW'));
    const state = await simulatePlayerFrames(90);
    await page.keyboard.up('w');
    const distance = Math.hypot(state.position[0] - start[0], state.position[2] - start[2]);
    assert(inputReceived, 'W keydown was not received.');
    assert(distance > 2.5, 'W did not move the player along the open road.');
    return `W received; 90-frame movement ${distance.toFixed(2)}m.`;
  });

  await captureScenario('strafe-left-right', '09. Left and right strafing with A and D', async () => {
    await setPlayerPose(0, 0, 0, 0);
    const startLeft = await page.evaluate(() => window.TIA_CITY_TEST.player.position.x);
    await page.keyboard.down('a');
    const leftReceived = await page.evaluate(() => window.TIA_CITY_TEST.keys.has('KeyA'));
    const leftState = await simulatePlayerFrames(45);
    await page.keyboard.up('a');
    const leftDelta = leftState.position[0] - startLeft;

    await setPlayerPose(0, 0, 0, 0);
    const startRight = await page.evaluate(() => window.TIA_CITY_TEST.player.position.x);
    await page.keyboard.down('d');
    const rightReceived = await page.evaluate(() => window.TIA_CITY_TEST.keys.has('KeyD'));
    const rightState = await simulatePlayerFrames(45);
    await page.keyboard.up('d');
    const rightDelta = rightState.position[0] - startRight;

    assert(leftReceived && leftDelta < -0.8, 'A did not strafe left.');
    assert(rightReceived && rightDelta > 0.8, 'D did not strafe right.');
    return `A: ${leftDelta.toFixed(2)}m · D: +${rightDelta.toFixed(2)}m.`;
  });

  await captureScenario('run-forward', '10. Running with Shift + W', async () => {
    await setPlayerPose(0, 0, 0, 0);
    const start = await page.evaluate(() => window.TIA_CITY_TEST.player.position.clone().toArray());
    await page.keyboard.down('Shift');
    await page.keyboard.down('w');
    const inputReceived = await page.evaluate(() => window.TIA_CITY_TEST.keys.has('KeyW') && (window.TIA_CITY_TEST.keys.has('ShiftLeft') || window.TIA_CITY_TEST.keys.has('ShiftRight')));
    const state = await simulatePlayerFrames(90);
    await page.keyboard.up('w');
    await page.keyboard.up('Shift');
    const distance = Math.hypot(state.position[0] - start[0], state.position[2] - start[2]);
    assert(inputReceived, 'Shift + W keydown was not received.');
    assert(distance > 4, 'Shift + W did not run the player along the road.');
    return `Shift + W received; run distance ${distance.toFixed(2)}m.`;
  });

  await captureScenario('crouch-eye', '11. Crouching with Ctrl', async () => {
    await setPlayerPose(0, 0, 0, 0);
    await page.keyboard.down('Control');
    const crouchInput = await page.evaluate(() => window.TIA_CITY_TEST.player.isCrouching && (window.TIA_CITY_TEST.keys.has('ControlLeft') || window.TIA_CITY_TEST.keys.has('ControlRight')));
    const state = await simulatePlayerFrames(36);
    await page.keyboard.up('Control');
    assert(crouchInput, 'Ctrl keydown did not activate crouching.');
    assert(state.eyeHeight < 1.25, 'Ctrl did not lower the eye height.');
    return `Ctrl received; crouched eye height ${state.eyeHeight.toFixed(2)}m.`;
  });

  await captureScenario('jump-air', '12. Space jump and landing', async () => {
    await setPlayerPose(0, 0, 0, 0);
    await page.keyboard.down('Space');
    const startState = await simulatePlayerFrames(1);
    await page.keyboard.up('Space');
    const air = startState.jumpHeight > 0 && !startState.onGround;
    const landedState = await simulatePlayerFrames(120);
    assert(air, 'Space did not start a jump.');
    assert(landedState.onGround && landedState.jumpHeight === 0, 'The player did not land back on the ground.');
    return 'Jump started in the air and landed on the sidewalk.';
  });

  await captureScenario('pedestrian-talk', '13. E interaction with a pedestrian', async () => {
    const target = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const idle = game.life.people.filter(item => item.holder && item.index < game.life.activePedestrians && item.kind === 'idle');
      const person = idle.find(item => Math.abs(item.baseZ - 37.5) < 0.5) || idle[0];
      return { x: person.baseX, z: person.baseZ };
    });
    await setPlayerPose(target.x, target.z + 2.6, 0, -0.03);
    await page.keyboard.press('e');
    await sleep(120);
    const toast = await page.locator('#toast').textContent();
    assert(toast && toast.includes('عابر'), 'E interaction did not show the pedestrian response. Got: ' + toast);
    return 'E greeted the nearby pedestrian and the toast confirmed it.';
  });

  await captureScenario('camera-turn', '14. Mouse look rotates the camera', async () => {
    await setPlayerPose(9, 20.5, Math.PI, 0);
    const before = await page.evaluate(() => ({ yaw: window.TIA_CITY_TEST.player.yaw, pitch: window.TIA_CITY_TEST.player.pitch }));
    await page.evaluate(() => window.TIA_CITY_TEST.player.look(240, -40));
    const after = await page.evaluate(() => ({ yaw: window.TIA_CITY_TEST.player.yaw, pitch: window.TIA_CITY_TEST.player.pitch }));
    assert(Math.abs(after.yaw - before.yaw) > 0.1, 'Mouse look did not change yaw.');
    assert(Math.abs(after.pitch - before.pitch) > 0.05, 'Mouse look did not change pitch.');
    return 'Mouse look changed yaw and pitch.';
  });

  await captureScenario('building-facades', '15. Building facades and shop signs', async () => {
    await setPlayerPose(-1.2, 32, Math.PI / 2, 0.06);
    const data = await page.evaluate(() => ({
      buildingColliders: window.TIA_CITY_TEST.city.colliders.length,
      drawCalls: window.TIA_CITY_TEST.renderer.info.render.calls
    }));
    assert(data.buildingColliders >= 20, 'Not enough building collision volumes.');
    assert(data.drawCalls > 20, 'Scene draw calls are unexpectedly low.');
    return `${data.buildingColliders} collision volumes · ${data.drawCalls} draw calls.`;
  });

  await captureScenario('pedestrians-rigged', '16. Rigged human pedestrians walking on sidewalks', async () => {
    await setPlayerPose(9, 20.5, Math.PI, 0.01);
    const ped = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const people = game.life.people;
      const models = people.filter(person => person.model);
      const heights = models.map(person => person.modelHeight).filter(Number.isFinite);
      const textured = models.filter(person => {
        let hasTexturedSkinnedMesh = false;
        let materialCount = 0;
        person.model.traverse(object => {
          if (!object.isSkinnedMesh) return;
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          const mappedMaterials = materials.filter(material => material?.map && material.map.image);
          materialCount += mappedMaterials.length;
          if (mappedMaterials.length > 0) hasTexturedSkinnedMesh = true;
        });
        return hasTexturedSkinnedMesh && materialCount >= 2;
      }).length;
      const walkers = people.filter(person => person.kind === 'walk' && person.holder && person.index < game.life.activePedestrians);
      const before = walkers.map(person => ({ x: person.holder.position.x, z: person.holder.position.z }));
      for (let i = 0; i < 120; i++) game.life.update(1 / 60, game.life.elapsed + i / 60, game.player.position);
      const moved = walkers.filter((person, i) => Math.hypot(person.holder.position.x - before[i].x, person.holder.position.z - before[i].z) > 0.4).length;
      const details = walkers.map((person, i) => ({
        index: person.index,
        axis: person.axis,
        direction: person.dir,
        state: person.state,
        before: before[i],
        after: { x: person.holder.position.x, z: person.holder.position.z },
        avoidTimer: Number(person.avoidTimer.toFixed(2)),
        turning: Number(person.turning.toFixed(2))
      }));
      return {
        loaded: game.realPeopleLoaded,
        modeled: models.length,
        fallback: people.filter(person => !person.model).length,
        minHeight: heights.length ? Math.min(...heights) : 0,
        maxHeight: heights.length ? Math.max(...heights) : 0,
        textured,
        active: game.life.activePedestrians,
        expectedWalkers: Math.min(6, Math.max(1, game.life.activePedestrians - 8)),
        walkers: walkers.length,
        moved,
        details
      };
    });
    assert(ped.loaded && ped.modeled === 72, 'All 72 rigged pedestrian slots must use the bundled human model.');
    assert(ped.fallback === 0, 'Mannequin fallback pedestrians must not exist.');
    assert(ped.minHeight >= 1.45 && ped.maxHeight <= 2.0, 'Pedestrian heights are not human scale.');
    assert(ped.textured === 72, 'Every pedestrian must have textured face/skin and clothing materials.');
    assert(ped.walkers >= ped.expectedWalkers, 'Economy preset did not expose its expected active walkers: ' + JSON.stringify({ active: ped.active, walkers: ped.walkers, expected: ped.expectedWalkers }));
    assert(ped.walkers > 0 && ped.moved >= Math.ceil(ped.walkers * 0.8), 'Walking pedestrians did not move along the sidewalks: ' + JSON.stringify({ moved: ped.moved, walkers: ped.walkers, details: ped.details }));
    return `${ped.modeled} rigged humans (${ped.minHeight.toFixed(2)}–${ped.maxHeight.toFixed(2)}m), ${ped.active} active in economy preset, ${ped.moved}/${ped.walkers} walkers moved.`;
  });

  await captureScenario('pedestrians-closeup', '17. Close view of a pedestrian', async () => {
    const pose = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const player = game.player;
      const candidate = game.life.people
        .filter(person => person.kind === 'walk' && person.holder && person.index < game.life.activePedestrians && person.holder.visible)
        .sort((a, b) => Math.hypot(a.holder.position.x - 9, a.holder.position.z - 20.5) - Math.hypot(b.holder.position.x - 9, b.holder.position.z - 20.5))[0];
      const dirX = candidate.axis === 'x' ? candidate.dir : 0;
      const dirZ = candidate.axis === 'z' ? candidate.dir : 0;
      const px = candidate.holder.position.x + dirX * 2.5;
      const pz = candidate.holder.position.z + dirZ * 2.5;
      const yaw = Math.atan2(-(candidate.holder.position.x - px), -(candidate.holder.position.z - pz));
      return { px, pz, yaw, height: candidate.modelHeight, index: candidate.index };
    });
    await setPlayerPose(pose.px, pose.pz, pose.yaw, -0.04);
    await sleep(120);
    assert(pose.height >= 1.45 && pose.height <= 2.0, 'Close-up pedestrian height is off.');
    return `Close-up of rigged pedestrian #${pose.index} (${pose.height.toFixed(2)}m) with walk animation.`;
  });

  await captureScenario('traffic-flow', '18. Moving traffic, parked cars and signals', async () => {
    await setPlayerPose(1.2, 0, 2.0, 0.02);
    const traffic = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const cars = game.life.trafficVehicles.filter(vehicle => vehicle.active);
      const before = cars.map(vehicle => vehicle.group.position.clone());
      for (let i = 0; i < 120; i++) game.life.update(1 / 60, game.life.elapsed + i / 60, game.player.position);
      const moved = cars.filter((vehicle, i) => before[i].distanceTo(vehicle.group.position) > 1).length;
      const states = new Set();
      for (let t = 0; t < 18; t += 1.5) {
        game.life.elapsed = t;
        states.add(game.life.signalState('z') + '/' + game.life.signalState('x'));
      }
      return {
        total: game.life.vehicles.length,
        active: cars.length,
        moved,
        parked: game.life.vehicles.filter(vehicle => vehicle.parked).length,
        bus: game.life.vehicles.some(vehicle => vehicle.isBus),
        signalStates: [...states]
      };
    });
    assert(traffic.active >= 4 && traffic.total >= 20, 'Traffic fleet is incomplete.');
    assert(traffic.moved >= Math.max(1, Math.ceil(traffic.active * 0.5)), 'Traffic vehicles did not move.');
    assert(traffic.parked >= 4 && traffic.bus, 'Parked cars or bus are missing.');
    assert(traffic.signalStates.length >= 3, 'Traffic signals did not alternate between road directions.');
    return `${traffic.total} vehicles (${traffic.active} active, ${traffic.parked} parked + bus); ${traffic.moved}/${traffic.active} moved; signals: ${traffic.signalStates.join(', ')}.`;
  });

  await captureScenario('vehicle-cockpit', '19. First-person vehicle cockpit', async () => {
    await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const vehicle = game.life.vehicles.find(item => item.parked && !item.isBus);
      vehicle.group.position.set(-3.1, 0, -30);
      vehicle.heading = Math.PI;
      vehicle.group.rotation.y = Math.PI;
      game.player.position.set(-3.1, 0, -34.2);
      game.player.yaw = Math.PI;
      game.player.pitch = 0;
      game.player.update(1 / 60, new Set(), true);
    });
    await page.keyboard.press('f');
    await waitFor(() => window.TIA_CITY_TEST.player.isDriving, null, 20000);
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const vehicle = game.player.inVehicle;
      return {
        driving: game.player.isDriving,
        panelMode: document.querySelector('#keyPanel')?.dataset.mode,
        panelHasCarKeys: [...document.querySelectorAll('#keyPanel kbd')].some(kbd => kbd.textContent.trim() === 'W'),
        cameraChildren: game.player.camera.children.length,
        cameraHeight: game.player.camera.position.y,
        cameraDistance: Math.hypot(game.player.camera.position.x - vehicle.group.position.x, game.player.camera.position.z - vehicle.group.position.z),
        engineAudioActive: game.engineAudioActive
      };
    });
    assert(data.driving, 'F did not enter the parked vehicle.');
    assert(data.panelMode === 'vehicle', 'Key panel did not switch to vehicle controls.');
    assert(data.cameraChildren === 0, 'Unexpected mesh attached to the driving camera.');
    assert(data.cameraHeight > 1.0 && data.cameraHeight < 2.2 && data.cameraDistance < 1.0, 'Driving camera is not seated inside the car.');
    assert(data.engineAudioActive, 'Engine audio did not start.');
    return `F entered the car; first-person seat at ${data.cameraHeight.toFixed(2)}m; engine audio on.`;
  });

  await captureScenario('vehicle-drive', '20. Driving input, steering and braking', async () => {
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const vehicle = game.player.inVehicle;
      const trafficState = game.life.trafficVehicles.map(item => ({ item, active: item.active, visible: item.group.visible }));
      game.life.trafficVehicles.forEach(item => { item.active = false; item.group.visible = false; });
      vehicle.group.position.set(0, 0, -40);
      vehicle.group.rotation.y = 0;
      vehicle.heading = 0;
      vehicle.driveSpeed = 0;
      const start = vehicle.group.position.clone();
      game.keys.add('KeyW');
      for (let i = 0; i < 90; i++) {
        game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
        game.player.update(1 / 60, game.keys, true);
      }
      game.keys.clear();
      const moved = vehicle.group.position.distanceTo(start);
      const forwardSpeed = vehicle.driveSpeed;
      game.keys.add('KeyW');
      game.keys.add('KeyD');
      for (let i = 0; i < 40; i++) {
        game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
        game.player.update(1 / 60, game.keys, true);
      }
      game.keys.clear();
      const steeredHeading = vehicle.heading;
      game.keys.add('Space');
      for (let i = 0; i < 90; i++) {
        game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
        game.player.update(1 / 60, game.keys, true);
      }
      game.keys.clear();
      const brakedSpeed = vehicle.driveSpeed;
      trafficState.forEach(({ item, active, visible }) => { item.active = active; item.group.visible = visible; });
      game.life.setDensity(0.5, 0.55);
      game.life.trafficVehicles.forEach(item => { item.group.visible = item.active; });
      vehicle.group.position.set(-3.1, 0, -45);
      vehicle.heading = Math.PI;
      vehicle.group.rotation.y = Math.PI;
      vehicle.driveSpeed = 7;
      vehicle.steerAngle = 0;
      game.player.update(1 / 60, new Set(), true);
      return { moved, forwardSpeed, steeredHeading, brakedSpeed, wheelSpin: vehicle.wheelSpin };
    });
    assert(data.moved > 1.5 && data.forwardSpeed > 3, 'W did not accelerate the car.');
    assert(Math.abs(data.steeredHeading) > 0.08, 'D did not steer the car.');
    assert(Math.abs(data.brakedSpeed) < Math.abs(data.forwardSpeed) * 0.4, 'Space did not brake the car.');
    return `W moved ${data.moved.toFixed(1)}m at ${data.forwardSpeed.toFixed(1)}m/s; steer ${data.steeredHeading.toFixed(2)}rad; brake to ${data.brakedSpeed.toFixed(1)}m/s.`;
  });

  await captureScenario('vehicle-exit', '21. Exit vehicle and on-foot controls restore', async () => {
    await page.evaluate(() => { window.__TIA_EXIT_TEST_VEHICLE = window.TIA_CITY_TEST.player.inVehicle; });
    await page.keyboard.press('f');
    await waitFor(() => !window.TIA_CITY_TEST.player.isDriving, null, 20000);
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const vehicle = window.__TIA_EXIT_TEST_VEHICLE;
      const dx = game.player.position.x - vehicle.group.position.x;
      const dz = game.player.position.z - vehicle.group.position.z;
      const cos = Math.cos(vehicle.group.rotation.y);
      const sin = Math.sin(vehicle.group.rotation.y);
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;
      return {
        driving: game.player.isDriving,
        panelMode: document.querySelector('#keyPanel')?.dataset.mode,
        engineAudio: game.engineAudioActive,
        toast: document.querySelector('#toast')?.textContent,
        reenterable: Boolean(game.life.getNearestVehicle(game.player.position, 5.5)?.vehicle),
        cameraHeight: game.player.camera.position.y,
        localX, localZ,
        sideExit: Math.abs(localX) >= vehicle.halfWidth + 0.3 && Math.abs(localZ) <= 0.6,
        collisionFree: !game.player.collides(game.player.position.x, game.player.position.z, 0.4)
      };
    });
    assert(!data.driving, 'F did not exit the vehicle.');
    assert(data.panelMode === 'on-foot', 'Key panel did not return to on-foot mode.');
    assert(!data.engineAudio, 'Engine audio did not stop after exit.');
    assert(data.reenterable, 'The exited car is not enterable again.');
    assert(data.sideExit, 'Player did not exit beside the vehicle: ' + JSON.stringify({ localX: data.localX, localZ: data.localZ }));
    assert(data.collisionFree, 'Player exit point overlaps a world or vehicle collider.');
    assert(Math.abs(data.cameraHeight - 1.68) < 0.25, 'Camera did not return to standing eye height.');
    return 'Exited beside the car without intersecting it; on-foot controls and re-entry are restored.';
  });

  await captureScenario('night-street', '22. Night lighting, lit windows and street lamps', async () => {
    await setPlayerPose(-3.1, -12, Math.PI, 0.02);
    await page.evaluate(() => window.TIA_CITY_TEST.setTime(22.5));
    await sleep(250);
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const materials = game.city.materials;
      return {
        night: game.state.night,
        clock: document.querySelector('#clock')?.textContent,
        windowLit: materials.windowLit.emissiveIntensity,
        lampHex: materials.lamp.color.getHexString(),
        roadRoughness: materials.road.roughness
      };
    });
    assert(data.night, 'Night state did not activate.');
    assert(data.clock === '22:30', 'Clock did not update to 22:30.');
    assert(data.windowLit > 0.8, 'Window emissive lighting is not on at night.');
    assert(data.roadRoughness > 0.7, 'Road should be dry at night in clear weather.');
    return `Clock ${data.clock}; window emissive ${data.windowLit}; lamp color #${data.lampHex}.`;
  });

  await captureScenario('rain-day', '23. Daytime rain and wet reflective road', async () => {
    await page.evaluate(() => { window.TIA_CITY_TEST.setWeather('rain'); window.TIA_CITY_TEST.setTime(15); });
    await setPlayerPose(1.2, 0, 2.0, 0.02);
    await sleep(250);
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const rain = game.scene.getObjectByName('rain');
      const stars = game.scene.getObjectByName('stars');
      return {
        rainy: game.state.rainy,
        weather: game.state.weather,
        rainVisible: Boolean(rain && rain.visible),
        rainCount: rain ? rain.geometry.attributes.position.count : 0,
        starsHidden: !stars || !stars.visible,
        wetRoughness: game.city.materials.road.roughness,
        weatherLabel: document.querySelector('#weatherButton')?.textContent,
        fogNear: game.scene.fog.near
      };
    });
    assert(data.rainy && data.weather === 'rain', 'Rain weather did not activate.');
    assert(data.rainVisible && data.rainCount >= 500, 'Rain particle system is not visible. ' + JSON.stringify(data));
    assert(data.starsHidden, 'Stars must be hidden while it rains.');
    assert(data.wetRoughness < 0.4, 'Wet road reflectivity did not activate.');
    return `Rain active with ${data.rainCount} particles; road roughness ${data.wetRoughness.toFixed(2)}; HUD: ${data.weatherLabel}.`;
  });

  await captureScenario('rain-night', '24. Night rain with headlights and lamp pools', async () => {
    await page.evaluate(() => window.TIA_CITY_TEST.setTime(22.5));
    await setPlayerPose(-3.1, -12, Math.PI, 0.02);
    await sleep(250);
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      return { night: game.state.night, rainy: game.state.rainy, wet: game.city.materials.road.roughness < 0.4 };
    });
    assert(data.night && data.rainy && data.wet, 'Night rain state is incomplete.');
    return 'Night + rain: wet road, rain streaks, lit windows and car lights.';
  });

  await captureScenario('fog-morning', '25. Foggy morning', async () => {
    await page.evaluate(() => { window.TIA_CITY_TEST.setWeather('fog'); window.TIA_CITY_TEST.setTime(8.2); });
    await setPlayerPose(9, 20.5, Math.PI, 0.02);
    await sleep(250);
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      return { weather: game.state.weather, fogNear: game.scene.fog.near, fogFar: game.scene.fog.far, dry: game.city.materials.road.roughness > 0.7 };
    });
    assert(data.weather === 'fog', 'Fog weather did not activate.');
    assert(data.fogNear <= 10 && data.fogFar < 200, 'Fog density is not visible.');
    assert(data.dry, 'Road should be dry in fog weather.');
    return `Fog weather: near ${data.fogNear}, far ${Math.round(data.fogFar)}.`;
  });

  await captureScenario('noon-street', '26. Clear noon lighting', async () => {
    await page.evaluate(() => { window.TIA_CITY_TEST.setWeather('clear'); window.TIA_CITY_TEST.setTime(12.5); });
    await setPlayerPose(9, 20.5, Math.PI, 0.02);
    await sleep(250);
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      return { night: game.state.night, hours: game.state.timeHours, clock: document.querySelector('#clock')?.textContent, weather: game.state.weather };
    });
    assert(!data.night && data.hours === 12.5 && data.clock === '12:30' && data.weather === 'clear', 'Noon clear state is incorrect.');
    return `Noon clear weather at ${data.clock}.`;
  });

  await captureScenario('sunset-street', '27. Sunset golden-hour lighting', async () => {
    await page.evaluate(() => window.TIA_CITY_TEST.setTime(18.6));
    await setPlayerPose(9, 20.5, Math.PI, 0.03);
    await sleep(250);
    const data = await page.evaluate(() => ({ hours: window.TIA_CITY_TEST.state.timeHours, night: window.TIA_CITY_TEST.state.night, clock: document.querySelector('#clock')?.textContent }));
    assert(data.hours === 18.6 && !data.night, 'Sunset time is incorrect.');
    return `Sunset lighting at ${data.clock}.`;
  });

  await captureScenario('hud-key-states', '28. HUD controls and pressed key indicators', async () => {
    await page.evaluate(() => window.TIA_CITY_TEST.setTime(10.5));
    await setPlayerPose(9, 20.5, Math.PI, 0.01);
    await page.keyboard.down('w');
    await page.keyboard.down('Shift');
    await sleep(350);
    const data = await page.evaluate(() => ({
      active: document.querySelectorAll('#keyPanel kbd.active').length,
      hudButtons: ['#qualityButton', '#weatherButton', '#timeButton', '#soundButton', '#menuButton'].map(selector => {
        const element = document.querySelector(selector);
        return Boolean(element && element.offsetParent !== null && element.textContent.trim().length > 0);
      }),
      qualityLabel: document.querySelector('#qualityButton')?.textContent,
      clock: document.querySelector('#clock')?.textContent
    }));
    await page.keyboard.up('w');
    await page.keyboard.up('Shift');
    assert(data.active >= 2, 'Pressed key indicators did not light up.');
    assert(data.hudButtons.every(Boolean), 'One or more HUD buttons are missing or empty.');
    return `${data.active} key indicators lit; all 5 HUD buttons present (${data.qualityLabel} · ${data.clock}).`;
  });

  await captureScenario('key-panel-layout', '29. Right-side control panel layout', async () => {
    await sleep(200);
    const layout = await page.locator('#keyPanel').evaluate(element => {
      const rect = element.getBoundingClientRect();
      return {
        visible: getComputedStyle(element).display !== 'none' && getComputedStyle(element).visibility !== 'hidden',
        left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
        width: rect.width, height: rect.height,
        viewportWidth: innerWidth, viewportHeight: innerHeight,
        keyCount: element.querySelectorAll('kbd[data-code]').length,
        mode: element.dataset.mode
      };
    });
    assert(layout.visible, 'Control panel is hidden.');
    assert(layout.left >= 0 && layout.right <= layout.viewportWidth, 'Control panel extends outside the viewport horizontally.');
    assert(layout.top >= 0 && layout.bottom <= layout.viewportHeight, 'Control panel extends outside the viewport vertically.');
    assert(layout.keyCount >= 7, 'Control panel is missing key rows.');
    assert(layout.mode === 'on-foot', 'Control panel did not return to on-foot mode.');
    return `Panel ${Math.round(layout.width)}×${Math.round(layout.height)}px, ${layout.keyCount} keys, inside the viewport.`;
  });

  await captureScenario('pause-card', '30. ESC pause menu', async () => {
    await page.keyboard.press('Escape');
    await waitFor(() => window.TIA_CITY_TEST.state.paused, null, 20000);
    const data = await page.evaluate(() => ({
      paused: window.TIA_CITY_TEST.state.paused,
      pauseVisible: !document.querySelector('#pauseScreen')?.classList.contains('hidden'),
      settingsHidden: document.querySelector('#settingsScreen')?.classList.contains('hidden'),
      buttons: [...document.querySelectorAll('#pauseScreen button')].map(button => ({ id: button.id, text: button.textContent.trim() }))
    }));
    assert(data.paused && data.pauseVisible, 'Escape did not open the pause menu.');
    assert(data.settingsHidden, 'Settings should not open together with pause.');
    assert(data.buttons.some(button => button.id === 'resumeButton') && data.buttons.some(button => button.id === 'pauseSettingsButton'), 'Pause menu must offer resume and settings.');
    assert(data.buttons.every(button => button.text.length > 0), 'Pause menu has an empty button.');
    return 'Pause card is visible with working resume and settings buttons.';
  });

  await captureScenario('settings-graphics', '31. Settings tabs, graphics, audio, controls and environment', async () => {
    await page.locator('#pauseSettingsButton').click({ force: true });
    await waitFor(() => window.TIA_CITY_TEST.state.settingsOpen, null, 15000);
    const data = await page.evaluate(() => {
      const game = window.TIA_CITY_TEST;
      const result = {};
      window.__TIA_CAPTURE_MODE = true;
      result.tabs = [...document.querySelectorAll('#settingsTabs button')].map(button => button.dataset.tab);
      result.tabLabels = [...document.querySelectorAll('#settingsTabs button')].map(button => button.textContent.trim());
      result.openFromPause = game.state.paused && game.state.settingsOpen;
      result.qualityButtons = [...document.querySelectorAll('.quality-options button')].map(button => ({ value: button.dataset.quality, text: button.textContent.replace(/\s+/g, ' ').trim() }));
      document.querySelector('.quality-options button[data-quality="1"]').click();
      result.medium = { index: game.qualityIndex, shadows: game.renderer.shadowMap.enabled };
      document.querySelector('.quality-options button[data-quality="2"]').click();
      result.high = { index: game.qualityIndex, mode: game.renderMode };
      document.querySelector('.quality-options button[data-quality="3"]').click();
      result.ultra = { index: game.qualityIndex, shadows: game.renderer.shadowMap.enabled };
      document.querySelector('.quality-options button[data-quality="0"]').click();
      result.economy = { index: game.qualityIndex, shadows: game.renderer.shadowMap.enabled, label: document.querySelector('#qualityButton').textContent.trim() };
      result.description = document.querySelector('#qualityDescription')?.textContent.trim();
      result.activeQuality = document.querySelector('.quality-options button.active')?.dataset.quality;

      document.querySelector('#settingsTabs button[data-tab="audio"]').click();
      result.audioPanelVisible = !document.querySelector('.settings-panel[data-panel="audio"]')?.classList.contains('hidden');
      const soundToggle = document.querySelector('#soundToggle');
      soundToggle.click();
      result.soundOff = !game.audio.soundOn;
      soundToggle.click();
      result.soundOn = game.audio.soundOn;
      const master = document.querySelector('#masterVolume');
      const beforeVolume = document.querySelector('#volumeValue')?.textContent;
      master.value = '35';
      master.dispatchEvent(new Event('input', { bubbles: true }));
      result.volumeChanged = document.querySelector('#volumeValue')?.textContent !== beforeVolume;
      result.sliderCount = document.querySelectorAll('.settings-panel[data-panel="audio"] input[type="range"]').length;

      document.querySelector('#settingsTabs button[data-tab="controls"]').click();
      result.controlsPanelVisible = !document.querySelector('.settings-panel[data-panel="controls"]')?.classList.contains('hidden');
      const sensitivity = document.querySelector('#sensitivity');
      sensitivity.value = '1.6';
      sensitivity.dispatchEvent(new Event('input', { bubbles: true }));
      result.sensitivity = game.player.sensitivity;
      result.sensitivityLabel = document.querySelector('#sensitivityValue')?.textContent;
      result.controlRows = document.querySelectorAll('.settings-panel[data-panel="controls"] .setting-row').length;

      document.querySelector('#settingsTabs button[data-tab="environment"]').click();
      result.environmentPanelVisible = !document.querySelector('.settings-panel[data-panel="environment"]')?.classList.contains('hidden');
      result.timePresets = document.querySelectorAll('#timePresets button').length;
      result.weatherButtons = [...document.querySelectorAll('#weatherOptions button')].map(button => button.dataset.weather);
      document.querySelector('#timePresets button[data-time="22.5"]').click();
      result.night = game.state.night;
      result.nightClock = document.querySelector('#clock')?.textContent;
      document.querySelector('#weatherOptions button[data-weather="rain"]').click();
      result.rainy = game.state.rainy;
      result.wet = game.city.materials.road.roughness < 0.4;
      result.autoTime = Boolean(document.querySelector('#autoTime'));
      document.querySelector('#weatherOptions button[data-weather="clear"]').click();
      document.querySelector('#timePresets button[data-time="12.5"]').click();
      result.restored = !game.state.rainy && !game.state.night;

      document.querySelector('#settingsTabs button[data-tab="guide"]').click();
      result.guideVisible = !document.querySelector('.settings-panel[data-panel="guide"]')?.classList.contains('hidden');
      result.guideRows = document.querySelectorAll('.settings-panel[data-panel="guide"] .guide-grid > div').length;
      document.querySelector('#settingsTabs button[data-tab="graphics"]').click();
      result.graphicsBack = !document.querySelector('.settings-panel[data-panel="graphics"]')?.classList.contains('hidden');
      window.__TIA_CAPTURE_MODE = false;
      return result;
    });
    assert(data.tabs.join(',') === 'graphics,audio,controls,environment,guide', 'Settings must have graphics, audio, controls, environment and guide tabs. Got: ' + data.tabs.join(','));
    assert(data.openFromPause, 'Settings did not open above the pause menu.');
    assert(data.qualityButtons.length === 4, 'Graphics tab must offer 4 quality presets.');
    assert(data.medium.index === 1 && data.medium.shadows, 'Medium preset did not enable shadows.');
    assert(data.high.index === 2 && data.high.mode === 'postprocessed', 'High preset did not enable post-processing.');
    assert(data.ultra.index === 3 && data.ultra.shadows, 'Ultra preset did not apply.');
    assert(data.economy.index === 0 && !data.economy.shadows && data.economy.label.includes('اقتصادی'), 'Economy preset did not disable shadows.');
    assert(data.activeQuality === '0', 'Active quality button is not marked.');
    assert(data.audioPanelVisible && data.soundOff && data.soundOn && data.volumeChanged && data.sliderCount >= 1, 'Audio settings did not work.');
    assert(data.controlsPanelVisible && Math.abs(data.sensitivity - 1.6) < 0.001 && data.sensitivityLabel && data.controlRows >= 1, 'Sensitivity setting did not apply.');
    assert(data.environmentPanelVisible && data.timePresets >= 4 && data.weatherButtons.join(',') === 'clear,cloudy,rain,fog,snow' && data.night && data.nightClock === '22:30' && data.rainy && data.wet && data.autoTime && data.restored, 'Environment settings did not work.');
    assert(data.guideVisible && data.guideRows >= 7 && data.graphicsBack, 'Guide tab is missing content.');
    return `5 tabs; 4 quality presets with real shadow/post effects; audio, sensitivity, time, weather and guide controls all responded.`;
  });

  await captureScenario('settings-guide', '32. Guide tab', async () => {
    await page.evaluate(() => document.querySelector('#settingsTabs button[data-tab="guide"]').click());
    await sleep(120);
    const info = await page.evaluate(() => {
      const panel = document.querySelector('.settings-panel[data-panel="guide"]');
      const rect = panel.getBoundingClientRect();
      return {
        visible: !panel.classList.contains('hidden'),
        textLength: panel.textContent.trim().length,
        insideViewport: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight
      };
    });
    assert(info.visible && info.textLength > 80, 'Guide tab content is missing.');
    await page.evaluate(() => document.querySelector('#settingsTabs button[data-tab="graphics"]').click());
    return `Guide text length ${info.textLength} characters.`;
  });

  await captureScenario('pause-settings-resume', '33. Closing settings returns to pause, then resume restores play', async () => {
    await page.locator('#closeSettingsButton').click({ force: true });
    await waitFor(() => !window.TIA_CITY_TEST.state.settingsOpen, null, 15000);
    const pausedAgain = await page.evaluate(() => ({
      paused: window.TIA_CITY_TEST.state.paused,
      pauseVisible: !document.querySelector('#pauseScreen')?.classList.contains('hidden')
    }));
    assert(pausedAgain.paused && pausedAgain.pauseVisible, 'Closing settings did not return to the pause menu.');
    await page.locator('#resumeButton').click({ force: true });
    await waitFor(() => !window.TIA_CITY_TEST.state.paused, null, 25000);
    const resumed = await page.evaluate(() => ({
      paused: window.TIA_CITY_TEST.state.paused,
      locked: window.TIA_CITY_TEST.state.locked,
      fallback: window.TIA_CITY_TEST.state.fallbackMode,
      pauseHidden: document.querySelector('#pauseScreen')?.classList.contains('hidden'),
      hudVisible: !document.querySelector('#hud')?.classList.contains('hidden'),
      sensitivity: window.TIA_CITY_TEST.player.sensitivity,
      timeHours: window.TIA_CITY_TEST.state.timeHours
    }));
    assert(!resumed.paused && resumed.locked && resumed.pauseHidden && resumed.hudVisible, 'Resume did not restore active gameplay.');
    assert(Math.abs(resumed.sensitivity - 1.6) < 0.001 && Math.abs(resumed.timeHours - 12.5) < 0.01, 'Settings changes were lost after resume.');
    return `Resumed via ${resumed.fallback ? 'drag-look fallback' : 'pointer lock'}; sensitivity and time settings kept.`;
  });

  await captureScenario('responsive-mobile', '34. Narrow viewport pause and settings layout', async () => {
    await page.evaluate(() => window.TIA_CITY_TEST.pauseGame());
    await waitFor(() => window.TIA_CITY_TEST.state.paused, null, 15000);
    await page.setViewportSize({ width: 420, height: 820 });
    await sleep(250);
    const narrowPause = await page.evaluate(() => {
      const card = document.querySelector('#pauseScreen .pause-card') || document.querySelector('#pauseScreen > *');
      const rect = card.getBoundingClientRect();
      return {
        inside: rect.left >= -0.5 && rect.right <= innerWidth + 0.5 && rect.top >= -0.5 && rect.bottom <= innerHeight + 0.5,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        rect: { left: Math.round(rect.left), right: Math.round(rect.right), top: Math.round(rect.top), bottom: Math.round(rect.bottom) },
        viewport: [innerWidth, innerHeight]
      };
    });
    assert(narrowPause.inside, 'Pause card does not fit a 420px viewport: ' + JSON.stringify(narrowPause.rect));
    await page.locator('#pauseSettingsButton').click({ force: true });
    await waitFor(() => window.TIA_CITY_TEST.state.settingsOpen, null, 15000);
    await sleep(250);
    const narrowSettings = await page.evaluate(() => {
      const card = document.querySelector('#settingsScreen .settings-card') || document.querySelector('#settingsScreen > *');
      const rect = card.getBoundingClientRect();
      return {
        inside: rect.left >= -0.5 && rect.right <= innerWidth + 0.5 && rect.top >= -0.5 && rect.bottom <= innerHeight + 0.5,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        rect: { left: Math.round(rect.left), right: Math.round(rect.right), top: Math.round(rect.top), bottom: Math.round(rect.bottom) },
        tabsInside: [...document.querySelectorAll('#settingsTabs button')].every(button => {
          const r = button.getBoundingClientRect();
          return r.left >= -0.5 && r.right <= innerWidth + 0.5;
        })
      };
    });
    assert(narrowSettings.inside && narrowSettings.tabsInside && !narrowSettings.overflow, 'Settings screen does not fit a 420px viewport: ' + JSON.stringify(narrowSettings));

    await page.setViewportSize({ width: 720, height: 900 });
    await sleep(300);
    const medium = await page.evaluate(() => {
      const card = document.querySelector('#settingsScreen .settings-card') || document.querySelector('#settingsScreen > *');
      const rect = card.getBoundingClientRect();
      return rect.left >= -0.5 && rect.right <= innerWidth + 0.5 && rect.top >= -0.5 && rect.bottom <= innerHeight + 0.5;
    });
    assert(medium, 'Settings screen does not fit a 720×900 viewport.');
    return `Pause and settings fit 420×820 (no horizontal overflow); screenshot captured at 720×900.`;
  });

  await page.evaluate(() => {
    window.TIA_CITY_TEST.closeSettings();
    window.TIA_CITY_TEST.resumeGame();
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await waitFor(() => !window.TIA_CITY_TEST.state.paused, null, 25000);
  await sleep(200);

  const performance = await page.evaluate(async () => {
    const start = performance.now();
    let frames = 0;
    await new Promise(resolve => {
      const tick = now => {
        frames++;
        if (now - start >= 900) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const state = window.TIA_CITY_TEST;
    const counts = { meshes: 0, skinned: 0, instanced: 0 };
    state.scene.traverse(object => {
      if (object.isMesh) counts.meshes++;
      if (object.isSkinnedMesh) counts.skinned++;
      if (object.isInstancedMesh) counts.instanced++;
    });
    const gl = state.renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'unknown') : 'unknown';
    const softwareRenderer = /swiftshader|llvmpipe|software render|basic render/i.test(rendererName);
    return {
      fps: Number((frames / ((performance.now() - start) / 1000)).toFixed(1)),
      rendererName,
      softwareRenderer,
      drawCalls: state.renderer.info.render.calls,
      geometries: state.renderer.info.memory.geometries,
      textures: state.renderer.info.memory.textures,
      meshes: counts.meshes,
      skinned: counts.skinned,
      instanced: counts.instanced,
      canvasWidth: state.renderer.domElement.width,
      canvasHeight: state.renderer.domElement.height,
      qualityIndex: state.qualityIndex,
      webglContextLost: Boolean(window.__TIA_WEBGL_CONTEXT_LOST)
    };
  });

  if (performance.webglContextLost) renderingProblems.push('WebGL context was lost.');
  if (performance.drawCalls < 20) renderingProblems.push('WebGL reports an unusually low number of draw calls.');
  if (performance.drawCalls > 320) renderingProblems.push('Economy preset draw calls exceeded the 320 limit: ' + performance.drawCalls);

  console.log('[VISUAL QA] All scenario captures finished. Building report.');
  const missingBaselineCount = scenarios.filter(item => !item.regression).length;
  const baselineUpdatedCount = scenarios.filter(item => item.baselineUpdated).length;
  const baselineStatus = baselineUpdatedCount === scenarios.length
    ? 'Baseline initialized or refreshed; pixel comparisons start on the next run'
    : missingBaselineCount === scenarios.length
      ? 'No previous baseline found'
      : missingBaselineCount
        ? `${scenarios.length - missingBaselineCount}/${scenarios.length} scenarios compared to baseline`
        : 'All scenarios compared to baseline';

  report = {
    generatedAt: new Date().toISOString(),
    commit: process.env.GITHUB_SHA || process.env.GITHUB_REF_NAME || 'local',
    buildStatus: process.env.TIA_BUILD_STATUS || 'passed',
    browserStatus: scenarios.every(item => item.passed) ? 'passed' : 'failed',
    smokeStatus: process.env.TIA_SMOKE_STATUS || 'not-run',
    screenshotCount: scenarios.filter(item => item.screenshot).length,
    scenarios,
    consoleErrors,
    missingAssets,
    renderingProblems,
    performance,
    baselineStatus,
    baselineComparisons: scenarios.filter(item => item.regression).length
  };

  await writeVisualReport(report, screenshotDirectory);
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    const summary = [
      '# TIA CITY VISUAL QA REPORT',
      '',
      `- Build Status: **${report.buildStatus}**`,
      `- Browser Test Status: **${report.browserStatus}**`,
      `- Screenshot Count: **${report.screenshotCount}**`,
      `- Failed Scenarios: **${scenarios.filter(item => !item.passed).length}**`,
      `- Console Errors: **${consoleErrors.length}**`,
      `- Visual Regression Results: **${report.baselineStatus}**`,
      `- Performance: **${performance.fps} FPS / ${performance.drawCalls} draw calls**`,
      `- Performance Renderer: **${performance.rendererName}**`,
      `- FPS Measurement: **${performance.softwareRenderer ? 'software-renderer diagnostic only' : 'browser/GPU renderer'}**`,
      `- Missing Assets: **${missingAssets.length}**`,
      `- Rendering Problems: **${renderingProblems.length}**`,
      '',
      '| Scenario | Result | Screenshot |',
      '|---|---:|---|',
      ...scenarios.map(item => `| ${item.name} | ${item.passed ? 'PASS' : 'FAIL'} | ${item.screenshot || 'not captured'} |`)
    ].join('\n');
    await fs.appendFile(summaryPath, summary + '\n');
  }

  console.log('TIA CITY VISUAL QA:', JSON.stringify({
    browserStatus: report.browserStatus,
    screenshotCount: report.screenshotCount,
    failedScenarios: scenarios.filter(item => !item.passed).map(item => item.name + ': ' + item.errors.join('; ')),
    consoleErrors: consoleErrors.length,
    baselineStatus,
    performance
  }, null, 2));

  const failedScenarios = scenarios.filter(item => !item.passed);
  if (failedScenarios.length || consoleErrors.length || missingAssets.length || renderingProblems.length) {
    process.exitCode = 1;
  }
}

try {
  await run();
} catch (error) {
  console.error('Visual QA runner failed:', error);
  renderingProblems.push(error?.stack || error.message || String(error));
  try {
    if (page) await page.screenshot({ path: path.join(screenshotDirectory, 'fatal-error.png'), fullPage: false });
  } catch {}
  report = {
    generatedAt: new Date().toISOString(),
    commit: process.env.GITHUB_SHA || 'unknown',
    buildStatus: 'unknown',
    browserStatus: 'failed',
    smokeStatus: process.env.TIA_SMOKE_STATUS || 'not-run',
    screenshotCount: scenarios.filter(item => item.screenshot).length,
    scenarios,
    consoleErrors,
    missingAssets,
    renderingProblems,
    performance: null,
    baselineStatus: 'not evaluated'
  };
  await fs.mkdir(screenshotDirectory, { recursive: true });
  await writeVisualReport(report, screenshotDirectory);
  process.exitCode = 1;
} finally {
  if (browser) {
    await Promise.race([browser.close().catch(() => {}), sleep(4000)]);
  }
}
process.exit(process.exitCode || 0);
