// Fruit carts with umbrellas on the sidewalks.
import { instanced, lit, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const spots = sidewalk(city, random, 10, 1.2);
  instanced(THREE, group, new THREE.BoxGeometry(1.6, 0.9, 0.8), lit(THREE, 0xffffff), spots.map((s, i) => ({ p: [s.x, 0.65, s.z], r: [0, s.yaw, 0], c: [0xb5533c, 0x3f7f5f, 0x44619d][i % 3] })));
  instanced(THREE, group, new THREE.ConeGeometry(1.3, 0.55, 8), lit(THREE, 0xffffff), spots.map((s, i) => ({ p: [s.x, 2.45, s.z], c: [0xf2c14e, 0xf25c54, 0xf7f3e3][i % 3] })));
  instanced(THREE, group, new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), lit(THREE, 0x555a60), spots.map((s) => ({ p: [s.x, 1.6, s.z] })));
  const goods = [];
  for (const s of spots) for (let i = -2; i <= 2; i++) goods.push({ p: [s.x + Math.cos(s.yaw) * i * 0.28, 1.19, s.z - Math.sin(s.yaw) * i * 0.28], c: [0xff8c42, 0x7ac74f, 0xd7263d][Math.floor(random() * 3)] });
  instanced(THREE, group, new THREE.SphereGeometry(0.12, 6, 5), lit(THREE, 0xffffff), goods);
  return {};
}
