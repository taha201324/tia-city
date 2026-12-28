// How many people are nearby (key X).
import { fa, where, distance } from './kit.js';

export function create(game) {
  const box = game.chip();
  box.hidden = true;
  let wait = 0;
  game.onKey('KeyX', () => { box.hidden = !box.hidden; wait = 0; });
  return {
    update(delta) {
      if (box.hidden || (wait -= delta) > 0) return;
      wait = 0.5;
      const p = where(game.player);
      let near = 0;
      for (const person of game.life.people) if (person.holder?.visible && distance(p, person) < 30) near++;
      box.textContent = `🚶 ${fa(near)} نفر در ۳۰ متری`;
    }
  };
}
