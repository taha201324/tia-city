// A floating coin amount when money is earned.
import { fa, savedNumber } from './kit.js';

export function create(game) {
  let cash = savedNumber(game.save, 'cash', 0);
  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;top:40%;left:50%;transform:translateX(-50%);font-size:30px;font-weight:bold;color:#ffd54a;text-shadow:0 2px 8px #000;pointer-events:none';
  label.hidden = true;
  game.hud.appendChild(label);
  let age = 0;
  return {
    update(delta) {
      const now = savedNumber(game.save, 'cash', 0);
      if (now > cash) {
        label.textContent = `+${fa(now - cash)} سکه`;
        label.hidden = false;
        age = 0;
      }
      cash = now;
      if (label.hidden) return;
      age += delta;
      label.style.marginTop = -age * 50 + 'px';
      label.style.opacity = String(Math.max(0, 1 - age / 1.6));
      if (age > 1.6) label.hidden = true;
    }
  };
}
