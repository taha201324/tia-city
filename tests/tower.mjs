import { chromium } from 'playwright';

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:8000';
const results = [];
const errors = [];
function check(name, condition, detail = '') {
  results.push({ name, pass: Boolean(condition), detail });
  console.log(`[${condition ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => Boolean(window.TIA_CITY_TEST?.tower), null, { timeout: 120000, polling: 250 });
  await page.waitForFunction(() => window.TIA_CITY_TEST?.realPeopleLoaded || window.TIA_CITY_TEST?.realPeopleError, null, { timeout: 60000, polling: 250 });

  const presence = await page.evaluate(() => {
    const t = window.TIA_CITY_TEST.tower;
    return {
      exists: Boolean(t),
      x: t.group.position.x,
      z: t.group.position.z,
      visible: t.group.visible,
      floors: t.floors.length,
      labs: t.labs.length,
      colliders: t.cityColliders.length
    };
  });
  check('TIA LAB tower exists in the city', presence.exists && presence.visible && presence.x === 105 && presence.z === 105, JSON.stringify({ x: presence.x, z: presence.z }));
  check('Tower has lobby and ten science floors', presence.floors === 11, String(presence.floors));
  check('Tower has forty interactive laboratories', presence.labs === 40, String(presence.labs));

  const entry = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const player = game.player;
    player.position.set(105, 0, 140);
    player.setBaseY(0);
    player.yaw = 0;
    player.velocity.set(0, 0, 0);
    player.setStaticColliders(game.city.colliders);
    game.keys.clear();
    game.keys.add('KeyW');
    let enteredAt = null;
    for (let i = 0; i < 240; i++) {
      player.update(1 / 60, game.keys, true);
      game.tower.update(1 / 60, player, false, i / 60);
      if (game.tower.inside) { enteredAt = i / 60; break; }
    }
    game.keys.clear();
    return { inside: game.tower.inside, enteredAt, baseY: player.baseY, floor: game.tower.activeFloor, colliders: game.tower.getFloorColliders(0).length };
  });
  check('Player can walk through the main door into the tower lobby', entry.inside && entry.enteredAt !== null && entry.floor === 0, JSON.stringify(entry));
  check('Lobby has real wall and prop colliders', entry.colliders > 8, String(entry.colliders));

  const interiorVisibility = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    return {
      inside: game.tower.inside,
      cityMode: game.city.towerInteriorVisibility,
      visibleSkyline: game.scene.getObjectByName('city-skyline-background')?.visible
    };
  });
  check('Entering TIA LAB immediately hides all city buildings and the skyline', interiorVisibility.inside
    && interiorVisibility.cityMode.active
    && interiorVisibility.cityMode.visibleBuildingCells === 0
    && !interiorVisibility.cityMode.skylineVisible
    && interiorVisibility.visibleSkyline === false, JSON.stringify(interiorVisibility));

  const floors = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const t = game.tower;
    const visited = [];
    for (let floor = 1; floor <= 10; floor++) {
      t.setFloor(floor, { announce: false });
      visited.push({
        floor,
        active: t.activeFloor,
        baseY: game.player.baseY,
        colliders: t.getFloorColliders(floor).length,
        groupVisible: t.floorGroups[floor].visible,
        title: t.floors[floor].title,
        labs: t.floors[floor].labs.length
      });
    }
    return visited;
  });
  check('Elevator reaches all ten science floors', floors.every(item => item.active === item.floor), floors.map(item => item.floor).join(','));
  check('Each floor has a vertical level and colliders', floors.every(item => item.baseY === item.floor * 7 && item.colliders > 8), JSON.stringify(floors.map(item => [item.floor, item.baseY, item.colliders])));
  check('Each floor has four laboratories', floors.every(item => item.labs === 4), floors.map(item => item.labs).join(','));

  const elevatorRide = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const t = game.tower;
    t.setFloor(0, { announce: false });
    t.startElevatorRide(6);
    for (let i = 0; i < 180; i++) t.update(1 / 60, game.player, false, i / 60);
    return {
      floor: t.activeFloor,
      carY: t.elevatorCar?.position.y,
      moving: t.isElevatorMoving,
      door: t.elevatorDoorPanels[6]?.left.position.x
    };
  });
  check('Elevator cabin physically travels to the selected floor', elevatorRide.floor === 6 && elevatorRide.carY === 42 && !elevatorRide.moving, JSON.stringify(elevatorRide));

  const stairIsolation = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const t = game.tower;
    const player = game.player;
    t.setFloor(3, { announce: false });
    player.position.set(105, 21, 90);
    t.updateStairTraversal(player);
    const door = t.stairDoorPanels[3]?.[0];
    const founder = t.interactions[0].find(item => item.label === 'بنیان‌گذار');
    return {
      floor: t.activeFloor,
      baseY: player.baseY,
      opaqueDoor: Boolean(door && door.left.material.transparent === false && door.right.material.transparent === false),
      founderClear: Boolean(founder && founder.x - 105 > 10),
      doorCount: t.stairDoorPanels[3]?.length || 0
    };
  });
  check('Public corridor cannot trigger stair traversal or a floor drop', stairIsolation.floor === 3 && stairIsolation.baseY === 21, JSON.stringify(stairIsolation));
  check('Stairwell uses one opaque public door and does not overlap the founder display', stairIsolation.opaqueDoor && stairIsolation.doorCount === 1 && stairIsolation.founderClear, JSON.stringify(stairIsolation));

  const stair = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const t = game.tower;
    const player = game.player;
    t.setFloor(3, { announce: false });
    // Cross the public door into the right-hand upward flight.
    player.position.set(97, 21, 105);
    t.updateStairTraversal(player);
    player.position.set(93, 21, 109.25);
    t.updateStairTraversal(player);
    const before = t.activeFloor;
    for (let i = 1; i <= 60; i++) {
      player.position.z = 109.25 - (8.5 * i / 60);
      t.updateStairTraversal(player);
    }
    return { before, after: t.activeFloor, y: player.baseY, x: player.position.x, z: player.position.z };
  });
  check('Player climbs the enclosed right-hand stair flight to the next landing', stair.after === stair.before + 1 && stair.y === 28 && stair.x === 93, JSON.stringify(stair));

  const stairDown = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const t = game.tower;
    const player = game.player;
    // Return to the public corridor to re-arm, then enter the left-hand down flight.
    player.position.set(105, 28, 105);
    t.updateStairTraversal(player);
    t.setFloor(4, { announce: false });
    player.position.set(89, 28, 100.75);
    t.updateStairTraversal(player);
    for (let i = 1; i <= 60; i++) {
      player.position.z = 100.75 + (8.5 * i / 60);
      t.updateStairTraversal(player);
    }
    return { floor: t.activeFloor, y: player.baseY, x: player.position.x };
  });
  check('Player descends the enclosed left-hand stair flight to the previous floor', stairDown.floor === 3 && stairDown.y === 21 && stairDown.x === 89, JSON.stringify(stairDown));

  const lab = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const t = game.tower;
    t.setFloor(2, { announce: false });
    const target = t.floors[2].labs[1];
    const station = t.interactions[2].find(item => item.type === 'lab' && item.lab.id === target.id);
    game.player.position.set(station.x, 14, station.z);
    const result = t.interact(game.player);
    const panel = document.querySelector('#towerPanel');
    return {
      message: result.message,
      open: t.ui.isOpen,
      panelVisible: Boolean(panel && !panel.classList.contains('hidden')),
      title: document.querySelector('#towerPanelTitle')?.textContent || '',
      experiment: document.querySelector('#towerExperiment')?.innerHTML.length || 0,
      lab: target.title
    };
  });
  check('Laboratory interaction opens a real experiment panel', lab.open && lab.panelVisible && lab.title === lab.lab && lab.experiment > 100, JSON.stringify(lab));

  const close = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    game.tower.ui.close();
    return { open: game.tower.ui.isOpen };
  });
  check('Laboratory panel closes cleanly', !close.open);

  const coverage = await page.evaluate(() => {
    const t = window.TIA_CITY_TEST.tower;
    const failed = [];
    let rendered = 0;
    // Previously only one lab was opened; walk all 40 so every experiment renderer is exercised.
    for (const lab of t.labs) {
      t.ui.openLab(lab);
      const host = document.querySelector('#towerExperiment');
      const text = host?.textContent?.trim().length || 0;
      const nodes = host?.querySelectorAll('*').length || 0;
      const controls = host?.querySelectorAll('canvas,svg,input,select,button').length || 0;
      // Canvas-only experiments have short captions, so accept either readable text or an interactive control.
      if (!t.ui.isOpen || !host || nodes === 0 || (controls === 0 && text < 20)) failed.push(`${lab.id}:${text}:${nodes}:${controls}`);
      else rendered++;
      t.ui.close();
    }
    t.ui.openElevator();
    const floorButtons = document.querySelectorAll('#towerPanelContent [data-floor]').length;
    t.ui.close();
    const infoTexts = [];
    for (const key of ['welcome', 'founder', 'history', 'vision', 'facilities']) {
      t.ui.openInfo(key, key);
      infoTexts.push(document.querySelector('#towerPanelContent')?.textContent?.trim().length || 0);
      t.ui.close();
    }
    return { total: t.labs.length, rendered, failed, floorButtons, infoMin: Math.min(...infoTexts), open: t.ui.isOpen };
  });
  check('All 40 laboratories render a real experiment panel', coverage.total === 40 && coverage.rendered === 40 && coverage.failed.length === 0, `${coverage.rendered}/${coverage.total}` + (coverage.failed.length ? ' failed: ' + coverage.failed.slice(0, 3).join(', ') : ''));
  check('Elevator and info panels populate with content', coverage.floorButtons === 11 && coverage.infoMin > 50 && !coverage.open, JSON.stringify({ floors: coverage.floorButtons, infoMin: coverage.infoMin, open: coverage.open }));

  const exit = await page.evaluate(() => {
    const game = window.TIA_CITY_TEST;
    const t = game.tower;
    const player = game.player;
    t.setFloor(0, { announce: false });
    player.position.set(105, 0, 125);
    player.yaw = Math.PI;
    player.velocity.set(0, 0, 0);
    game.keys.clear();
    game.keys.add('KeyW');
    let leftAt = null;
    for (let i = 0; i < 240; i++) {
      player.update(1 / 60, game.keys, true);
      t.update(1 / 60, player, false, i / 60);
      if (!t.inside) { leftAt = i / 60; break; }
    }
    game.keys.clear();
    return { inside: t.inside, leftAt, baseY: player.baseY, z: player.position.z, colliders: player.colliders.length };
  });
  check('Player can walk back out to the city', !exit.inside && exit.leftAt !== null && exit.baseY === 0 && exit.z > 129, JSON.stringify(exit));
  const exteriorVisibility = await page.evaluate(() => window.TIA_CITY_TEST.city.towerInteriorVisibility);
  check('Exiting TIA LAB restores city buildings and skyline', !exteriorVisibility.active
    && exteriorVisibility.visibleBuildingCells > 0
    && exteriorVisibility.skylineVisible, JSON.stringify(exteriorVisibility));

  check('No console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const passed = results.filter(result => result.pass).length;
  console.log(`\nTower summary: ${JSON.stringify({ passed, failed: results.length - passed })}`);
  if (passed !== results.length) process.exitCode = 1;
} catch (error) {
  console.error('Tower test crashed:', error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
