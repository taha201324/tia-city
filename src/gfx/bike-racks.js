// Bicycle racks with parked bicycles.
import { instanced, lit, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const racks = sidewalk(city, random, 14, 1.1);
  const wheels = [], frames = [], rails = [];
  for (const s of racks) {
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    for (const offset of [-0.5, 0.5]) {
      const bx = s.x + Math.cos(s.yaw) * offset, bz = s.z - Math.sin(s.yaw) * offset;
      for (const end of [-0.45, 0.45]) wheels.push({ p: [bx + fx * end, 0.52, bz + fz * end], r: [0, s.yaw + Math.PI / 2, 0] });
      frames.push({ p: [bx, 0.72, bz], r: [0, s.yaw, 0], s: [0.06, 0.06, 0.85], c: offset < 0 ? 0xc0392b : 0x2471a3 });
      frames.push({ p: [bx + fx * 0.4, 0.88, bz + fz * 0.4], s: [0.06, 0.4, 0.06], c: 0x222222 });
    }
    rails.push({ p: [s.x + fx * 0.75, 0.55, s.z + fz * 0.75], r: [0, s.yaw, 0], s: [1.8, 0.07, 0.07] });
  }
  instanced(THREE, group, new THREE.TorusGeometry(0.3, 0.035, 6, 16), lit(THREE, 0x1b1d20), wheels);
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), lit(THREE, 0xffffff), frames);
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), lit(THREE, 0x9aa3ab, { metalness: 0.6 }), rails);
  return {};
}
