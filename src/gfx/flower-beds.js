// Flower rings around the trees.
import { instanced, lit, trees, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const flowers = [], leaves = [];
  for (const tree of pick(random, trees(city), 60)) {
    leaves.push({ p: [tree.x, 0.24, tree.z], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 14; i++) {
      const a = random() * Math.PI * 2, r = 0.65 + random() * 0.45;
      flowers.push({ p: [tree.x + Math.cos(a) * r, 0.36, tree.z + Math.sin(a) * r], s: 0.7 + random() * 0.8, c: [0xff4d6d, 0xffd23f, 0xb388ff, 0xffffff][Math.floor(random() * 4)] });
    }
  }
  instanced(THREE, group, new THREE.TorusGeometry(0.9, 0.22, 5, 16), lit(THREE, 0x3f6b32), leaves);
  instanced(THREE, group, new THREE.OctahedronGeometry(0.09), lit(THREE, 0xffffff), flowers);
  return {};
}
