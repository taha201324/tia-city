// Lane arrows painted before the crossroads.
import { instanced, lit } from './kit.js';

export function create({ THREE, group, city, random }) {
  const stems = [], tips = [];
  for (const x of [-70, 0, 70]) for (const z of [-70, 0, 70]) for (const dir of [-1, 1]) {
    stems.push({ p: [x + dir * 3.3, 0.04, z - dir * 13], s: [0.28, 0.01, 2.2] });
    tips.push({ p: [x + dir * 3.3, 0.05, z - dir * 11.4], r: [dir * Math.PI / 2, 0, 0] });
  }
  const paint = lit(THREE, 0xe8e8e0);
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), paint, stems);
  instanced(THREE, group, new THREE.ConeGeometry(0.55, 1.1, 3).scale(1, 1, 0.04), paint, tips);
  return {};
}
