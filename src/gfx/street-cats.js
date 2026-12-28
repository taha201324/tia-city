// Cats sitting on the sidewalks.
import { instanced, lit, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const cats = sidewalk(city, random, 14, 0.5);
  const fur = () => lit(THREE, 0xffffff);
  const tint = (i) => [0x3b3b3b, 0xd9873a, 0xcfc8bd][i % 3];
  instanced(THREE, group, new THREE.SphereGeometry(0.2, 8, 6), fur(), cats.map((s, i) => ({ p: [s.x, 0.4, s.z], s: [1, 1.1, 1.2], r: [0, s.yaw, 0], c: tint(i) })));
  instanced(THREE, group, new THREE.SphereGeometry(0.13, 8, 6), fur(), cats.map((s, i) => ({ p: [s.x + Math.sin(s.yaw) * 0.18, 0.68, s.z + Math.cos(s.yaw) * 0.18], c: tint(i) })));
  const ears = [];
  cats.forEach((s, i) => [-1, 1].forEach((side) => ears.push({ p: [s.x + Math.sin(s.yaw) * 0.18 + Math.cos(s.yaw) * side * 0.07, 0.82, s.z + Math.cos(s.yaw) * 0.18 - Math.sin(s.yaw) * side * 0.07], c: tint(i) })));
  instanced(THREE, group, new THREE.ConeGeometry(0.045, 0.1, 4), fur(), ears);
  instanced(THREE, group, new THREE.CylinderGeometry(0.03, 0.04, 0.4, 5), fur(), cats.map((s, i) => ({ p: [s.x - Math.sin(s.yaw) * 0.26, 0.48, s.z - Math.cos(s.yaw) * 0.26], r: [-0.5, s.yaw, 0], c: tint(i) })));
  return {};
}
