// Petals drifting from some trees in the morning.
import { instanced, glow, trees, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const homes = pick(random, trees(city), 16).map((t) => ({ x: t.x, y: 4.5, z: t.z }));
  const items = [];
  for (const home of homes) for (let i = 0; i < 8; i++) items.push({ x: home.x, y: home.y, z: home.z, phase: random() * 40 });
  const mesh = instanced(THREE, group, new THREE.PlaneGeometry(0.1, 0.08), glow(THREE, 0xffc1d9, { side: THREE.DoubleSide }), items.map((b) => ({ p: [b.x, b.y, b.z] })));
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  return {
    update(delta, { night, hour, weather, elapsed }) {
      mesh.visible = hour > 6 && hour < 11 && weather !== 'rain' && weather !== 'snow';
      if (!mesh.visible) return;
      for (let i = 0; i < items.length; i++) {
        const b = items[i], t = elapsed + b.phase;
        const fall = (t * 0.45) % 4.3;
        dummy.position.set(b.x + Math.sin(t) * 1.2, b.y - fall, b.z + Math.cos(t * 0.8) * 1.2);
        dummy.rotation.set(t * 1.7, t, t * 0.6);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
