// North-up minimap: roads, traffic, player arrow and mission target. N hides it.
const ROADS = [-140, -70, 0, 70, 140];

export function create(game) {
  const { player, life, hud, shared } = game;
  const size = 170;
  const scale = size / 180; // shows 180 m around the player
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.style.cssText = `position:fixed;left:24px;bottom:24px;width:${size}px;height:${size}px;border-radius:50%;border:2px solid #ffffff33;background:#101923cc;pointer-events:none`;
  hud.appendChild(canvas);
  const context = canvas.getContext('2d');
  game.onKey('KeyN', () => { canvas.hidden = !canvas.hidden; });
  let wait = 0;

  return {
    update(delta) {
      wait -= delta;
      if (wait > 0 || canvas.hidden) return;
      wait = 0.1;
      const me = player.isDriving ? player.inVehicle.group.position : player.position;
      const px = (x) => size / 2 + (x - me.x) * scale;
      const pz = (z) => size / 2 + (z - me.z) * scale;
      context.clearRect(0, 0, size, size);
      context.fillStyle = '#4a5662';
      for (const line of ROADS) {
        context.fillRect(px(line - 7), 0, 14 * scale, size);
        context.fillRect(0, pz(line - 7), size, 14 * scale);
      }
      context.fillStyle = '#ffd27a';
      for (const car of life.vehicles) {
        if (car.active) context.fillRect(px(car.group.position.x) - 2, pz(car.group.position.z) - 2, 4, 4);
      }
      if (shared.target) {
        const clamp = (v) => Math.min(size - 16, Math.max(16, v));
        context.fillStyle = '#b79cff';
        context.beginPath();
        context.arc(clamp(px(shared.target.x)), clamp(pz(shared.target.z)), 6, 0, Math.PI * 2);
        context.fill();
      }
      context.save();
      context.translate(size / 2, size / 2);
      // yaw 0 looks towards -z, which is up on the map
      context.rotate(-(player.isDriving ? player.inVehicle.group.rotation.y + Math.PI : player.yaw));
      context.fillStyle = '#5dffa0';
      context.beginPath();
      context.moveTo(0, -8);
      context.lineTo(5, 6);
      context.lineTo(-5, 6);
      context.fill();
      context.restore();
    }
  };
}
