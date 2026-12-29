// A short session summary after a mission or a job is finished.
import { fa, walker } from './kit.js';

export function create(game) {
  const box = game.chip();
  box.hidden = true;
  const moved = walker(game.player);
  let metres = 0, missions = 0, age = 0;
  const show = () => {
    missions++;
    age = 0;
    box.hidden = false;
    box.textContent = `این نشست: ${fa(missions)} کار · ${fa(metres)} متر پیاده`;
  };
  game.on('mission:done', show);
  game.on('job:done', show);
  return {
    update(delta) {
      metres += moved();
      if (!box.hidden && (age += delta) > 6) box.hidden = true;
    }
  };
}
