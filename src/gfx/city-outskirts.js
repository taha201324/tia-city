// Landmarks beyond the city wall: a stadium, a control tower and a museum front.
import { instanced, lit, glow } from './kit.js';

export function create({ THREE, group }) {
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(34, 26, 14, 40, 1, true), lit(THREE, 0xb9c2cc, { side: THREE.DoubleSide }));
  bowl.position.set(-60, 7, -250);
  const lamps = [[-92, -282], [-28, -282], [-92, -218], [-28, -218]];
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), lit(THREE, 0x8d949c), [
    ...lamps.map(([x, z]) => ({ p: [x, 16, z], s: [1, 32, 1] })),
    { p: [260, 18, -40], s: [5, 36, 5] },
    { p: [60, 2, 250], s: [46, 4, 18] },
    ...[-18, -11, -4, 4, 11, 18].map((x) => ({ p: [60 + x, 9, 241], s: [2, 10, 2] })),
    { p: [60, 15, 246], s: [46, 2, 12] }
  ]);
  const flood = glow(THREE, 0xfdf6dc);
  instanced(THREE, group, new THREE.BoxGeometry(7, 3, 1), flood, lamps.map(([x, z]) => ({ p: [x, 33, z] })));
  const cabin = new THREE.Mesh(new THREE.CylinderGeometry(7, 4.5, 5, 10), glow(THREE, 0x6fb7d9));
  cabin.position.set(260, 38, -40);
  group.add(bowl, cabin);
  return {
    update(delta, { night }) { flood.color.setHex(night ? 0xfdf6dc : 0x6d7076); }
  };
}
