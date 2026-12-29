// Tiny glints on the ground around the camera in rain at night.
export function create({ THREE, group, camera, random }) {
  const COUNT = 90;
  const positions = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) positions.set([(random() - 0.5) * 30, 0.06 + random() * 0.18, (random() - 0.5) * 30], i * 3);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xcfe6ff, size: 0.06, transparent: true, depthWrite: false });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  group.add(points);
  return {
    update(delta, { night, weather, elapsed, camera: active = camera }) {
      points.visible = night && weather === 'rain';
      if (!points.visible) return;
      points.position.set(Math.round(active.position.x), 0, Math.round(active.position.z));
      material.opacity = 0.35 + Math.abs(Math.sin(elapsed * 9)) * 0.5;
    }
  };
}
