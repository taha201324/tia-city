// Construction cranes beyond the city with blinking lamps.
import { instanced, lit, glow } from './kit.js';

export function create({ THREE, group, city, random }) {
  const spots = [[-230, -60], [-190, 210], [220, -180], [240, 130]];
  const steel = [], lamps = [];
  for (const [x, z] of spots) {
    const h = 55 + random() * 20;
    steel.push({ p: [x, h / 2, z], s: [1.4, h, 1.4] }, { p: [x + 11, h, z], s: [30, 1, 1] }, { p: [x - 6, h, z], s: [8, 2.2, 1.6] }, { p: [x + 20, h - 9, z], s: [0.15, 18, 0.15] });
    lamps.push({ p: [x, h + 1.4, z] }, { p: [x + 26, h + 1, z] });
  }
  instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), lit(THREE, 0xd99a1c), steel);
  const material = glow(THREE, 0xff3b30);
  instanced(THREE, group, new THREE.SphereGeometry(0.8, 8, 6), material, lamps);
  return {
    update(delta, { elapsed }) { material.color.setHex(elapsed % 1.6 < 0.8 ? 0xff3b30 : 0x45100c); }
  };
}
