// Sweeping night beams at the edge of the city.
import { glow } from './kit.js';

export function create({ THREE, group, city, random }) {
  const beam = new THREE.ConeGeometry(7, 90, 16, 1, true).rotateX(Math.PI).translate(0, 45, 0);
  const material = glow(THREE, 0xbfd8ff, { transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const beams = [[-152, -152], [152, -152], [-152, 152]].map(([x, z]) => {
    const mesh = new THREE.Mesh(beam, material);
    mesh.position.set(x, 0, z);
    group.add(mesh);
    return mesh;
  });
  return {
    update(delta, { night, elapsed }) {
      for (let i = 0; i < beams.length; i++) {
        beams[i].visible = night;
        beams[i].rotation.set(Math.sin(elapsed * 0.23 + i * 2) * 0.45, 0, Math.cos(elapsed * 0.17 + i) * 0.45);
      }
    }
  };
}
