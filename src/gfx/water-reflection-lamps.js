// Short light streaks on the wet road beside the lamps, in rain at night.
import { instanced, glow } from './kit.js';

export function create({ THREE, group, city }) {
  const items = city.colliders.filter((c) => c.type === 'street-light').map((c) => {
    const x = (c.minX + c.maxX) / 2, z = (c.minZ + c.maxZ) / 2;
    // towards the nearest road line (roads are every 70 m)
    const dx = Math.round(x / 70) * 70 - x, dz = Math.round(z / 70) * 70 - z;
    const alongX = Math.abs(dx) < Math.abs(dz);
    return { p: [x + (alongX ? Math.sign(dx) * 3.6 : 0), 0.045, z + (alongX ? 0 : Math.sign(dz) * 3.6)], s: alongX ? [3.2, 0.005, 0.35] : [0.35, 0.005, 3.2] };
  });
  const material = glow(THREE, 0xffc978, { transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = instanced(THREE, group, new THREE.BoxGeometry(1, 1, 1), material, items);
  return {
    update(delta, { night, weather }) { mesh.visible = night && weather === 'rain'; }
  };
}
