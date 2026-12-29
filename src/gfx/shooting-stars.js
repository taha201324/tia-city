// An occasional shooting star on clear nights.
import { glow } from './kit.js';

export function create({ THREE, group, camera, random }) {
  const streak = new THREE.Mesh(new THREE.BoxGeometry(14, 0.25, 0.25), glow(THREE, 0xeaf4ff, { fog: false, transparent: true }));
  streak.visible = false;
  group.add(streak);
  let wait = 8, age = 9;
  return {
    update(delta, { night, weather, camera: active = camera }) {
      if (!night || weather !== 'clear') { streak.visible = false; return; }
      if ((wait -= delta) <= 0) {
        wait = 12 + random() * 25;
        age = 0;
        streak.position.set(active.position.x - 150 + random() * 300, 170 + random() * 60, active.position.z - 220);
        streak.rotation.z = -0.35 - random() * 0.3;
      }
      age += delta;
      streak.visible = age < 0.9;
      if (!streak.visible) return;
      streak.translateX(delta * 130);
      streak.material.opacity = 1 - age / 0.9;
    }
  };
}
