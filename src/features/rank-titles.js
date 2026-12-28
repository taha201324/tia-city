// Persian rank title from experience.

import { rankFor } from './rank-logic.js';

export function create(game) {
  const box = game.chip();
  let shown = null, wait = 0;
  return {
    update(delta) {
      if ((wait -= delta) > 0) return;
      wait = 1;
      const rank = rankFor(game.save.get('xp', 0));
      if (rank === shown) return;
      if (shown) game.toast('🎖 لقب تازه: ' + rank);
      box.textContent = '🎖 ' + (shown = rank);
    }
  };
}
