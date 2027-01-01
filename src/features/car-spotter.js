// Records the kinds of vehicles seen up close (key Z).
import { fa, where, distance } from './kit.js';

const VEHICLE_KINDS = new Set(['sedan', 'hatch', 'van', 'truck', 'bus', 'motorcycle']);

export function isSpotableVehicle(vehicle) {
  return Boolean(vehicle?.type && vehicle.active !== false && !vehicle.driven && vehicle.group?.visible);
}

export function normalizeSeenVehicles(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((kind) => typeof kind === 'string' && VEHICLE_KINDS.has(kind)))];
}

export function vehicleKind(vehicle) {
  if (!isSpotableVehicle(vehicle)) return null;
  if (vehicle.isBus) return 'bus';
  if (vehicle.isMotorcycle) return 'motorcycle';
  const modelName = String(vehicle.modelName || '').toLowerCase();
  if (modelName.includes('motorcycle')) return 'motorcycle';
  if (modelName.includes('truck')) return 'truck';
  const kind = vehicle.baseType || vehicle.type;
  return VEHICLE_KINDS.has(kind) ? kind : null;
}

export function create(game) {
  const stored = game.save.get('cars-seen', []);
  const found = new Set(normalizeSeenVehicles(stored));
  if (JSON.stringify([...found]) !== JSON.stringify(stored)) game.save.set('cars-seen', [...found]);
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
        if (distance(p, vehicle.group.position) > 8) continue;
        const key = vehicleKind(vehicle);
        if (!key || found.has(key)) continue;
        found.add(key);
        added = true;
        game.toast('🚗 نوع تازه‌ای از وسیله دیدی');
      }
      if (added) game.save.set('cars-seen', [...found]);
      if (!box.hidden) box.textContent = `🚗 انواع دیده‌شده: ${fa(found.size)}`;
    }
  };
}
