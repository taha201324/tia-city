// Car speed, shown only while driving.
export function create(game) {
  const { player, hud } = game;
  const box = document.createElement('div');
  box.className = 'feature-chip';
  box.dir = 'rtl';
  box.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);font-size:20px';
  box.hidden = true;
  hud.appendChild(box);
  let last = null;
  let distance = 0;
  let time = 0;
  return {
    update(delta) {
      box.hidden = !player.isDriving;
      if (box.hidden) { last = null; return; }
      const p = player.inVehicle.group.position;
      if (last) distance += Math.hypot(p.x - last.x, p.z - last.z);
      else { last = { x: p.x, z: p.z }; distance = time = 0; box.textContent = '۰ کیلومتر بر ساعت'; }
      last.x = p.x;
      last.z = p.z;
      time += delta;
      if (time < 0.25) return;
      box.textContent = `${Math.round((distance / time) * 3.6).toLocaleString('fa-IR')} کیلومتر بر ساعت`;
      distance = time = 0;
    }
  };
}
