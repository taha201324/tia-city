// Yellow post boxes on the sidewalks.
import { instanced, lit, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const spots = sidewalk(city, random, 16, 0.8);
  instanced(THREE, group, new THREE.BoxGeometry(0.6, 0.8, 0.45), lit(THREE, 0xd9a400), spots.map((s) => ({ p: [s.x, 1.1, s.z], r: [0, s.yaw, 0] })));
  instanced(THREE, group, new THREE.CylinderGeometry(0.3, 0.3, 0.45, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), lit(THREE, 0xd9a400), spots.map((s) => ({ p: [s.x, 1.5, s.z], r: [0, s.yaw, 0] })));
  instanced(THREE, group, new THREE.CylinderGeometry(0.07, 0.07, 0.55, 8), lit(THREE, 0x3a3f45), spots.map((s) => ({ p: [s.x, 0.45, s.z] })));
  return {};
}
