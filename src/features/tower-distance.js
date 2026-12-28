// Distance and direction to TIA LAB (key V).
import { fa, where, distance } from './kit.js';

import { heading } from './direction.js';
const LAB = { x: 105, z: 105 };

export function create(game) {
  const box = game.chip();
  box.hidden = true;
  let wait = 0;
  game.onKey('KeyV', () => { box.hidden = !box.hidden; wait = 0; });
  return {
    update(delta) {
      if (box.hidden || (wait -= delta) > 0) return;
      wait = 0.2;
      const p = where(game.player);
      box.textContent = `🔬 تیا لب: ${fa(distance(p, LAB))} متر ${heading(game.player, p, LAB)}`;
    }
  };
}
