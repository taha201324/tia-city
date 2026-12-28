// Thin mist around the parks at dawn.
import { instanced, glow, trees, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const puffs = pick(random, trees(city), 40).map((t) => ({ p: [t.x, 0.55, t.z], s: [3 + random() * 3, 0.35, 3 + random() * 3] }));
  const material = glow(THREE, 0xe6eef5, { transparent: true, opacity: 0.1, depthWrite: false });
  const mist = instanced(THREE, group, new THREE.SphereGeometry(1, 10, 6), material, puffs);
  return {
    update(delta, { hour }) { mist.visible = hour > 4.5 && hour < 8; }
  };
}
