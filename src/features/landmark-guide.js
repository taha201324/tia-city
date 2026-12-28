// List of places with distance and direction (key 7).
import { fa, where, distance, panel } from './kit.js';

import { LANDMARKS } from './places.js';
import { heading } from './direction.js';

export function create(game) {
  const box = panel(game);
  let wait = 0;
  game.onKey('Digit7', () => { box.hidden = !box.hidden; wait = 0; });
  return {
    update(delta) {
      if (box.hidden || (wait -= delta) > 0) return;
      wait = 0.3;
      const p = where(game.player);
      box.textContent = 'جاهای شهر\n' + LANDMARKS.map((l) => `📌 ${l.name}: ${fa(distance(p, l))} متر ${heading(game.player, p, l)}`).join('\n');
    }
  };
}
