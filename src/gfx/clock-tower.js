// A small clock tower that shows the in-game time.
import { lit, glow, sidewalk } from './kit.js';

export function create({ THREE, group, city, random }) {
  const spot = sidewalk(city, random, 1, 1.6)[0];
  if (!spot) return {};
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7, 1.1), lit(THREE, 0x9a7b5f));
  body.position.set(spot.x, 3.5, spot.z);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.2, 4).rotateY(Math.PI / 4), lit(THREE, 0x3c5a73));
  roof.position.set(spot.x, 7.6, spot.z);
  const face = new THREE.Group();
  face.position.set(spot.x, 6, spot.z);
  face.rotation.y = spot.yaw;
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), glow(THREE, 0xfff4d6));
  dial.position.z = 0.57;
  const hand = (length, width) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, length, 0.02).translate(0, length / 2, 0), glow(THREE, 0x222222));
    mesh.position.z = 0.59;
    face.add(mesh);
    return mesh;
  };
  const hours = hand(0.25, 0.06), minutes = hand(0.38, 0.035);
  face.add(dial);
  group.add(body, roof, face);
  return {
    update(delta, { hour }) {
      hours.rotation.z = -(hour % 12) / 12 * Math.PI * 2;
      minutes.rotation.z = -(hour % 1) * Math.PI * 2;
    }
  };
}
