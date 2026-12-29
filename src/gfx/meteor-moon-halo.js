// A faint wide ring around the moon on cloudy nights.
import { glow } from './kit.js';

export function create({ THREE, group, camera }) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(40, 46, 48), glow(THREE, 0xbcd0ff, { transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  group.add(ring);
  // the same offset the moon uses
  const offset = new THREE.Vector3(-118, 244, -151);
  return {
    update(delta, { night, weather, camera: active = camera }) {
      ring.visible = night && weather === 'cloudy';
      if (!ring.visible) return;
      ring.position.copy(active.position).add(offset);
      ring.lookAt(active.position);
    }
  };
}
