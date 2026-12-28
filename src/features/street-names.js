// Name of the street you are on.
import { where } from './kit.js';

const NAMES = { x: ['خیابان فردوسی', 'خیابان سعدی', 'خیابان مرکزی', 'خیابان حافظ', 'خیابان خیام'],
  z: ['بلوار مولوی', 'بلوار نظامی', 'بلوار میانه', 'بلوار عطار', 'بلوار رودکی'] };
const LINES = [-140, -70, 0, 70, 140];

export function create(game) {
  const box = document.createElement('div');
  box.className = 'feature-chip';
  box.dir = 'rtl';
  box.style.cssText = 'position:fixed;top:52px;left:50%;transform:translateX(-50%);opacity:.85';
  box.hidden = true;
  game.hud.appendChild(box);
  let shown = null, wait = 0;
  return {
    update(delta) {
      if ((wait -= delta) > 0) return;
      wait = 0.4;
      const p = where(game.player);
      const i = LINES.findIndex((line) => Math.abs(p.x - line) < 11), j = LINES.findIndex((line) => Math.abs(p.z - line) < 11);
      const name = [i >= 0 ? NAMES.x[i] : null, j >= 0 ? NAMES.z[j] : null].filter(Boolean).join(' × ');
      if (name === shown) return;
      box.textContent = shown = name;
      box.hidden = !name;
    }
  };
}
