// Six scenic spots: stand still on one for three seconds to record it.
import { distance, fa } from './kit.js';

export const SPOTS = [{ x: 8.7, z: 105 }, { x: -61.3, z: 35 }, { x: 78.7, z: -105 }, { x: 35, z: -61.3 }, { x: -105, z: 61.3 }, { x: 105, z: 78.7 }];

export function normalizeScenicSpots(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(Number).filter((index) => Number.isInteger(index) && index >= 0 && index < SPOTS.length))];
}

export function isStationaryFrame(distanceMoved, delta, maxSpeed = 0.15) {
  return Number.isFinite(distanceMoved) && Number.isFinite(delta) && delta > 0
    && distanceMoved <= maxSpeed * delta;
}

export function create(game) {
  const { player, save, toast } = game;
  const storedSeen = save.get('scenic', []);
  const seen = new Set(normalizeScenicSpots(storedSeen));
  if (JSON.stringify([...seen]) !== JSON.stringify(storedSeen)) save.set('scenic', [...seen]);
  const box = game.chip();
  box.hidden = true;
  let still = 0, lx = 0, lz = 0;
  return {
    update(delta) {
      const p = player.position;
      const spot = player.isDriving ? -1 : SPOTS.findIndex((s, i) => !seen.has(i) && distance(p, s) < 3);
      still = spot >= 0 && isStationaryFrame(Math.hypot(p.x - lx, p.z - lz), delta) ? still + delta : 0;
      lx = p.x;
      lz = p.z;
      box.hidden = spot < 0;
      if (spot < 0) return;
      const text = `📸 بایست… ${fa(Math.max(0, 3 - still))}`;
      if (box.textContent !== text) box.textContent = text;
      if (still < 3) return;
      seen.add(spot);
      save.set('scenic', [...seen]);
      toast(`📸 منظره ثبت شد ${fa(seen.size)}/${fa(SPOTS.length)}`);
    }
  };
}
