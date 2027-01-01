// Small helpers shared by features.
export const fa = (n) => Math.round(n).toLocaleString('fa-IR');
export const where = (player) => (player.isDriving ? player.inVehicle.group.position : player.position);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Ignore teleports and fast-travel jumps when tracking walking or driving distance.
export function trackedMovementDistance(x, z, previousX, previousZ, maxDistance = 3) {
  const moved = Math.hypot(x - previousX, z - previousZ);
  return Number.isFinite(moved) && moved < maxDistance ? moved : 0;
}

export function trackedModeDistance(mode, previousMode, x, z, previousX, previousZ) {
  return mode === previousMode ? trackedMovementDistance(x, z, previousX, previousZ) : 0;
}

// Read numeric save data defensively so old or malformed values cannot poison counters.
export function savedNumber(save, key, fallback = 0, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const value = Number(save.get(key, fallback));
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

// A centred panel that a key opens; text only, never innerHTML.
export function panel(game) {
  const box = document.createElement('div');
  box.dir = 'rtl';
  box.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:300px;max-height:70vh;overflow:hidden;padding:16px 20px;border-radius:16px;background:#101923ee;color:#fff;font-size:13px;line-height:2;border:1px solid #ffffff2f;white-space:pre-line';
  box.hidden = true;
  game.hud.appendChild(box);
  return box;
}

// Counts something towards a goal once, saves it and announces the badge.
export function badge(game, key, goal, title) {
  const target = Number(goal);
  if (!Number.isFinite(target) || target <= 0) return () => {};
  let value = savedNumber(game.save, key, 0, 0, target);
  let saved = value;
  return (amount) => {
    const increment = Number(amount);
    if (!Number.isFinite(increment) || increment <= 0 || value >= target) return;
    value = Math.min(target, value + increment);
    if (value >= target) game.toast('🏅 نشان تازه: ' + title);
    if (value >= target || value - saved >= target / 50) game.save.set(key, (saved = value));
  };
}

// How far the player walked on foot since the last call; teleports are ignored.
export function walker(player) {
  let x = null, z = null;
  return () => {
    if (player.isDriving) { x = null; return 0; }
    const moved = x === null ? 0 : trackedMovementDistance(player.position.x, player.position.z, x, z);
    x = player.position.x;
    z = player.position.z;
    return moved < 3 ? moved : 0;
  };
}
