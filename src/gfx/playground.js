// A small playground beside the park: slide, swings and a merry-go-round.
import { instanced, lit, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const spot = sidewalk(city, random, 1, 2.2)[0];
  if (!spot) return {};
  const { x, z } = spot;
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), lit(THREE, 0xffffff), [
    { p: [x - 1.6, 1.3, z], s: [0.1, 2.4, 0.1], c: 0x3a6ea5 }, { p: [x - 0.2, 1.3, z], s: [0.1, 2.4, 0.1], c: 0x3a6ea5 },
    { p: [x - 0.9, 2.5, z], s: [1.5, 0.1, 0.1], c: 0x3a6ea5 }, { p: [x - 0.9, 0.8, z], s: [0.5, 0.06, 0.25], c: 0xd1495b },
    { p: [x - 0.9, 1.65, z], s: [0.03, 1.7, 0.03], c: 0x444444 },
    { p: [x + 1.2, 1.0, z], s: [0.5, 0.08, 2], c: 0xedae49 }
  ]);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 16), lit(THREE, 0x00798c));
  wheel.position.set(x + 2.6, 0.45, z);
  group.add(wheel);
  return {
    update(delta) { wheel.rotation.y += delta * 0.8; }
  };
}
