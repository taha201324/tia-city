// Gentle smoke from a few roof chimneys.
import { instanced, lit, buildings, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const vents = pick(random, buildings(city), 12).map((b) => ({ x: b.maxX - 1.6, y: b.height, z: b.minZ + 1.6 }));
  instanced(THREE, group, new THREE.CylinderGeometry(0.3, 0.35, 1.4, 8), lit(THREE, 0x8a4b38), vents.map((v) => ({ p: [v.x, v.y + 0.7, v.z] })));
  const puffs = [];
  for (const v of vents) for (let i = 0; i < 6; i++) puffs.push({ x: v.x, y: v.y + 1.5, z: v.z, phase: i / 6 });
  const smoke = instanced(THREE, group, new THREE.IcosahedronGeometry(0.4, 1), lit(THREE, 0xd8dde2, { transparent: true, opacity: 0.35, depthWrite: false }), puffs.map((p) => ({ p: [p.x, p.y, p.z] })));
  smoke.frustumCulled = false;
  const m = new THREE.Matrix4();
  return {
    update(delta, { elapsed }) {
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i], t = (elapsed * 0.16 + p.phase) % 1, s = 0.5 + t * 1.8;
        smoke.setMatrixAt(i, m.makeScale(s, s, s).setPosition(p.x + t * 2.5, p.y + t * 4, p.z + t));
      }
      smoke.instanceMatrix.needsUpdate = true;
    }
  };
}
