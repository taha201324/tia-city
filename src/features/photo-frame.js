// Photo mode overlay: thin frame with district coordinates and in-game time in Persian RTL.
// Toggled with KeyI. Anchored top-right, avoiding mission box (top-left), minimap (bottom-left) and control panel (right).
// Performance: compute coordinates and time once per toggle, cache values, no per-frame allocations.
// Only use requestAnimationFrame for visibility changes.

const PERSIAN_NUMS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function toPersian(num) {
  return String(num).split('').map(d => PERSIAN_NUMS[d] || d).join('');
}

export function create(game) {
  const { player, hud, onKey } = game;
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 40;
  canvas.style.cssText = `position:fixed;top:96px;right:24px;width:${canvas.width}px;height:${canvas.height}px;border:2px solid #ffffff80;background:#00000080;pointer-events:none;`;
  hud.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  
  let visible = false;
  let cachedX = null;
  let cachedY = null;
  let cachedTime = null;
  let frameId = null;
  
  function updateContent() {
    const me = player.isDriving ? player.inVehicle.group.position : player.position;
    cachedX = toPersian(Math.round(me.x));
    cachedY = toPersian(Math.round(me.z));
    const now = new Date();
    const hours = toPersian(now.getHours().toString().padStart(2, '0'));
    const minutes = toPersian(now.getMinutes().toString().padStart(2, '0'));
    cachedTime = `${hours}:${minutes}`;
  }
  
  function render() {
    if (!visible) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.fillStyle = '#000000'; // black background
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff'; // white text
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.unicodeBidi = 'embed';
    ctx.fillText(`X: ${cachedX}, Y: ${cachedY}`, canvas.width - 8, canvas.height / 2 - 6);
    ctx.fillText(cachedTime, canvas.width - 8, canvas.height / 2 + 6);
    ctx.restore();
  }
  
  onKey('KeyI', () => {
    if (frameId) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    visible = !visible;
    if (visible) {
      updateContent();
      frameId = requestAnimationFrame(render);
    }
  });
  
  return {
    update(delta) {
      if (visible && !frameId) {
        frameId = requestAnimationFrame(render);
      }
    }
  };
}