// Odometer: total metres walked and driven, persisted to localStorage,
// shown in a KeyK-toggled right-to-left panel in the top-right safe zone.
// No per-frame allocations; HTML updated at most 5 times per second.
import { trackedModeDistance, savedNumber } from './kit.js';

const UPDATE_INTERVAL = 200; // ms between HTML updates (5 fps max)
const PERSIST_INTERVAL = 1; // seconds between synchronous localStorage writes

export function shouldFlushDistance(dirty, elapsed, interval = PERSIST_INTERVAL) {
  return Boolean(dirty && Number.isFinite(elapsed) && Number.isFinite(interval)
    && elapsed >= interval && interval > 0);
}

export function create(game) {
  const { save, onKey, player } = game;

  let totalWalk = savedNumber(save, 'odometer_walk', 0);
  let totalDrive = savedNumber(save, 'odometer_drive', 0);

  let prevX = 0;
  let prevZ = 0;
  let havePrev = false;
  let previousMode = null;

  const panel = game.chip();
  panel.hidden = true;

  const walkLine = document.createElement('div');
  const driveLine = document.createElement('div');
  panel.appendChild(walkLine);
  panel.appendChild(driveLine);

  let visible = false;
  let throttle = 0;
  let persistTimer = 0;
  let dirty = false;

  function persist() {
    save.set('odometer_walk', totalWalk);
    save.set('odometer_drive', totalDrive);
  }

  function render() {
    walkLine.textContent = 'پیاده ' + Math.round(totalWalk).toLocaleString('fa-IR') + ' متر';
    driveLine.textContent = 'رانندگی ' + Math.round(totalDrive).toLocaleString('fa-IR') + ' متر';
  }

  onKey('KeyK', () => {
    visible = !visible;
    panel.hidden = !visible;
    if (visible) render();
  });

  addEventListener('pagehide', () => {
    if (!dirty) return;
    persist();
    dirty = false;
  });

  return {
    update(delta, context) {
      if (!context || !context.playing || !Number.isFinite(delta) || delta <= 0) return;
      persistTimer += delta;
      const mode = player.isDriving ? 'drive' : 'walk';
      const p = player.isDriving ? player.inVehicle.group.position : player.position;
      const moved = havePrev ? trackedModeDistance(mode, previousMode, p.x, p.z, prevX, prevZ) : 0;
      havePrev = true;
      previousMode = mode;
      prevX = p.x;
      prevZ = p.z;

      if (moved > 0) {
        if (player.isDriving) totalDrive += moved;
        else totalWalk += moved;
        dirty = true;
        throttle += delta * 1000;
        if (throttle >= UPDATE_INTERVAL && visible) {
          throttle %= UPDATE_INTERVAL;
          render();
        }
      }
      if (shouldFlushDistance(dirty, persistTimer)) {
        persist();
        dirty = false;
        persistTimer %= PERSIST_INTERVAL;
      }
    }
  };
}
