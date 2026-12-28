// A small pond with ducks swimming in circles.
import { instanced, lit } from './kit.js';

export function create({ THREE, group, city, random }) {
  const spot = [[-35, 35], [35, -35], [-35, -35], [35, 35], [-20, 45]].find(([x, z]) => !city.colliders.some((c) => x > c.minX - 5 && x < c.maxX + 5 && z > c.minZ - 5 && z < c.maxZ + 5));
  if (!spot) return {};
  const pond = new THREE.Mesh(new THREE.CircleGeometry(4, 32).rotateX(-Math.PI / 2), lit(THREE, 0x2f6f9f, { roughness: 0.15, metalness: 0.4 }));
  pond.position.set(spot[0], 0.26, spot[1]);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4, 0.22, 6, 40).rotateX(Math.PI / 2), lit(THREE, 0x8d877c));
  rim.position.copy(pond.position);
  group.add(pond, rim);
  const ducks = [0, 1, 2, 3, 4];
  const bodies = instanced(THREE, group, new THREE.SphereGeometry(0.22, 8, 6).scale(1, 0.7, 1.4), lit(THREE, 0xf2e9c9), ducks.map(() => ({ p: [spot[0], 0.4, spot[1]] })));
  const heads = instanced(THREE, group, new THREE.SphereGeometry(0.11, 8, 6), lit(THREE, 0x2e7d4f), ducks.map(() => ({ p: [spot[0], 0.6, spot[1]] })));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return {
    update(delta, { elapsed }) {
      for (let i = 0; i < 5; i++) {
        const a = elapsed * 0.18 + i * 1.26, r = 1.4 + i * 0.4;
        const x = spot[0] + Math.cos(a) * r, z = spot[1] + Math.sin(a) * r, y = 0.38 + Math.sin(elapsed * 2 + i) * 0.02;
        q.setFromEuler(e.set(0, -a, 0));
        bodies.setMatrixAt(i, m.compose(p.set(x, y, z), q, one));
        heads.setMatrixAt(i, m.compose(p.set(x - Math.sin(a) * 0.28, y + 0.2, z + Math.cos(a) * 0.28), q, one));
      }
      bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    }
  };
}
