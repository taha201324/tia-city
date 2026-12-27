// Distant white airplanes crossing high in the sky with blinking red and white lights.
export function create({ THREE, group, random }) {
  const count = 2 + Math.floor(random() * 2);
  const BOUND_X = 900;
  const BLINK_PERIOD = 1.4;

  const planes = [];
  for (let i = 0; i < count; i++) {
    const dir = random() < 0.5 ? 1 : -1;
    planes.push({
      x: (random() * 2 - 1) * BOUND_X,
      y: 620 + random() * 160,
      z: -220 - random() * 280,
      dir,
      speed: 26 + random() * 26,
      scale: 1.3 + random() * 0.9,
      q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dir > 0 ? 0 : Math.PI)
    });
  }

  const wingGeo = new THREE.BoxGeometry(3, 0.35, 13);
  wingGeo.translate(0.8, 0.1, 0);
  const tailGeo = new THREE.BoxGeometry(2.2, 0.3, 5.2);
  tailGeo.translate(-4.4, 0.25, 0);
  const finGeo = new THREE.BoxGeometry(2.4, 2.6, 0.3);
  finGeo.translate(-4.3, 1.6, 0);

  const planeMat = new THREE.MeshStandardMaterial({
    color: 0xf2f5f8,
    roughness: 0.55,
    metalness: 0.15,
    emissive: 0x2a2f35,
    emissiveIntensity: 0.5,
    fog: false
  });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff2a1c, toneMapped: false, fog: false });
  const whiteLightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });
  const lightGeo = new THREE.SphereGeometry(1, 8, 6);

  const instanced = (geometry, material, n) => {
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };

  const body = instanced(new THREE.BoxGeometry(11, 1.6, 1.5), planeMat, count);
  const wings = instanced(wingGeo, planeMat, count);
  const tail = instanced(tailGeo, planeMat, count);
  const fin = instanced(finGeo, planeMat, count);
  const redLights = instanced(lightGeo, redMat, count);
  const whiteLights = instanced(lightGeo, whiteLightMat, count * 2);

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scaleVec = new THREE.Vector3();
  const identity = new THREE.Quaternion();

  const writeMatrices = () => {
    for (let i = 0; i < count; i++) {
      const p = planes[i];
      position.set(p.x, p.y, p.z);
      scaleVec.set(p.scale, p.scale, p.scale);
      matrix.compose(position, p.q, scaleVec);
      body.setMatrixAt(i, matrix);
      wings.setMatrixAt(i, matrix);
      tail.setMatrixAt(i, matrix);
      fin.setMatrixAt(i, matrix);

      const redSize = 2.6 + p.scale * 0.5;
      position.set(p.x + p.dir * -5.2 * p.scale, p.y + 3.1 * p.scale, p.z);
      scaleVec.set(redSize, redSize, redSize);
      matrix.compose(position, identity, scaleVec);
      redLights.setMatrixAt(i, matrix);

      const whiteSize = 2.2 + p.scale * 0.5;
      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? 1 : -1;
        position.set(
          p.x + p.dir * 0.8 * p.scale,
          p.y + 0.35 * p.scale,
          p.z + p.dir * side * 6.9 * p.scale
        );
        scaleVec.set(whiteSize, whiteSize, whiteSize);
        matrix.compose(position, identity, scaleVec);
        whiteLights.setMatrixAt(i * 2 + s, matrix);
      }
    }
    body.instanceMatrix.needsUpdate = true;
    wings.instanceMatrix.needsUpdate = true;
    tail.instanceMatrix.needsUpdate = true;
    fin.instanceMatrix.needsUpdate = true;
    redLights.instanceMatrix.needsUpdate = true;
    whiteLights.instanceMatrix.needsUpdate = true;
  };

  writeMatrices();
  redLights.visible = true;
  whiteLights.visible = false;

  return {
    update(delta, { elapsed } = {}) {
      const dt = Math.min(Math.max(delta || 0, 0), 0.25);
      for (let i = 0; i < count; i++) {
        const p = planes[i];
        p.x += p.dir * p.speed * dt;
        while (p.x > BOUND_X) p.x -= BOUND_X * 2;
        while (p.x < -BOUND_X) p.x += BOUND_X * 2;
      }
      writeMatrices();
      const phase = Math.floor((elapsed || 0) / BLINK_PERIOD) % 2;
      redLights.visible = phase === 0;
      whiteLights.visible = phase === 1;
    }
  };
}
