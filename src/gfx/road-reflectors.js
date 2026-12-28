// Small reflectors along the road edges that shine at night.
import { instanced, glow } from './kit.js';

export function create({ THREE, group, city, random }) {
  const items = [];
  for (const line of [-140, -70, 0, 70, 140]) for (let a = -150; a <= 150; a += 6) {
    if ([-140, -70, 0, 70, 140].some((o) => Math.abs(a - o) < 9)) continue;
    for (const side of [-6.6, 6.6]) items.push({ p: [line + side, 0.05, a] }, { p: [a, 0.05, line + side] });
  }
  const material = glow(THREE, 0x8a6a20);
  instanced(THREE, group, new THREE.BoxGeometry(0.14, 0.05, 0.14), material, items);
  return {
    update(delta, { night }) { material.color.setHex(night ? 0xffc14d : 0x6b5a33); }
  };
}
