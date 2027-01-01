// Records the kinds of vehicles seen up close (key Z).
import { fa, where, distance } from './kit.js';

export function isSpotableVehicle(vehicle) {
  return Boolean(vehicle?.type && vehicle.active !== false && !vehicle.driven && vehicle.group?.visible);
}

export function create(game) {
  const found = new Set(game.save.get('cars-seen', []));
  const box = game.chip();
  box.hidden = true;
  let wait = 0;
  game.onKey('KeyZ', () => { box.hidden = !box.hidden; wait = 0; });
  return {
    update(delta) {
      if ((wait -= delta) > 0) return;
      wait = 0.5;
      const p = where(game.player);
      let added = false;
      for (const vehicle of game.life.vehicles) {
        if (!isSpotableVehicle(vehicle) || distance(p, vehicle.group.position) > 8) continue;
        const key = vehicle.isBus ? 'bus' : vehicle.isMotorcycle ? 'motorcycle' : vehicle.type;
        if (found.has(key)) continue;
        found.add(key);
        added = true;
        game.toast('🚗 نوع تازه‌ای از وسیله دیدی');
      }
      if (added) game.save.set('cars-seen', [...found]);
      if (!box.hidden) box.textContent = `🚗 انواع دیده‌شده: ${fa(found.size)}`;
    }
  };
}
