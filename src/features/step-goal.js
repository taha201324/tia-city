// Steps walked on foot; a star every 1000 steps.
import { savedNumber } from './kit.js';

const PERSIST_INTERVAL = 1;

export function shouldPersistSteps(dirty, elapsed, interval = PERSIST_INTERVAL) {
  return Boolean(dirty && Number.isFinite(elapsed) && Number.isFinite(interval)
    && interval > 0 && elapsed >= interval);
}
export function create(game) {
  const { player, save, chip, toast } = game;
  const box = chip();
  let steps = savedNumber(save, 'stepGoal.currentSteps', 0);
  let shown = -1;
  let last = null;
  let carry = 0;
  let persistTimer = 0;
  let dirty = false;

  const persist = () => {
    if (!dirty) return;
    save.set('stepGoal.currentSteps', steps);
    dirty = false;
  };

  addEventListener('pagehide', persist);

  return {
    update(delta) {
      if (!Number.isFinite(delta) || delta <= 0) return;
      persistTimer += delta;
      if (player.isDriving) {
        last = null;
      } else {
        const { x, z } = player.position;
        const moved = last ? Math.hypot(x - last.x, z - last.z) : 0;
        last = last || { x, z };
        last.x = x;
        last.z = z;
        // a jump of several metres is a teleport (lift, respawn), not walking
        if (moved < 3) carry += moved / 0.75;
        const whole = Math.floor(carry);
        if (whole) {
          carry -= whole;
          if (Math.floor((steps + whole) / 1000) > Math.floor(steps / 1000)) toast('⭐ هزار قدم دیگر!');
          steps += whole;
          dirty = true;
        }
      }
      if (steps !== shown) {
        shown = steps;
        box.textContent = `👣 ${steps.toLocaleString('fa-IR')} قدم · ★ ${Math.floor(steps / 1000).toLocaleString('fa-IR')}`;
      }
      if (shouldPersistSteps(dirty, persistTimer)) {
        persist();
        persistTimer %= PERSIST_INTERVAL;
      }
    }
  };

}
