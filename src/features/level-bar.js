// Thin experience bar along the top edge.
import { normalizeXp } from './rank-logic.js';

export function create(game) {
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;top:0;left:0;height:4px;width:0;background:linear-gradient(90deg,#8b6cff,#3ddc84);transition:width .4s';
  game.hud.appendChild(bar);
  let shown = -1, wait = 0;
  return {
    update(delta) {
      if ((wait -= delta) > 0) return;
      wait = 0.5;
      const xp = normalizeXp(game.save.get('xp', 0));
      if (xp === shown) return;
      shown = xp;
      // the same curve as the mission levels: one level every 300 points
      bar.style.width = ((xp % 300) / 300) * 100 + '%';
    }
  };
}
