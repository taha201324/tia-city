// Treasure hunt with written clues (key C).
import { where } from './kit.js';

import { CLUES, normalizeTreasureStep, reached } from './treasure-logic.js';

export function create(game) {
  const storedStep = game.save.get('treasure', 0);
  let step = normalizeTreasureStep(storedStep);
  if (step !== storedStep) game.save.set('treasure', step);
  const box = game.chip();
  box.hidden = true;
  box.style.whiteSpace = 'normal';
  const show = () => { box.textContent = step < CLUES.length ? '🗺 ' + CLUES[step].text : '🗺 گنج پیدا شده است'; };
  game.onKey('KeyC', () => { box.hidden = !box.hidden; show(); });
  return {
    update() {
      if (box.hidden || !reached(step, where(game.player))) return;
      game.save.set('treasure', ++step);
      game.toast(step < CLUES.length ? 'سرنخ بعدی باز شد!' : '💰 گنج را پیدا کردی!');
      show();
    }
  };
}
