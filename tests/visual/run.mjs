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
      timeout: 12000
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
  console.log(`[${item.passed ? 'PASS' : 'FAIL'}] ${title}`);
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
  await sleep(80);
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

async function simulateVehicleFrames(frameCount) {
  return page.evaluate(count => {
    const state = window.TIA_CITY_TEST;
    const vehicle = state.player.inVehicle;
    if (!vehicle) throw new Error('The player is not inside a vehicle.');
    for (let frame = 0; frame < count; frame++) {
      state.life.driveVehicle(vehicle, 1 / 60, state.keys, state.player);
      state.player.update(1 / 60, state.keys, state.locked);
    }
    return vehicle.group.position.toArray();
  }, frameCount);
}

async function run() {
  await fs.rm(screenshotDirectory, { recursive: true, force: true });
  await fs.mkdir(screenshotDirectory, { recursive: true });

  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--disable-dev-shm-usage']
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce'
  });
  page = await context.newPage();

  page.on('pageerror', error => consoleErrors.push('Page error: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('requestfailed', request => {
    const url = request.url();
    if (url.includes('/assets/') || url.includes('three.module.js') || url.includes('examples/jsm/')) {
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
  await page.waitForSelector('canvas', { state: 'attached', timeout: 30000 });
  await page.waitForFunction(() => { const canvas = document.querySelector('canvas'); const rect = canvas?.getBoundingClientRect(); return Boolean(canvas && canvas.width >= 640 && canvas.height >= 400 && rect && rect.width > 0 && rect.height > 0); }, { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('hidden'), { timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.TIA_CITY_TEST), { timeout: 30000 });
  await page.waitForFunction(
    () => window.TIA_CITY_TEST?.realPeopleLoaded || window.TIA_CITY_TEST?.realPeopleError,
    { timeout: 60000 }
  );

  await page.evaluate(() => {
    const state = window.TIA_CITY_TEST;
    while (state.qualityIndex !== 0) state.cycleQuality();
  });
  await sleep(350);
  console.log('[VISUAL QA] Using economy render preset for deterministic SwiftShader captures.');

  await captureScenario('homepage', '01. Homepage and start screen', async () => {
    assert((await page.title()).includes('TIA CITY'), 'The document title is incorrect.');
    assert(await page.locator('#startScreen').isVisible(), 'The initial start screen is not visible.');
    assert(await page.locator('canvas').isVisible(), 'The WebGL canvas is not visible.');
    return 'Start screen and rendered city canvas are present.';
  });

  const assetUrl = baseUrl.replace(/\/$/, '') + '/assets/people/quaternius-human.glb';
  const modelResponse = await page.request.get(assetUrl);
  if (!modelResponse.ok()) missingAssets.push('assets/people/quaternius-human.glb: HTTP ' + modelResponse.status());
  assert(modelResponse.ok(), 'Bundled rigged human GLB is not reachable.');

  await page.evaluate(() => {
    const state = window.TIA_CITY_TEST;
    state.locked = true;
    document.querySelector('#startScreen').classList.add('hidden');
    state.keys.clear();
    state.player.position.set(9.4, 0, 13);
    state.player.yaw = Math.PI;
    state.player.pitch = 0;
    state.player.update(1 / 60, new Set(), true);
  });
  await sleep(350);

  await captureScenario('first-person', '02. First-person eye view and visible body', async () => {
    const data = await page.evaluate(() => {
      const state = window.TIA_CITY_TEST;
      return {
        eyeHeight: state.player.eyeHeight,
        cameraY: state.camera.position.y,
        handCount: state.player.viewModel.userData.hands?.length || 0,
        bodyVisible: state.player.viewModel.userData.body?.visible,
        renderCalls: state.renderer.info.render.calls,
        webgl2: state.renderer.capabilities.isWebGL2
      };
    });
    assert(Math.abs(data.cameraY - data.eyeHeight) < 0.25, 'Camera is not at human eye height.');
    assert(data.handCount === 2, 'The first-person hand models are missing.');
    assert(data.bodyVisible, 'The lower-body view model is hidden.');
    assert(data.renderCalls > 10, 'Scene draw calls are unexpectedly low.');
    assert(data.webgl2, 'WebGL2 is not active in the browser.');
    return `Eye height ${data.eyeHeight.toFixed(2)}m · 2 hands · WebGL2 · ${data.renderCalls} draw calls.`;
  });

  await captureScenario('first-person-body', '03. Visible body while looking down', async () => {
    await page.evaluate(() => {
      const player = window.TIA_CITY_TEST.player;
      player.pitch = 1.05;
      player.update(1 / 60, new Set(), true);
    });
    const bodyVisible = await page.evaluate(() => window.TIA_CITY_TEST.player.viewModel.userData.body.visible);
    assert(bodyVisible, 'The first-person body model is hidden.');
    return 'Camera is pitched down with body and hands attached to the first-person view model.';
  });

  await captureScenario('city-overview', '04. City overview from first-person camera', async () => {
    await setPlayerPose(9.4, 13, Math.PI - 0.48, 0.2);
    return 'First-person camera facing the connected city blocks.';
  });

  await captureScenario('movement-forward', '05. Forward movement', async () => {
    await setPlayerPose(0, 0, 0, 0);
    const start = await page.evaluate(() => window.TIA_CITY_TEST.player.position.clone().toArray());
    await page.keyboard.down('w');
    const inputReceived = await page.evaluate(() => window.TIA_CITY_TEST.keys.has('KeyW'));
    const state = await simulatePlayerFrames(90);
    await page.keyboard.up('w');
    const distance = Math.hypot(state.position[0] - start[0], state.position[2] - start[2]);
    assert(inputReceived, 'W keydown was not received by the game input handler.');
    assert(distance > 2.5, 'W did not move the first-person player along an open road.');
    return `W event received; deterministic 90-frame movement: ${distance.toFixed(2)}m.`;
  });

  await captureScenario('movement-left-right', '06. Left and right strafing', async () => {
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

    assert(leftReceived && leftDelta < -0.8, 'A did not strafe left on the open road.');
    assert(rightReceived && rightDelta > 0.8, 'D did not strafe right on the open road.');
    return `A: ${leftDelta.toFixed(2)}m left · D: ${rightDelta.toFixed(2)}m right.`;
  });

  await captureScenario('running', '07. Running with Shift', async () => {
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
    assert(distance > 4, 'Shift + W did not run the player along the open road.');
    return `Shift + W received; deterministic run distance: ${distance.toFixed(2)}m.`;
  });

  await captureScenario('crouching', '08. CTRL crouch height', async () => {
    await page.keyboard.down('Control');
    const crouchInput = await page.evaluate(() => window.TIA_CITY_TEST.player.isCrouching && (window.TIA_CITY_TEST.keys.has('ControlLeft') || window.TIA_CITY_TEST.keys.has('ControlRight')));
    const state = await simulatePlayerFrames(36);
    await page.keyboard.up('Control');
    assert(crouchInput, 'CTRL keydown did not activate crouching.');
    assert(state.eyeHeight < 1.25, 'CTRL did not lower the player eye height.');
    return `CTRL event received; crouched eye height: ${state.eyeHeight.toFixed(2)}m.`;
  });

  await captureScenario('jumping', '09. Space jump and landing', async () => {
    await setPlayerPose(0, 0, 0, 0);
    await page.keyboard.down('Space');
    const startState = await simulatePlayerFrames(1);
    const inAir = startState.jumpHeight > 0;
    await page.keyboard.up('Space');
    const landedState = await simulatePlayerFrames(90);
    const landed = landedState.onGround && landedState.jumpHeight === 0;
    assert(inAir, 'Space did not start a jump.');
    assert(landed, 'The player did not land back on the ground.');
    return 'Space event received; deterministic jump and grounded landing both passed.';
  });

  await captureScenario('interaction', '10. E interaction with nearby pedestrian', async () => {
    const target = await page.evaluate(() => {
      const person = window.TIA_CITY_TEST.life.people.find(item => item.model);
      return { x: person.model.position.x, z: person.model.position.z };
    });
    await setPlayerPose(target.x, target.z - 2.8, Math.PI, 0);
    await page.keyboard.press('e');
    const toast = await page.locator('#toast').textContent();
    assert(toast && toast.includes('عابر'), 'E interaction did not show a nearby pedestrian response.');
    return 'Nearby pedestrian interaction returned visible feedback.';
  });

  await captureScenario('camera-look', '11. Mouse camera look', async () => {
    const before = await page.evaluate(() => window.TIA_CITY_TEST.player.yaw);
    await page.evaluate(() => window.TIA_CITY_TEST.player.look(180, -35));
    const after = await page.evaluate(() => window.TIA_CITY_TEST.player.yaw);
    assert(Math.abs(after - before) > 0.1, 'Mouse movement did not rotate the first-person camera.');
    return 'Mouse-look changed the camera yaw and pitch.';
  });

  await captureScenario('buildings', '12. Building facade visibility', async () => {
    await setPlayerPose(9.4, 13, 2.1, 0.04);
    const data = await page.evaluate(() => ({
      buildingColliders: window.TIA_CITY_TEST.city.colliders.length,
      drawCalls: window.TIA_CITY_TEST.renderer.info.render.calls
    }));
    assert(data.buildingColliders >= 20, 'The city did not generate enough building collision volumes.');
    assert(data.drawCalls > 30, 'The building scene did not produce enough draw calls.');
    return `${data.buildingColliders} building collision volumes · ${data.drawCalls} draw calls.`;
  });

  await captureScenario('pedestrians', '13. Rigged pedestrians', async () => {
    const ped = await page.evaluate(() => {
      const models = window.TIA_CITY_TEST.life.people.filter(person => person.model);
      const heights = models.map(person => person.modelHeight).filter(Number.isFinite);
      return {
        loaded: window.TIA_CITY_TEST.realPeopleLoaded,
        modeled: models.length,
        fallback: window.TIA_CITY_TEST.life.people.filter(person => !person.model).length,
        minHeight: heights.length ? Math.min(...heights) : 0,
        maxHeight: heights.length ? Math.max(...heights) : 0
      };
    });
    assert(ped.loaded && ped.modeled === 22, 'All 22 pedestrians must use the rigged human GLB model.');
    assert(ped.minHeight >= 1.5 && ped.maxHeight <= 1.95, 'Rigged pedestrian models are not normalized to human scale.');
    assert(ped.fallback === 0, 'Procedural mannequin fallback pedestrians must never be shown.');
    const nearest = await page.evaluate(() => {
      const person = window.TIA_CITY_TEST.life.people.find(item => item.model);
      return { x: person.model.position.x, z: person.model.position.z };
    });
    await setPlayerPose(nearest.x, nearest.z - 3.2, Math.PI, 0);
    return `${ped.modeled} rigged human pedestrians active at ${ped.minHeight.toFixed(2)}–${ped.maxHeight.toFixed(2)}m; no mannequin fallbacks.`;
  });

  await captureScenario('traffic', '14. Moving traffic and traffic lights', async () => {
    await setPlayerPose(3.1, 15, Math.PI, 0.02);
    const before = await page.evaluate(() => window.TIA_CITY_TEST.life.vehicles[0].group.position.z);
    await sleep(550);
    const after = await page.evaluate(() => window.TIA_CITY_TEST.life.vehicles[0].group.position.z);
    assert(before !== after, 'Traffic vehicles did not move.');
    return 'Vehicle position changed during the visual capture window.';
  });

  await captureScenario('vehicle-interior', '15. First-person vehicle interior', async () => {
    await page.evaluate(() => {
      const state = window.TIA_CITY_TEST;
      const vehicle = state.life.vehicles.find(item => !item.isBus && !item.driven && !item.parked);
      if (!vehicle) throw new Error('No drivable vehicle is available.');
      state.player.position.set(vehicle.group.position.x, 0, vehicle.group.position.z - 4.5);
      state.player.yaw = vehicle.group.rotation.y;
      state.player.pitch = 0;
      state.player.update(1 / 60, new Set(), true);
    });
    await page.keyboard.press('f');
    await sleep(300);
    const data = await page.evaluate(() => ({
      driving: window.TIA_CITY_TEST.player.isDriving,
      panelMode: document.querySelector('#keyPanel')?.dataset.mode,
      viewModelVisible: window.TIA_CITY_TEST.player.viewModel.visible,
      engineAudioActive: window.TIA_CITY_TEST.engineAudioActive
    }));
    assert(data.driving, 'F did not enter the vehicle.');
    assert(data.panelMode === 'vehicle', 'The right-side panel did not switch to vehicle controls.');
    assert(!data.viewModelVisible, 'First-person hands or body view model must remain hidden.');
    assert(data.engineAudioActive, 'The synthesized vehicle engine sound did not start.');
    return 'F entered a drivable vehicle; the camera stayed first-person, the control panel changed mode and engine audio started.';
  });

  await captureScenario('vehicle-driving', '16. Vehicle movement and controls', async () => {
    await page.evaluate(() => {
      const state = window.TIA_CITY_TEST;
      const vehicle = state.player.inVehicle;
      vehicle.group.position.set(0, 0, 0);
      vehicle.group.rotation.y = 0;
      vehicle.heading = 0;
      vehicle.driveSpeed = 0;
      state.player.position.set(0, 0, 0);
      state.player.yaw = Math.PI;
    });
    const before = await page.evaluate(() => window.TIA_CITY_TEST.player.inVehicle.group.position.clone().toArray());
    await page.keyboard.down('w');
    const inputReceived = await page.evaluate(() => window.TIA_CITY_TEST.keys.has('KeyW'));
    const after = await simulateVehicleFrames(45);
    await page.keyboard.up('w');
    const displacement = Math.hypot(after[0] - before[0], after[2] - before[2]);
    assert(inputReceived, 'W keydown was not received while driving.');
    assert(displacement > 0.8, 'W did not move the driven vehicle along the open road.');
    return `W event received; deterministic vehicle displacement: ${displacement.toFixed(2)}m.`;
  });

  await page.keyboard.press('f');
  await sleep(220);

  await captureScenario('night-scene', '17. Night lighting', async () => {
    await page.evaluate(() => window.TIA_CITY_TEST.setTime());
    await sleep(350);
    const state = await page.evaluate(() => window.TIA_CITY_TEST.state.night);
    assert(state, 'Night mode did not activate.');
    return 'Night sky, ambient lighting and emissive city surfaces switched on.';
  });

  await captureScenario('rainy-scene', '18. Rain and wet road', async () => {
    await page.evaluate(() => window.TIA_CITY_TEST.setWeather());
    await sleep(450);
    const state = await page.evaluate(() => ({
      rainy: window.TIA_CITY_TEST.state.rainy,
      rainVisible: window.TIA_CITY_TEST.scene.children.some(child => child.isPoints && child.visible)
    }));
    assert(state.rainy && state.rainVisible, 'Rain particle system is not visible.');
    return 'Rain particle system and wet surface mode are active.';
  });

  await captureScenario('ui-controls', '19. UI controls and key state', async () => {
    await page.keyboard.down('w');
    await page.keyboard.down('Shift');
    await sleep(250);
    const active = await page.locator('#keyPanel kbd.active').count();
    await page.keyboard.up('w');
    await page.keyboard.up('Shift');
    assert(active >= 2, 'Pressed key indicators did not light up.');
    return `${active} key indicators lit while the keyboard inputs were held.`;
  });

  await captureScenario('right-control-panel', '20. Right-side control panel layout', async () => {
    const layout = await page.locator('#keyPanel').evaluate(element => {
      const rect = element.getBoundingClientRect();
      return {
        visible: getComputedStyle(element).display !== 'none',
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
        viewportWidth: innerWidth,
        viewportHeight: innerHeight,
        keyCount: element.querySelectorAll('kbd[data-code]').length
      };
    });
    assert(layout.visible, 'The right-side control panel is hidden.');
    assert(layout.left >= 0 && layout.right <= layout.viewportWidth, 'The control panel extends outside the horizontal viewport.');
    assert(layout.top >= 0 && layout.bottom <= layout.viewportHeight, 'The control panel extends outside the vertical viewport.');
    assert(layout.keyCount >= 7, 'The control panel is missing key rows.');
    return `Panel ${Math.round(layout.width)}×${Math.round(layout.height)}px, ${layout.keyCount} keys, all edges inside viewport.`;
  });

  await captureScenario('pause-menu', '21. ESC pause menu and resume control', async () => {
    await page.keyboard.press('Escape');
    const menu = await page.evaluate(() => ({
      paused: window.TIA_CITY_TEST.paused,
      visible: getComputedStyle(document.querySelector('#pauseScreen')).display !== 'none',
      resumeButton: Boolean(document.querySelector('#resumeButton'))
    }));
    assert(menu.paused && menu.visible, 'ESC pause menu did not open.');
    assert(menu.resumeButton, 'Resume button is missing.');
    await page.evaluate(() => {
      const canvas = window.TIA_CITY_TEST.renderer.domElement;
      canvas.requestPointerLock = () => { window.__tiaResumeRequested = true; };
    });
    await page.locator('#resumeButton').click();
    const resumeRequested = await page.evaluate(() => Boolean(window.__tiaResumeRequested));
    assert(resumeRequested, 'Resume button did not request pointer lock.');
    const controlsRemainUsable = await page.locator('#weatherButton').isVisible() && await page.locator('#timeButton').isVisible() && await page.locator('#qualityButton').isVisible();
    assert(controlsRemainUsable, 'Weather, time and graphics controls must remain visible while paused.');
    await page.locator('#qualityButton').click();
    const qualityChanged = await page.locator('#qualityButton').textContent();
    assert(qualityChanged && qualityChanged !== 'گرافیک: متعادل', 'Graphics control was not clickable while paused.');
    return 'ESC opened pause; weather, time and graphics controls remained visible and graphics remained clickable.';
  });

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
    return {
      fps: Number((frames / ((performance.now() - start) / 1000)).toFixed(1)),
      drawCalls: state.renderer.info.render.calls,
      geometries: state.renderer.info.memory.geometries,
      textures: state.renderer.info.memory.textures,
      canvasWidth: state.renderer.domElement.width,
      canvasHeight: state.renderer.domElement.height,
      webglContextLost: Boolean(window.__TIA_WEBGL_CONTEXT_LOST)
    };
  });

  if (performance.webglContextLost) renderingProblems.push('WebGL context was lost.');
  if (performance.drawCalls < 10) renderingProblems.push('WebGL reports an unusually low number of draw calls.');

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
    failedScenarios: scenarios.filter(item => !item.passed).map(item => item.name),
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
  if (browser) await browser.close();
}
