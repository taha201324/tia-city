// A satellite crossing the clear night sky.
import { glow } from './kit.js';

export function create({ THREE, group, city, random }) {
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), glow(THREE, 0xeaf2ff, { fog: false }));
  group.add(dot);
  return {
    update(delta, { night, weather, elapsed }) {
      const t = (elapsed % 90) / 90;
      dot.visible = night && weather === 'clear';
      dot.position.set(-320 + t * 640, 190 + Math.sin(t * Math.PI) * 50, -140 + t * 120);
    }
  };
}
