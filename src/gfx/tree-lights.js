// Warm string lights around tree trunks at night.
import { instanced, glow, trees, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const bulbs = [];
  for (const tree of pick(random, trees(city), 45)) for (let i = 0; i < 22; i++) {
    const a = i * 1.1, y = 0.5 + i * 0.1;
    bulbs.push({ p: [tree.x + Math.cos(a) * 0.4, y, tree.z + Math.sin(a) * 0.4], c: i % 3 ? 0xffd27a : 0xfff0c0 });
  }
  const mesh = instanced(THREE, group, new THREE.OctahedronGeometry(0.055), glow(THREE, 0xffffff), bulbs);
  return {
    update(delta, { night }) { mesh.visible = night; }
  };
}
