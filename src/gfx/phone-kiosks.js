// Glass information booths with a lit ceiling at night.
import { instanced, lit, glow, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const spots = sidewalk(city, random, 10, 1);
  instanced(THREE, group, new THREE.BoxGeometry(0.9, 2.2, 0.9), lit(THREE, 0x9fd3e8, { transparent: true, opacity: 0.3, roughness: 0.1 }), spots.map((s) => ({ p: [s.x, 1.3, s.z] })));
  instanced(THREE, group, new THREE.BoxGeometry(1.05, 0.18, 1.05), lit(THREE, 0x25506b), spots.map((s) => ({ p: [s.x, 2.5, s.z] })));
  const material = glow(THREE, 0xffffff);
  instanced(THREE, group, new THREE.BoxGeometry(0.7, 0.06, 0.7), material, spots.map((s) => ({ p: [s.x, 2.38, s.z] })));
  return {
    update(delta, { night }) { material.color.setHex(night ? 0xfff1c9 : 0x7d8a90); }
  };
}
