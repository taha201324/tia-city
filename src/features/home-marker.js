// Set a home spot and find the way back (key 5).
import { fa, where, distance } from './kit.js';

import { heading } from './direction.js';

export function normalizeHome(value) {
  if (!value || typeof value !== 'object'
    || !Number.isFinite(value.x) || !Number.isFinite(value.z)) return null;
  return { x: value.x, z: value.z };
}

export function create(game) {
  let home = normalizeHome(game.save.get('home', null));
  if (game.save.get('home', null) && !home) game.save.set('home', null);
  const box = game.chip();
  box.hidden = true;
  let wait = 0;
  game.onKey('Digit5', () => {
    const p = where(game.player);
    home = home ? null : { x: p.x, z: p.z };
    game.save.set('home', home);
    game.toast(home ? '🏠 خانه ثبت شد' : 'خانه پاک شد');
    wait = 0;
  });
  return {
    update(delta) {
      box.hidden = !home;
      if (!home || (wait -= delta) > 0) return;
      wait = 0.25;
      const p = where(game.player);
      box.textContent = `🏠 ${fa(distance(p, home))} متر ${heading(game.player, p, home)}`;
    }
  };
}
