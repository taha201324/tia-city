// Compass strip at the top centre.
const NAMES = ['شمال', 'شمال‌شرق', 'شرق', 'جنوب‌شرق', 'جنوب', 'جنوب‌غرب', 'غرب', 'شمال‌غرب'];

export function create(game) {
  const { player, hud } = game;
  const box = document.createElement('div');
  box.className = 'feature-chip';
  box.dir = 'rtl';
  box.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);min-width:130px;text-align:center';
  hud.appendChild(box);
  let shown = -1;
  return {
    update() {
      const yaw = player.yaw; // the camera yaw, also while driving
      // north is -z; yaw turns counter-clockwise seen from above
      const degrees = ((Math.round((-yaw * 180) / Math.PI) % 360) + 360) % 360;
      if (degrees === shown) return;
      shown = degrees;
      box.textContent = `🧭 ${NAMES[Math.round(degrees / 45) % 8]} · ${degrees.toLocaleString('fa-IR')}°`;
    }
  };
}
