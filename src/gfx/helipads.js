// Painted landing pads on the tallest wide roofs.
import { instanced, lit, glow, buildings, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const roofs = buildings(city).filter((b) => b.height > 30 && b.maxX - b.minX >= 10 && b.maxZ - b.minZ >= 10);
  const pads = pick(random, roofs, 5).map((b) => ({ x: (b.minX + b.maxX) / 2, y: b.height + 0.12, z: (b.minZ + b.maxZ) / 2 }));
  instanced(THREE, group, new THREE.CylinderGeometry(4, 4, 0.2, 24), lit(THREE, 0x3a3f45), pads.map((p) => ({ p: [p.x, p.y, p.z] })));
  instanced(THREE, group, new THREE.TorusGeometry(3.3, 0.12, 6, 32), glow(THREE, 0xffd54a), pads.map((p) => ({ p: [p.x, p.y + 0.14, p.z], r: [Math.PI / 2, 0, 0] })));
  const bars = [];
  for (const p of pads) bars.push({ p: [p.x - 1, p.y + 0.16, p.z], s: [0.4, 0.05, 3] }, { p: [p.x + 1, p.y + 0.16, p.z], s: [0.4, 0.05, 3] }, { p: [p.x, p.y + 0.16, p.z], s: [2, 0.05, 0.4] });
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), glow(THREE, 0xf5f5f5), bars);
  return {};
}
