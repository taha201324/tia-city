// Planter beds with shrubs on some roofs.
import { instanced, lit, buildings, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const beds = [], shrubs = [];
  for (const roof of pick(random, buildings(city), 24)) {
    const x = roof.minX + 2.2, z = roof.minZ + 2.2;
    if (roof.maxX - roof.minX < 6 || roof.maxZ - roof.minZ < 6) continue;
    beds.push({ p: [x, roof.height + 0.2, z], s: [2.4, 0.4, 2.4] });
    for (let i = 0; i < 6; i++) shrubs.push({ p: [x - 0.8 + random() * 1.6, roof.height + 0.65, z - 0.8 + random() * 1.6], s: 0.35 + random() * 0.4, c: random() < 0.5 ? 0x3f7d3a : 0x68a346 });
  }
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), lit(THREE, 0x6b4a36), beds);
  instanced(THREE, group, new THREE.IcosahedronGeometry(0.8, 0), lit(THREE, 0xffffff), shrubs);
  return {};
}
