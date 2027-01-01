import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8000';
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
});
const results = [];
let failed = false;

function check(name, condition, detail = '') {
  results.push({ name, passed: Boolean(condition), detail });
  console.log(`[${condition ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
  if (!condition) failed = true;
}

async function closeBrowser() {
  await Promise.race([browser.close().catch(() => {}), new Promise(resolve => setTimeout(resolve, 4000))]);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(60000);
  const errors = [];
  const failedRequests = [];
  page.on('pageerror', error => errors.push('Page error: ' + error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', request => {
    const url = request.url();
    if (url.includes('/assets/') || url.includes('three.module.js') || url.includes('examples/jsm/') || url.startsWith(BASE_URL)) {
      failedRequests.push(url + ' (' + (request.failure()?.errorText || 'unknown') + ')');
    }
  });

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => Boolean(window.TIA_CITY_TEST), null, { timeout: 120000, polling: 1000 });
  check('Game module and WebGL scene start', true);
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
  check('External 3D asset loading completed', loadedAssets.peopleReady && loadedAssets.treesReady, JSON.stringify(loadedAssets));


  const initial = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const player = game.player;
    const canvas = document.querySelector('canvas');
    return {
      title: document.title,
      canvas: { width: canvas.width, height: canvas.height, rect: canvas.getBoundingClientRect().width },
      cameraHeight: player.camera.position.y,
      cameraDistance: player.camera.position.distanceTo(player.position),
      cameraChildren: player.camera.children.length,
      qualityButton: document.querySelector('#qualityButton')?.textContent,
      startVisible: !document.querySelector('#startScreen')?.classList.contains('hidden'),
      hudHidden: document.querySelector('#hud')?.classList.contains('hidden'),
      loadingHidden: document.querySelector('#loading')?.classList.contains('hidden'),
      startCardOverlap: (() => {
        const card = document.querySelector('.start-card').getBoundingClientRect();
        const hud = document.querySelector('#hud');
        return hud.classList.contains('hidden') ? 0 : 1;
      })()
    };
  });
  check('Page title is TIA CITY', initial.title.includes('TIA CITY'));
  check('3D canvas has a valid size', initial.canvas.width >= 640 && initial.canvas.height >= 400, initial.canvas.width + 'x' + initial.canvas.height);
  check('Loading screen is hidden after start-up', initial.loadingHidden);
  check('First-person camera is at human eye height', initial.cameraHeight > 1.5 && initial.cameraHeight < 2.0, initial.cameraHeight.toFixed(2) + 'm');
  check('First-person camera is attached to the player', initial.cameraDistance < 2.2);
  check('No hands or body model are shown in front of the camera', initial.cameraChildren === 0);
  check('Start screen is visible and HUD is hidden on the menu', initial.startVisible && initial.hudHidden && initial.startCardOverlap === 0);
  check('Graphics quality control is present', Boolean(initial.qualityButton));

  const buildingRoadAudit = await page.evaluate(() => {
    const buildings = window.TIA_CITY_TEST.city.colliders.filter(item => item.type === 'building');
    const roadLines = [-140, -70, 0, 70, 140];
    const halfRoad = 7;
    const conflicts = [];
    for (const building of buildings) {
      for (const line of roadLines) {
        const overlapsVerticalRoad = building.minX < line + halfRoad && building.maxX > line - halfRoad;
        const overlapsHorizontalRoad = building.minZ < line + halfRoad && building.maxZ > line - halfRoad;
        if (overlapsVerticalRoad || overlapsHorizontalRoad) {
          conflicts.push({ building, roadLine: line, axis: overlapsVerticalRoad ? 'x' : 'z' });
          break;
        }
      }
    }
    return { buildings: buildings.length, conflicts };
  });
  check('Procedural and skyline building footprints stay outside all road corridors', buildingRoadAudit.buildings > 0 && buildingRoadAudit.conflicts.length === 0, JSON.stringify({ buildings: buildingRoadAudit.buildings, conflicts: buildingRoadAudit.conflicts.slice(0, 3) }));

  const buildingPhysicsAudit = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const buildings = game.city.colliders.filter(item => item.type === 'building');
    const skylineBuildings = buildings.filter(item => item.source === 'skyline');
    const previousDynamic = game.player.dynamicColliders;
    game.player.setDynamicColliders([]);
    const passThrough = buildings.filter(item => {
      const x = (item.minX + item.maxX) / 2;
      const z = (item.minZ + item.maxZ) / 2;
      return !game.player.collides(x, z, 0.2);
    }).slice(0, 5).map(item => ({ source: item.source || 'city', minX: item.minX, maxX: item.maxX, minZ: item.minZ, maxZ: item.maxZ }));
    game.player.setDynamicColliders(previousDynamic);
    return { buildings: buildings.length, skylineBuildings: skylineBuildings.length, passThrough };
  });
  check('All city and distant skyline buildings have solid player collision', buildingPhysicsAudit.buildings > 0
    && buildingPhysicsAudit.skylineBuildings > 0
    && buildingPhysicsAudit.passThrough.length === 0, JSON.stringify(buildingPhysicsAudit));

  const towerFootprintAudit = await page.evaluate(() => {
    const footprint = { minX: 82, maxX: 128, minZ: 82, maxZ: 128 };
    const types = new Set(['building', 'tree', 'street-light', 'bus-stop']);
    return window.TIA_CITY_TEST.city.colliders.filter(item =>
      types.has(item.type) &&
      item.maxX > footprint.minX && item.minX < footprint.maxX &&
      item.maxZ > footprint.minZ && item.minZ < footprint.maxZ
    ).map(item => ({ type: item.type, minX: item.minX, maxX: item.maxX, minZ: item.minZ, maxZ: item.maxZ }));
  });
  check('No city building, tree, street light or bus stop intersects the TIA LAB footprint', towerFootprintAudit.length === 0, JSON.stringify(towerFootprintAudit));

  const towerPlazaAudit = await page.evaluate(() => {
    const center = { x: 105, z: 105 };
    return window.TIA_CITY_TEST.city.colliders
      .filter(item => item.type === 'building' && item.source !== 'skyline')
      .map(item => {
        const halfX = (item.maxX - item.minX) / 2;
        const halfZ = (item.maxZ - item.minZ) / 2;
        const nearestX = Math.max(0, Math.abs((item.minX + item.maxX) / 2 - center.x) - halfX - 1.2);
        const nearestZ = Math.max(0, Math.abs((item.minZ + item.maxZ) / 2 - center.z) - halfZ - 1.2);
        return { distance: Math.hypot(nearestX, nearestZ), bounds: [item.minX, item.maxX, item.minZ, item.maxZ] };
      })
      .filter(item => item.distance < 52);
  });
  check('A clear 52m plaza surrounds TIA LAB with no neighboring building remaining', towerPlazaAudit.length === 0, JSON.stringify(towerPlazaAudit.slice(0, 3)));

  const treeStatus = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    let realTreeMeshes = 0;
    game.scene.traverse(object => {
      if (object.isInstancedMesh && object.name.startsWith('real-tree-')) realTreeMeshes++;
    });
    return {
      loaded: game.realTreesLoaded,
      variants: game.realTreeVariants,
      realTreeMeshes,
      error: game.realTreeError
    };
  });
  check('At least one licensed real tree model loads as an instanced 3D mesh', treeStatus.loaded && treeStatus.variants >= 1 && treeStatus.realTreeMeshes >= 1, JSON.stringify(treeStatus));

  const collisionCoverage = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const required = ['building', 'tree', 'bench', 'street-light', 'traffic-light', 'trash-bin', 'bus-stop'];
    const previous = game.player.dynamicColliders;
    game.player.setDynamicColliders([]);
    const results = required.map(type => {
      const collider = game.city.colliders.find(item => item.type === type);
      if (!collider) return { type, present: false, blocked: false };
      const x = (collider.minX + collider.maxX) / 2;
      const z = (collider.minZ + collider.maxZ) / 2;
      return { type, present: true, blocked: game.player.collides(x, z, 0.2) };
    });
    game.player.setDynamicColliders(previous);
    return results;
  });
  check('World colliders cover buildings, trees, benches, street lights, traffic lights, bins and bus stops', collisionCoverage.every(item => item.present), JSON.stringify(collisionCoverage));
  check('Player collision grid blocks every tagged world obstacle type', collisionCoverage.every(item => item.blocked), JSON.stringify(collisionCoverage));

  const pedestrianStatus = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const people = game.life.people;
    const models = people.filter(person => person.model);
    const heights = models.map(person => person.modelHeight).filter(Number.isFinite);
    const variants = new Set(models.map(person => person.modelVariant).filter(Boolean));
    const texturedModels = models.filter(person => {
      let hasTexturedSkinnedMesh = false;
      person.model.traverse(object => {
        if (!object.isSkinnedMesh) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        if (materials.some(material => material?.map)) hasTexturedSkinnedMesh = true;
      });
      return hasTexturedSkinnedMesh;
    }).length;
    const activeWalkers = people.filter(person => person.kind === 'walk' && person.holder && person.index < game.life.activePedestrians);
    const before = activeWalkers.map(person => ({ x: person.x, z: person.z, yaw: person.yaw }));
    for (let i = 0; i < 120; i++) game.life.update(1 / 60, i / 60, game.player.position);
    const after = activeWalkers.map(person => ({ x: person.x, z: person.z, yaw: person.yaw }));
    let moved = 0;
    let reversed = 0;
    for (let i = 0; i < before.length; i++) {
      const dx = after[i].x - before[i].x;
      const dz = after[i].z - before[i].z;
      if (Math.hypot(dx, dz) > 0.4) moved++;
      const movementAngle = Math.atan2(dx, dz);
      if (Math.hypot(dx, dz) > 0.4 && Math.abs(Math.atan2(Math.sin(after[i].yaw - movementAngle), Math.cos(after[i].yaw - movementAngle))) > 1.2) reversed++;
    }
    const visiblePeople = people.filter(person => person.holder && person.holder.visible).length;
    const onSidewalk = activeWalkers.every(person => {
      const along = person.axis === 'z' ? person.z : person.x;
      const coord = person.axis === 'z' ? person.x : person.z;
      let offset = Infinity;
      for (const line of [-70, 0, 70]) offset = Math.min(offset, Math.abs(Math.abs(coord - line) - 8.55));
      return offset < 0.65 && Math.abs(along) > 6 && Math.abs(along) < 135;
    });
    return {
      loaded: game.realPeopleLoaded,
      source: game.realPeopleSource,
      variantCount: game.realPeopleVariantCount,
      variants: [...variants],
      error: game.realPeopleError,
      modeled: models.length,
      minHeight: heights.length ? Math.min(...heights) : 0,
      maxHeight: heights.length ? Math.max(...heights) : 0,
      texturedModels,
      moved,
      reversed,
      walkers: before.length,
      activeLimit: game.life.activePedestrians,
      visiblePeople,
      onSidewalk
    };
  });
  check('All pedestrians use rigged models', pedestrianStatus.loaded && pedestrianStatus.modeled === 72, JSON.stringify({ modeled: pedestrianStatus.modeled, source: pedestrianStatus.source, error: pedestrianStatus.error }));
  const usablePeopleModels = pedestrianStatus.source === 'vinish-cc-by-4.0'
    ? pedestrianStatus.variantCount >= 1 && pedestrianStatus.variants.length >= 1 && pedestrianStatus.texturedModels === 72
    : pedestrianStatus.source === 'quaternius-local-fallback' && pedestrianStatus.modeled === 72;
  check('Textured people or the bundled rigged fallback render for all 72 pedestrians', usablePeopleModels, JSON.stringify({ source: pedestrianStatus.source, variants: pedestrianStatus.variants, textured: pedestrianStatus.texturedModels, modeled: pedestrianStatus.modeled, remoteFailure: pedestrianStatus.error }));
  check('Pedestrian models are human scale', pedestrianStatus.minHeight >= 1.45 && pedestrianStatus.maxHeight <= 2.0, pedestrianStatus.minHeight.toFixed(2) + '–' + pedestrianStatus.maxHeight.toFixed(2) + 'm');
  check('Walking pedestrians move along sidewalks', pedestrianStatus.moved >= Math.max(1, Math.floor(pedestrianStatus.walkers * 0.8)) && pedestrianStatus.onSidewalk, pedestrianStatus.moved + '/' + pedestrianStatus.walkers + ' active walkers moved; ' + pedestrianStatus.visiblePeople + ' people visible');
  check('No walking pedestrian moves backward', pedestrianStatus.reversed === 0, pedestrianStatus.reversed + ' reversed walkers');

  const traffic = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const car = game.life.vehicles.find(vehicle => !vehicle.isBus && !vehicle.parked && vehicle.active);
    const before = car.group.position.clone();
    for (let i = 0; i < 90; i++) game.life.update(1 / 60, 10 + i / 60, game.player.position);
    const moved = Math.hypot(car.group.position.x - before.x, car.group.position.z - before.z);
    const states = new Set();
    for (let t = 0; t < 18; t += 1.5) {
      game.life.elapsed = t;
      states.add(game.life.signalState('z') + '/' + game.life.signalState('x'));
    }
    return { moved, states: [...states], vehicles: game.life.vehicles.length };
  });
  check('Traffic vehicles drive on the roads', traffic.moved > 2, traffic.moved.toFixed(2) + 'm');
  const kenney = await page.evaluate(async () => {
    const game = window.TIA_CITY_TEST;
    await game.life.kenneyVehiclesReady;
    const swapped = game.life.vehicles.filter(vehicle => vehicle.glbWheels);
    const sample = swapped.find(vehicle => !vehicle.parked && vehicle.active) || swapped[0];
    let spun = false, sized = false;
    if (sample) {
      const before = sample.glbWheels[0].node.rotation.x;
      sample.wheelSpin += 1.2;
      sample.group.updateMatrixWorld(true);
      // updateWheelMatrices runs every simulation step; run a few steps and compare.
      for (let i = 0; i < 30; i++) game.life.update(1 / 60, 30 + i / 60, game.player.position);
      spun = sample.glbWheels[0].node.rotation.x !== before;
      sized = sample.halfLength > 0.9 && sample.halfLength < 2.6;
    }
    return { count: swapped.length, error: game.life.kenneyVehicleError || null, spun, sized };
  });
  check('CC0 Kenney vehicles replace part of the traffic with animated wheels', kenney.count >= 3 && kenney.spun && kenney.sized && !kenney.error, JSON.stringify(kenney));
  check('Traffic signals alternate between road directions', traffic.states.length >= 3, traffic.states.join(', '));

  const movement = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const player = game.player;
    player.position.set(0, 0, 0);
    const startZ = player.position.z;
    player.yaw = 0;
    player.velocity.set(0, 0, 0);
    game.keys.clear();
    game.keys.add('KeyW');
    for (let i = 0; i < 45; i++) player.update(1 / 60, game.keys, true);
    game.keys.clear();
    const walked = Math.abs(player.position.z - startZ);
    const runStart = player.position.z;
    player.velocity.set(0, 0, 0);
    game.keys.add('KeyW');
    game.keys.add('ShiftLeft');
    for (let i = 0; i < 45; i++) player.update(1 / 60, game.keys, true);
    game.keys.clear();
    const ran = Math.abs(player.position.z - runStart);
    const oldYaw = player.yaw;
    player.look(120, -20);
    const cameraRotated = Math.abs(player.yaw - oldYaw) > 0.1;
    const oldSensitivity = player.sensitivity;
    player.sensitivity = 2;
    const beforeSensitive = player.yaw;
    player.look(100, 0);
    const sensitiveDelta = Math.abs(player.yaw - beforeSensitive);
    player.look(-100, 0);
    player.sensitivity = oldSensitivity;
    game.keys.add('Space');
    player.update(1 / 60, game.keys, true);
    const jumpStarted = !player.onGround && player.verticalVelocity > 0 && player.jumpHeight > 0;
    game.keys.clear();
    for (let i = 0; i < 150; i++) player.update(1 / 60, game.keys, true);
    const landed = player.onGround && player.jumpHeight === 0;
    const wall = player.colliders[0];
    player.position.set(wall.minX - 0.7, 0, (wall.minZ + wall.maxZ) / 2);
    player.velocity.set(0, 0, 0);
    player.yaw = 0;
    game.keys.add('KeyD');
    for (let i = 0; i < 150; i++) player.update(1 / 60, game.keys, true);
    game.keys.clear();
    const wallStopped = player.position.x <= wall.minX - player.radius + 0.06;
    player.baseY = 12;
    player.position.y = 12;
    player.velocity.set(4, 0, -3);
    player.verticalVelocity = 4;
    player.jumpHeight = 1;
    player.isCrouching = true;
    const teleported = player.teleportTo(8.7, 35);
    const teleportState = {
      teleported,
      position: [player.position.x, player.position.y, player.position.z],
      baseY: player.baseY,
      cameraY: player.camera.position.y,
      velocity: player.velocity.length(),
      verticalVelocity: player.verticalVelocity,
      jumpHeight: player.jumpHeight,
      crouching: player.isCrouching,
      cameraSynced: Math.abs(player.camera.position.x - player.position.x) < 0.001
        && Math.abs(player.camera.position.z - player.position.z) < 0.001
    };
    const beforeBlockedTeleport = player.position.clone();
    const blockedTeleport = player.teleportTo((wall.minX + wall.maxX) / 2, (wall.minZ + wall.maxZ) / 2);
    const blockedTeleportPreserved = !blockedTeleport && player.position.distanceTo(beforeBlockedTeleport) < 0.001;
    return { walked, ran, cameraRotated, sensitiveDelta, jumpStarted, landed, wallStopped, sensitivityApplied: sensitiveDelta > 0.15, teleportState, blockedTeleportPreserved };
  });
  check('WASD moves the player', movement.walked > 0.8, movement.walked.toFixed(2) + 'm');
  check('Shift increases movement speed', movement.ran > movement.walked, movement.ran.toFixed(2) + 'm');
  check('Mouse input rotates the camera', movement.cameraRotated);
  check('Mouse sensitivity setting affects look speed', movement.sensitivityApplied, movement.sensitiveDelta.toFixed(3));
  check('Space jump starts and lands', movement.jumpStarted && movement.landed);
  check('Building collision stops the player', movement.wallStopped);
  check('Metro teleport clears motion and synchronizes the camera',
    movement.teleportState.teleported && movement.teleportState.position[0] === 8.7
      && movement.teleportState.position[1] === 0 && movement.teleportState.position[2] === 35
      && movement.teleportState.baseY === 0 && movement.teleportState.cameraY === 1.68
      && movement.teleportState.velocity === 0
      && movement.teleportState.verticalVelocity === 0 && movement.teleportState.jumpHeight === 0
      && !movement.teleportState.crouching && movement.teleportState.cameraSynced, JSON.stringify(movement.teleportState));
  check('Teleport rejects blocked destinations without moving the player', movement.blockedTeleportPreserved);

  await page.locator('#startButton').click({ force: true });
  await page.waitForFunction(() => window.TIA_CITY_TEST.state.locked || window.TIA_CITY_TEST.state.paused, null, { timeout: 10000, polling: 200 });
  const started = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    return {
      locked: game.state.locked,
      fallback: game.state.fallbackMode,
      hudVisible: !document.querySelector('#hud').classList.contains('hidden'),
      startHidden: document.querySelector('#startScreen').classList.contains('hidden'),
      hint: document.querySelector('#bottomHint').textContent
    };
  });
  check('Start button enters the city and shows the HUD', started.hudVisible && started.startHidden && started.locked, started.fallback ? 'drag-look fallback active' : 'pointer lock active');
  check('Bottom hint reflects the active control mode', started.hint.length > 0);

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.TIA_CITY_TEST.state.paused, null, { timeout: 15000, polling: 150 });
  const pausedState = await page.evaluate(() => ({
    paused: window.TIA_CITY_TEST.state.paused,
    pauseVisible: !document.querySelector('#pauseScreen').classList.contains('hidden'),
    position: window.TIA_CITY_TEST.player.position.clone().toArray()
  }));
  check('ESC opens the pause menu', pausedState.paused && pausedState.pauseVisible);

  // Game time must stand still while paused.
  const frozen = await page.evaluate(async () => {
    const game = window.TIA_CITY_TEST;
    const before = game.player.position.clone();
    const car = game.life.vehicles.find(vehicle => !vehicle.parked && !vehicle.driven && vehicle.active);
    const carBefore = car.group.position.clone();
    await new Promise(resolve => setTimeout(resolve, 900));
    return {
      playerDelta: before.distanceTo(game.player.position),
      carDelta: carBefore.distanceTo(car.group.position)
    };
  });
  check('Pause menu freezes player and traffic', frozen.playerDelta < 0.001 && frozen.carDelta < 0.001, JSON.stringify(frozen));

  await page.locator('#pauseSettingsButton').click({ force: true });
  await page.waitForFunction(() => window.TIA_CITY_TEST.state.settingsOpen, null, { timeout: 5000, polling: 100 });
  check('Pause menu opens the settings screen', await page.locator('#settingsScreen').isVisible());

  const settingsResult = await page.evaluate(async () => {
    const game = window.TIA_CITY_TEST;
    const result = {};
    window.__TIA_CAPTURE_MODE = true;
    document.querySelector('.quality-options button[data-quality="1"]').click();
    result.mediumIndex = game.qualityIndex;
    result.mediumShadows = game.renderer.shadowMap.enabled;
    result.mediumLabel = document.querySelector('#qualityButton').textContent;
    document.querySelector('.quality-options button[data-quality="2"]').click();
    result.highIndex = game.qualityIndex;
    result.highMode = game.renderMode;
    document.querySelector('.quality-options button[data-quality="3"]').click();
    result.ultraIndex = game.qualityIndex;
    document.querySelector('.quality-options button[data-quality="0"]').click();
    result.economyIndex = game.qualityIndex;
    result.economyShadows = game.renderer.shadowMap.enabled;

    const sensitivity = document.querySelector('#sensitivity');
    sensitivity.value = '1.5';
    sensitivity.dispatchEvent(new Event('input', { bubbles: true }));
    result.sensitivity = game.player.sensitivity;

    const soundToggle = document.querySelector('#soundToggle');
    soundToggle.click();
    result.soundOff = !game.audio.soundOn;
    soundToggle.click();
    result.soundOn = game.audio.soundOn;

    document.querySelector('#settingsTabs button[data-tab="environment"]').click();
    document.querySelector('#timePresets button[data-time="22.5"]').click();
    result.night = game.state.night;
    result.clock = document.querySelector('#clock').textContent;
    document.querySelector('#weatherOptions button[data-weather="rain"]').click();
    result.rainy = game.state.rainy;
    const rain = game.scene.getObjectByName('rain');
    result.rainVisible = Boolean(rain && rain.visible && rain.geometry.attributes.position.count > 500);
    result.wetRoad = game.city.materials.road.roughness < 0.4;
    document.querySelector('#timePresets button[data-time="12.5"]').click();
    document.querySelector('#weatherOptions button[data-weather="clear"]').click();
    result.day = !game.state.night;
    window.__TIA_CAPTURE_MODE = false;
    return result;
  });
  check('Settings quality buttons switch presets', settingsResult.mediumIndex === 1 && settingsResult.mediumShadows && settingsResult.highIndex === 2 && settingsResult.highMode === 'postprocessed' && settingsResult.ultraIndex === 3 && settingsResult.economyIndex === 0 && !settingsResult.economyShadows, JSON.stringify({ medium: settingsResult.mediumLabel, highMode: settingsResult.highMode }));
  check('Mouse sensitivity setting applies live', Math.abs(settingsResult.sensitivity - 1.5) < 0.001);
  check('Sound toggle switches ambient audio off and on', settingsResult.soundOff && settingsResult.soundOn);
  check('Time presets change day and night', settingsResult.night && settingsResult.day && settingsResult.clock === '22:30', settingsResult.clock);
  check('Weather setting activates rain and wet road', settingsResult.rainy && settingsResult.rainVisible && settingsResult.wetRoad);

  await page.waitForTimeout(600);
  await page.locator('#closeSettingsButton').click({ force: true });
  await page.waitForFunction(() => !window.TIA_CITY_TEST.state.settingsOpen, null, { timeout: 15000, polling: 150 });
  check('Closing settings returns to the pause menu', await page.locator('#pauseScreen').isVisible());

  await page.locator('#resumeButton').click({ force: true });
  await page.waitForFunction(() => !window.TIA_CITY_TEST.state.paused, null, { timeout: 20000, polling: 150 });
  check('Resume returns to active gameplay', await page.evaluate(() => window.TIA_CITY_TEST.state.locked && !window.TIA_CITY_TEST.state.paused && document.querySelector('#pauseScreen').classList.contains('hidden')));

  const vehicleResult = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const vehicle = game.life.vehicles.find(item => item.parked && !item.isBus);
    game.player.position.set(vehicle.group.position.x, 0, vehicle.group.position.z - 4);
    game.player.update(1 / 60, new Set(), true);
  });
  void vehicleResult;
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.TIA_CITY_TEST.player.isDriving, null, { timeout: 20000, polling: 150 });
  const driving = await page.evaluate(async () => {
    const game = window.TIA_CITY_TEST;
    const vehicle = game.player.inVehicle;
    const panelMode = document.querySelector('#keyPanel')?.dataset.mode;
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

    vehicle.group.position.set(0, 0, -40);
    vehicle.heading = 0;
    vehicle.group.rotation.y = 0;
    vehicle.driveSpeed = 8;
    vehicle.steerAngle = 0;
    game.keys.add('KeyA');
    for (let i = 0; i < 40; i++) game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
    const aHeading = vehicle.heading;
    game.player.update(1 / 60, new Set(), true);
    const aView = new game.camera.position.constructor();
    game.camera.getWorldDirection(aView);
    const aViewX = aView.x;
    game.keys.clear();

    vehicle.group.position.set(0, 0, -40);
    vehicle.heading = 0;
    vehicle.group.rotation.y = 0;
    vehicle.driveSpeed = 8;
    vehicle.steerAngle = 0;
    game.keys.add('KeyD');
    for (let i = 0; i < 40; i++) game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
    const dForwardHeading = vehicle.heading;
    game.player.update(1 / 60, new Set(), true);
    const dView = new game.camera.position.constructor();
    game.camera.getWorldDirection(dView);
    const dViewX = dView.x;
    const steeringWheelAngle = vehicle.steeringWheel?.rotation.z ?? 0;
    game.keys.clear();

    game.keys.add('Space');
    for (let i = 0; i < 90; i++) {
      game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
      game.player.update(1 / 60, game.keys, true);
    }
    game.keys.clear();
    const brakedSpeed = vehicle.driveSpeed;

    vehicle.group.position.set(0, 0, -40);
    vehicle.heading = 0;
    vehicle.group.rotation.y = 0;
    vehicle.driveSpeed = 5;
    game.keys.add('KeyS');
    for (let i = 0; i < 24; i++) game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
    const speedAfterSBraking = vehicle.driveSpeed;
    for (let i = 0; i < 90; i++) game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
    const reverseSpeed = vehicle.driveSpeed;
    game.keys.clear();

    vehicle.group.position.set(0, 0, -40);
    vehicle.heading = 0;
    vehicle.group.rotation.y = 0;
    vehicle.driveSpeed = -4;
    vehicle.steerAngle = 0;
    game.keys.add('KeyD');
    for (let i = 0; i < 30; i++) game.life.driveVehicle(vehicle, 1 / 60, game.keys, game.player);
    const reverseSteeredHeading = vehicle.heading;
    game.keys.clear();

    const { buildSpatialGrid } = await import('./src/collision.js');
    const originalGrid = game.life.staticGrid;
    const originalVehicle = {
      x: vehicle.group.position.x,
      z: vehicle.group.position.z,
      heading: vehicle.heading,
      driveSpeed: vehicle.driveSpeed,
      steerAngle: vehicle.steerAngle,
      rotation: vehicle.group.rotation.y
    };
    const otherStates = game.life.vehicles.filter(item => item !== vehicle).map(item => ({
      item, active: item.active, visible: item.group.visible,
      x: item.group.position.x, z: item.group.position.z, rotation: item.group.rotation.y
    }));
    const person = game.life.people.find(item => item.index < game.life.activePedestrians && item.holder);
    const personState = person ? {
      x: person.x, z: person.z,
      holderX: person.holder.position.x,
      holderZ: person.holder.position.z,
      visible: person.holder.visible
    } : null;
    for (const other of game.life.vehicles) {
      if (other !== vehicle) {
        other.active = false;
        other.group.visible = false;
      }
    }
    for (const pedestrian of game.life.people) if (pedestrian.holder) pedestrian.holder.visible = false;

    const wall = { minX: -1, maxX: 1, minZ: -4.8, maxZ: -4.4 };
    game.life.staticGrid = buildSpatialGrid([wall], 12);
    vehicle.group.position.set(0, 0, -8);
    vehicle.heading = 0;
    vehicle.group.rotation.y = 0;
    vehicle.driveSpeed = 20;
    game.keys.clear();
    game.keys.add('KeyW');
    game.life.driveVehicle(vehicle, 0.05, game.keys, game.player);
    const wallBlocked = vehicle.group.position.z <= -7.99;
    game.keys.clear();

    game.life.staticGrid = buildSpatialGrid([], 12);
    vehicle.group.position.set(0, 0, -8);
    vehicle.heading = 0;
    vehicle.group.rotation.y = 0;
    vehicle.driveSpeed = 20;
    if (person) {
      person.x = 0;
      person.z = -4.5;
      person.holder.position.set(0, 0.055, -4.5);
      person.holder.visible = true;
    }
    game.keys.add('KeyW');
    game.life.driveVehicle(vehicle, 0.05, game.keys, game.player);
    const pedestrianBlocked = vehicle.group.position.z <= -7.99;
    game.keys.clear();

    const blockerCar = game.life.vehicles.find(item => item !== vehicle);
    let vehicleBlocked = false;
    if (blockerCar) {
      blockerCar.active = true;
      blockerCar.group.visible = true;
      blockerCar.group.position.set(0, 0, -3.5);
      blockerCar.group.rotation.y = 0;
      vehicle.group.position.set(0, 0, -8);
      vehicle.heading = 0;
      vehicle.group.rotation.y = 0;
      vehicle.driveSpeed = 20;
      game.keys.add('KeyW');
      game.life.driveVehicle(vehicle, 0.05, game.keys, game.player);
      vehicleBlocked = vehicle.group.position.z <= -7.99;
      game.keys.clear();
    }

    game.life.staticGrid = originalGrid;
    for (const state of otherStates) {
      state.item.active = state.active;
      state.item.group.visible = state.visible;
      state.item.group.position.set(state.x, 0, state.z);
      state.item.group.rotation.y = state.rotation;
    }
    if (person && personState) {
      person.x = personState.x;
      person.z = personState.z;
      person.holder.position.set(personState.holderX, 0.055, personState.holderZ);
      person.holder.visible = personState.visible;
    }
    vehicle.group.position.set(originalVehicle.x, 0, originalVehicle.z);
    vehicle.heading = originalVehicle.heading;
    vehicle.group.rotation.y = originalVehicle.rotation;
    vehicle.driveSpeed = originalVehicle.driveSpeed;
    vehicle.steerAngle = originalVehicle.steerAngle;
    game.player.position.set(vehicle.group.position.x, 0, vehicle.group.position.z);
    game.player.update(1 / 60, new Set(), true);

    game.setQuality(game.qualityIndex);
    return {
      driving: game.player.isDriving,
      panelMode,
      cameraHeight: game.player.camera.position.y,
      cameraDistance: Math.hypot(game.player.camera.position.x - vehicle.group.position.x, game.player.camera.position.z - vehicle.group.position.z),
      moved,
      forwardSpeed,
      steeredHeading,
      aHeading,
      aViewX,
      dForwardHeading,
      dViewX,
      steeringWheelAngle,
      brakedSpeed,
      speedAfterSBraking,
      reverseSpeed,
      reverseSteeredHeading,
      wallBlocked,
      pedestrianBlocked,
      vehicleBlocked,
      engineAudio: game.engineAudioActive
    };
  });
  check('F enters a parked vehicle and switches the control panel', driving.driving && driving.panelMode === 'vehicle');
  check('Driving camera stays inside the revised cockpit seating position', driving.cameraHeight > 1.0 && driving.cameraHeight < 2.2 && driving.cameraDistance < 1.0, driving.cameraHeight.toFixed(2) + 'm');
  check('W accelerates and moves the vehicle', driving.moved > 1.5 && driving.forwardSpeed > 3, driving.moved.toFixed(2) + 'm, ' + driving.forwardSpeed.toFixed(1) + ' m/s');
  check('A turns the vehicle left from the driver camera', driving.aHeading > 0.05 && driving.aViewX > 0.05, JSON.stringify({ heading: driving.aHeading, viewX: driving.aViewX }));
  check('D turns the vehicle right from the driver camera', driving.dForwardHeading < -0.05 && driving.dViewX < -0.05, JSON.stringify({ heading: driving.dForwardHeading, viewX: driving.dViewX }));
  check('Steering wheel visibly follows steering input', driving.steeringWheelAngle > 0.05, driving.steeringWheelAngle.toFixed(3) + ' rad');
  check('Space brakes the vehicle', Math.abs(driving.brakedSpeed) < Math.abs(driving.forwardSpeed) * 0.4, driving.brakedSpeed.toFixed(2) + ' m/s');
  check('S brakes forward motion and then engages reverse', driving.speedAfterSBraking >= -0.1 && driving.speedAfterSBraking < 5 && driving.reverseSpeed < -0.5, JSON.stringify({ braking: driving.speedAfterSBraking, reverse: driving.reverseSpeed }));
  check('D steering changes naturally while reversing', driving.reverseSteeredHeading > 0.04, driving.reverseSteeredHeading.toFixed(3) + ' rad');
  check('Swept vehicle collision prevents crossing a wall', driving.wallBlocked);
  check('Vehicle collision stops before a pedestrian', driving.pedestrianBlocked);
  check('Vehicle collision stops before another vehicle', driving.vehicleBlocked);
  check('Engine audio starts while driving', driving.engineAudio);

  await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const vehicle = game.player.inVehicle;
    vehicle.group.position.set(-3.1, 0, -45);
    vehicle.heading = Math.PI;
    vehicle.group.rotation.y = Math.PI;
    vehicle.driveSpeed = 0;
    vehicle.steerAngle = 0;
    game.player.update(1 / 60, new Set(), true);
    window.__TIA_EXIT_TEST_VEHICLE = vehicle;
  });
  await page.keyboard.press('f');
  await page.waitForFunction(() => !window.TIA_CITY_TEST.player.isDriving, null, { timeout: 20000, polling: 150 });
  const exitState = await page.evaluate(() => {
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
      position: game.player.position.toArray(),
      localX,
      localZ,
      sideExit: Math.abs(localX) >= vehicle.halfWidth + 0.3 && Math.abs(localZ) <= 0.6,
      collisionFree: !game.player.collides(game.player.position.x, game.player.position.z, 0.4),
      reenterable: Boolean(game.life.getNearestVehicle(game.player.position, 5.5)?.vehicle)
    };
  });
  check('F exits the vehicle and restores on-foot controls', !exitState.driving && exitState.panelMode === 'on-foot' && !exitState.engineAudio);
  check('Vehicle exit places player beside the car, not inside it', exitState.sideExit, JSON.stringify({ localX: exitState.localX, localZ: exitState.localZ }));
  check('Vehicle exit position is clear of collision geometry', exitState.collisionFree);
  check('Exited vehicle stays enterable again', exitState.reenterable);

  const perf = await page.evaluate(async () => {
    const game = window.TIA_CITY_TEST;
    await new Promise(resolve => setTimeout(resolve, 400));
    let meshes = 0;
    let skinned = 0;
    let shadowCasters = 0;
    game.scene.traverse(object => {
      if (object.isMesh) meshes++;
      if (object.isSkinnedMesh) skinned++;
      if (object.castShadow) shadowCasters++;
    });
    return {
      drawCalls: game.renderer.info.render.calls,
      meshes,
      skinned,
      shadowCasters,
      geometries: game.renderer.info.memory.geometries,
      textures: game.renderer.info.memory.textures,
      webgl2: game.renderer.capabilities.isWebGL2
    };
  });
  check('Renderer uses WebGL2', perf.webgl2);
  check('Economy preset keeps draw calls low', perf.drawCalls < 250, perf.drawCalls + ' draw calls, ' + perf.meshes + ' meshes');

  const playerYield = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const player = game.player;
    const car = game.life.trafficVehicles.find(vehicle => vehicle.axis === 'z' && vehicle.active && !vehicle.driven && !vehicle.parked);
    if (!car) return { found: false, yielding: false, stopped: false };
    const savedPlayer = player.position.clone();
    const saved = {
      x: car.group.position.x, z: car.group.position.z, pos: car.pos,
      speed: car.speed, baseSpeed: car.baseSpeed, dir: car.dir, lane: car.lane, yielding: car.yieldingToPlayer
    };
    car.dir = 1;
    car.lane = -3.1;
    car.pos = -45;
    car.group.position.set(-3.1, 0, -45);
    car.speed = 9;
    car.baseSpeed = 9;
    player.position.set(-3.1, 0, -37);
    for (let i = 0; i < 90; i++) game.life.update(1 / 60, 30 + i / 60, player.position);
    const result = {
      found: true,
      yielding: car.yieldingToPlayer === true,
      stopped: car.speed < 1.0,
      speed: car.speed
    };
    player.position.copy(savedPlayer);
    car.group.position.set(saved.x, 0, saved.z);
    car.pos = saved.pos;
    car.speed = saved.speed;
    car.baseSpeed = saved.baseSpeed;
    car.dir = saved.dir;
    car.lane = saved.lane;
    car.yieldingToPlayer = saved.yielding;
    return result;
  });
  check('Traffic yields and brakes when the player crosses a road lane', playerYield.found && playerYield.yielding && playerYield.stopped, JSON.stringify(playerYield));

  check('No console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('No failed asset or module requests', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));

  console.log('\nSmoke summary:', JSON.stringify({ passed: results.filter(item => item.passed).length, failed: results.filter(item => !item.passed).length }));
  if (failed) console.log('Failed checks:', results.filter(item => !item.passed).map(item => item.name + ' (' + item.detail + ')').join('; '));
} catch (error) {
  failed = true;
  console.error('Smoke test crashed:', error?.message || error);
} finally {
  await closeBrowser();
}
process.exit(failed ? 1 : 0);
