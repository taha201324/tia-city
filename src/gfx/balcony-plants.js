// Flower boxes on building fronts above head height.
import { instanced, lit, buildings, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const pots = [], greens = [];
  for (const b of pick(random, buildings(city), 40)) {
    for (let x = b.minX + 1.5; x < b.maxX - 1; x += 3.2) {
      if (random() < 0.5) continue;
      const y = 4.4 + Math.floor(random() * 2) * 3;
      if (y > b.height - 1) continue;
      pots.push({ p: [x, y, b.maxZ + 0.25], s: [1.2, 0.25, 0.4] });
      greens.push({ p: [x, y + 0.32, b.maxZ + 0.25], s: [1.5, 0.8, 0.9], c: random() < 0.3 ? 0xd9507a : 0x4c8c3f });
    }
  }
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), lit(THREE, 0xa0522d), pots);
  instanced(THREE, group, new THREE.IcosahedronGeometry(0.3, 0), lit(THREE, 0xffffff), greens);
  return {};
}
