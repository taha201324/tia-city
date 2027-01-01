// Counts road crossings away from crossroads and gives friendly advice.
import { fa } from './kit.js';

export const ROADS = [-140, -70, 0, 70, 140];
export const ROAD_HALF = 7;
export const CROSSWALK_ZONE = 12;

export function normalizeJaywalkCount(value) {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
}

export function awayFromCrossroad(along) {
  for (let i = 0; i < ROADS.length; i++) {
    if (Math.abs(along - ROADS[i]) < CROSSWALK_ZONE) return false;
  }
  return true;
}

export function createTracker() {
  const lines = ROADS.length;
  const inside = new Int8Array(lines * 2);
  const lastSide = new Int8Array(lines * 2);
  const entrySide = new Int8Array(lines * 2);
  const entryAlong = new Float32Array(lines * 2);
  let prevX = NaN;
  let prevZ = NaN;

  function reset(x, z) {
    prevX = x;
    prevZ = z;
    for (let i = 0; i < lines; i++) {
      let d = x - ROADS[i];
      inside[i] = Math.abs(d) <= ROAD_HALF ? 1 : 0;
      lastSide[i] = inside[i] ? 0 : (d < 0 ? -1 : 1);
      entrySide[i] = 0;
      d = z - ROADS[i];
      const j = lines + i;
      inside[j] = Math.abs(d) <= ROAD_HALF ? 1 : 0;
      lastSide[j] = inside[j] ? 0 : (d < 0 ? -1 : 1);
      entrySide[j] = 0;
    }
  }

  function step(x, z) {
    if (prevX !== prevX) {
      reset(x, z);
      return 0;
    }
    const dx = x - prevX;
    const dz = z - prevZ;
    if (dx * dx + dz * dz > 9) {
      // a jump of several metres is a teleport (lift, respawn), not walking
      reset(x, z);
      return 0;
    }
    prevX = x;
    prevZ = z;
    let crossed = 0;
    for (let i = 0; i < lines; i++) {
      let d = x - ROADS[i];
      if (Math.abs(d) <= ROAD_HALF) {
        if (!inside[i]) {
          inside[i] = 1;
          entrySide[i] = lastSide[i];
          entryAlong[i] = z;
        }
      } else if (inside[i]) {
        inside[i] = 0;
        const side = d < 0 ? -1 : 1;
        if (entrySide[i] !== 0 && side !== entrySide[i] &&
            awayFromCrossroad(entryAlong[i]) && awayFromCrossroad(z)) crossed++;
        entrySide[i] = 0;
        lastSide[i] = side;
      } else {
        lastSide[i] = d < 0 ? -1 : 1;
      }
      const j = lines + i;
      d = z - ROADS[i];
      if (Math.abs(d) <= ROAD_HALF) {
        if (!inside[j]) {
          inside[j] = 1;
          entrySide[j] = lastSide[j];
          entryAlong[j] = x;
        }
      } else if (inside[j]) {
        inside[j] = 0;
        const side = d < 0 ? -1 : 1;
        if (entrySide[j] !== 0 && side !== entrySide[j] &&
            awayFromCrossroad(entryAlong[j]) && awayFromCrossroad(x)) crossed++;
        entrySide[j] = 0;
        lastSide[j] = side;
      } else {
        lastSide[j] = d < 0 ? -1 : 1;
      }
    }
    return crossed;
  }

  return {
    step,
    reset() {
      prevX = NaN;
      prevZ = NaN;
    }
  };
}

export function create(game) {
  const { player, save } = game;
  const box = game.chip();
  const tracker = createTracker();
  const storedCount = save.get('jaywalk-count', 0);
  let count = normalizeJaywalkCount(storedCount);
  if (count !== storedCount) save.set('jaywalk-count', count);
  let shown = -1;

  function render() {
    if (count === shown) return;
    shown = count;
    const advice = count >= 3 ? 'حواست به ماشین باشه' : 'از گذرگاه استفاده کن';
    box.textContent = `🚶 ${fa(count)} عبور · ${advice}`;
  }
  render();

  return {
    update() {
      if (player.isDriving) {
        tracker.reset();
        return;
      }
      const crossed = tracker.step(player.position.x, player.position.z);
      if (crossed > 0) {
        count += crossed;
        save.set('jaywalk-count', count);
        render();
      }
    }
  };
}
