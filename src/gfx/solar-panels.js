// Tilted solar panels on wide roofs.
import { instanced, lit, buildings, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const panels = [];
  for (const roof of pick(random, buildings(city), 26)) {
    if (roof.maxX - roof.minX < 9 || roof.maxZ - roof.minZ < 7) continue;
    for (let i = 0; i < 4; i++) panels.push({ p: [roof.maxX - 2 - i * 1.7, roof.height + 0.55, roof.maxZ - 2.2], r: [0.45, 0, 0] });
  }
  instanced(THREE, group, new THREE.BoxGeometry(1.4, 0.08, 2), lit(THREE, 0x1d3a6b, { metalness: 0.7, roughness: 0.25 }), panels);
  return {};
}
