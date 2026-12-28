// Kites flying over the central park on dry days.
import { instanced, glow } from './kit.js';

export function create({ THREE, group, city, random }) {
  const items = [];
  for (let i = 0; i < 7; i++) items.push({ x: -55 + random() * 110, y: 24 + random() * 14, z: -55 + random() * 110, phase: random() * 6, c: [0xff5a5f, 0x3ddc84, 0xffc531, 0x4aa8ff][i % 4] });
  const shape = new THREE.OctahedronGeometry(1).scale(0.9, 1.3, 0.08);
  const kites = instanced(THREE, group, shape, glow(THREE, 0xffffff), items.map((k) => ({ p: [k.x, k.y, k.z], c: k.c })));
  const dummy = new THREE.Object3D();
  return {
    update(delta, { night, weather, elapsed }) {
      kites.visible = !night && (weather === 'clear' || weather === 'cloudy');
      if (!kites.visible) return;
      for (let i = 0; i < items.length; i++) {
        const k = items[i];
        dummy.position.set(k.x + Math.sin(elapsed * 0.5 + k.phase) * 3, k.y + Math.sin(elapsed * 1.3 + k.phase) * 1.2, k.z);
        dummy.rotation.set(0, k.phase, Math.sin(elapsed + k.phase) * 0.25);
        dummy.updateMatrix();
        kites.setMatrixAt(i, dummy.matrix);
      }
      kites.instanceMatrix.needsUpdate = true;
    }
  };
}
