// Original Persian district names with a short banner on entering one.
import { where } from './kit.js';

export const districtAt = (x, z) => [['محله نیلوفر', 'محله باغ‌شهر'], ['محله سپیدار', 'محله دانش']][x < 0 ? 0 : 1][z < 0 ? 0 : 1];

export function create(game) {
  const banner = document.createElement('div');
  banner.dir = 'rtl';
  banner.style.cssText = 'position:fixed;top:30%;left:50%;transform:translateX(-50%);font-size:34px;font-weight:bold;color:#fff;text-shadow:0 2px 12px #000;pointer-events:none';
  banner.hidden = true;
  game.hud.appendChild(banner);
  let current = null, age = 0, wait = 0;
  return {
    update(delta) {
      if (!banner.hidden && (age += delta) > 2.5) banner.hidden = true;
      if ((wait -= delta) > 0) return;
      wait = 0.5;
      const p = where(game.player);
      const name = districtAt(p.x, p.z);
      if (name === current) return;
      if (current !== null) {
        banner.textContent = name;
        banner.hidden = false;
        age = 0;
      }
      current = name;
    }
  };
}
