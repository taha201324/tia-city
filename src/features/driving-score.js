// Rises while driving calmly (under 60 km/h), drops on sudden stops; shown only in a car.
import { fa, savedNumber } from './kit.js';

export function create(game) {
  const { player, save } = game;
  const box = game.chip();
  box.hidden = true;
  let score = savedNumber(save, 'drive-score', 50, 0, 100), last = null, speed = 0, time = 0;
  return {
    update(delta) {
      if (!player.isDriving) {
        if (last) save.set('drive-score', Math.round(score));
        box.hidden = true;
        last = null;
        return;
      }
      const p = player.inVehicle.group.position;
      if (!last) { last = { x: p.x, z: p.z }; speed = time = 0; }
      time += delta;
      if (time < 0.5) return;
      const now = (Math.hypot(p.x - last.x, p.z - last.z) / time) * 3.6;
      if (speed - now > 30) score -= 8;
      else if (now > 5 && now < 60) score += time;
      else if (now >= 60) score -= time;
      score = Math.max(0, Math.min(100, score));
      speed = now;
      last.x = p.x;
      last.z = p.z;
      time = 0;
      box.hidden = false;
      box.textContent = `🚦 رانندگی آرام: ${fa(score)}`;
    }
  };
}
