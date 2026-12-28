// Strings of paper lanterns that light up in the evening.
import { instanced, lit, glow, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const lanterns = [], wires = [];
  for (const spot of sidewalk(city, random, 12, 0.3)) {
    const dx = Math.cos(spot.yaw), dz = -Math.sin(spot.yaw);
    wires.push({ p: [spot.x, 3.75, spot.z], r: [0, spot.yaw, 0], s: [6, 0.02, 0.02] });
    for (let i = -3; i <= 3; i++) lanterns.push({ p: [spot.x + dx * i, 3.55 - (1 - (i / 3) ** 2) * 0.25, spot.z + dz * i], c: i % 2 ? 0xffb347 : 0xff6b6b });
  }
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), lit(THREE, 0x30343a), wires);
  const material = glow(THREE, 0xffffff);
  instanced(THREE, group, new THREE.SphereGeometry(0.15, 8, 6), material, lanterns);
  return {
    update(delta, { night }) { material.color.setScalar(night ? 1 : 0.45); }
  };
}
