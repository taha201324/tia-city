// Stand on the blue square to count passing cars for thirty seconds.
import { distance, fa, where } from './kit.js';

export const SPOT = { x: 8.7, z: -105 };

export function normalizeTrafficBest(value) {
  const best = Number(value);
  return Number.isFinite(best) ? Math.max(0, Math.floor(best)) : 0;
}

export function isPassingTrafficVehicle(vehicle) {
  return Boolean(vehicle && vehicle.active !== false && !vehicle.driven && !vehicle.parked
    && vehicle.speed > 0.2 && vehicle.group?.visible);
}

export function create(game) {
  const { THREE, scene, player, shared, life, toast, save } = game;
  const group = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ color: 0x4aa8ff }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(SPOT.x, 0.23, SPOT.z);
  group.add(pad);
  scene.add(group);
  shared.objects = { ...shared.objects, counter: group };
  const box = game.chip();
  box.hidden = true;
  const seen = new Set();
  let time = 0, done = false;
  let best = normalizeTrafficBest(save.get('traffic-best', 0));
  return {
    update(delta) {
      const on = !player.isDriving && distance(player.position, SPOT) < 1.5;
      if (!on) {
        box.hidden = true;
        time = 0;
        done = false;
        seen.clear();
        return;
      }
      if (done) return;
      time += delta;
      for (const v of life.vehicles) if (isPassingTrafficVehicle(v) && distance(where(player), v.group.position) < 14) seen.add(v);
      box.hidden = false;
      const text = `🚙 ${fa(seen.size)} خودرو · ${fa(Math.ceil(30 - time))} ثانیه`;
      if (box.textContent !== text) box.textContent = text;
      if (time < 30) return;
      done = true;
      const record = seen.size > best;
      if (record) save.set('traffic-best', (best = seen.size));
      toast(`شمارش تمام شد: ${fa(seen.size)} خودرو${record ? ' — رکورد تازه!' : ''}`);
    }
  };
}
