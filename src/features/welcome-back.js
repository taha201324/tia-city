// Greets a returning player with their progress.
import { fa } from './kit.js';

export function create(game) {
  const done = game.save.get('mission', 0), cash = game.save.get('cash', 0);
  let greeted = !(done || cash);
  return {
    update() {
      if (greeted) return;
      greeted = true;
      game.toast(`خوش برگشتی! ${fa(done)} مأموریت و ${fa(cash)} سکه داری`);
    }
  };
}
