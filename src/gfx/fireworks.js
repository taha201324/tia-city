// Occasional fireworks over the city at night.

export function create({ THREE, group, city, random }) {
  const COUNT = 160;
  const positions = new Float32Array(COUNT * 3), velocity = new Float32Array(COUNT * 3);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ size: 1.4, transparent: true, depthWrite: false, toneMapped: false });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  group.add(points);
  const colors = [0xff5a5f, 0x3ddc84, 0xffc531, 0x4aa8ff, 0xc77dff];
  let wait = 6, age = 9;
  return {
    update(delta, { night, weather }) {
      if (!night || weather === 'rain') { points.visible = false; return; }
      wait -= delta;
      if (wait <= 0) {
        wait = 7 + random() * 14;
        age = 0;
        material.color.setHex(colors[Math.floor(random() * colors.length)]);
        const x = -90 + random() * 180, y = 55 + random() * 25, z = -90 + random() * 180;
        for (let i = 0; i < COUNT; i++) {
          const a = random() * Math.PI * 2, b = Math.acos(2 * random() - 1), v = 9 + random() * 5;
          positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
          velocity[i * 3] = Math.sin(b) * Math.cos(a) * v; velocity[i * 3 + 1] = Math.cos(b) * v; velocity[i * 3 + 2] = Math.sin(b) * Math.sin(a) * v;
        }
      }
      age += delta;
      points.visible = age < 2.2;
      if (!points.visible) return;
      const drag = Math.max(0, 1 - delta * 1.4);
      for (let i = 0; i < COUNT * 3; i++) {
        velocity[i] *= drag;
        if (i % 3 === 1) velocity[i] -= 5 * delta;
        positions[i] += velocity[i] * delta;
      }
      material.opacity = 1 - age / 2.2;
      geometry.attributes.position.needsUpdate = true;
    }
  };
}
