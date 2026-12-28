// Cafe tables, with umbrellas by day.
import { instanced, lit, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const spots = sidewalk(city, random, 12, 1.2);
  instanced(THREE, group, new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16), lit(THREE, 0xf1ede4), spots.map((s) => ({ p: [s.x, 0.95, s.z] })));
  instanced(THREE, group, new THREE.CylinderGeometry(0.04, 0.1, 0.75, 8), lit(THREE, 0x40454b), spots.map((s) => ({ p: [s.x, 0.57, s.z] })));
  const seats = [];
  for (const s of spots) for (const side of [-0.8, 0.8]) seats.push({ p: [s.x + Math.cos(s.yaw) * side, 0.45, s.z - Math.sin(s.yaw) * side] });
  instanced(THREE, group, new THREE.CylinderGeometry(0.24, 0.2, 0.5, 10), lit(THREE, 0x8c5a3c), seats);
  const shades = instanced(THREE, group, new THREE.ConeGeometry(1.15, 0.45, 10), lit(THREE, 0xffffff), spots.map((s, i) => ({ p: [s.x, 2.3, s.z], c: i % 2 ? 0x2a9d8f : 0xe76f51 })));
  return {
    update(delta, { night }) { shades.visible = !night; }
  };
}
