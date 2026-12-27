// Thin antenna masts and satellite dishes on some building roofs.
export function create({ THREE, group, city, random }) {
  const inLab = (c) => c.maxX > 82 && c.minX < 128 && c.maxZ > 82 && c.minZ < 128;
  const roofs = city.colliders.filter((c) => c.type === 'building' && c.height && !inLab(c));
  const masts = [], bars = [], bowls = [], mounts = [];
  const MAX_MASTS = 240;
  const MAX_DISHES = 48;

  for (const roof of roofs) {
    const minX = roof.minX + 1.0;
    const maxX = roof.maxX - 1.0;
    const minZ = roof.minZ + 1.0;
    const maxZ = roof.maxZ - 1.0;
    if (maxX - minX < 0.6 || maxZ - minZ < 0.6) continue;

    if (masts.length < MAX_MASTS && random() < 0.5) {
      const x = minX + random() * (maxX - minX);
      const z = minZ + random() * (maxZ - minZ);
      const h = 3.2 + random() * 4.2;
      const top = roof.height + h;
      masts.push([x, roof.height + h / 2, z, 1, h, 1, 0, 0, 0]);
      const count = random() < 0.5 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const len = 0.75 + random() * 0.75;
        bars.push([x, top - 0.35 - i * 0.55, z, len, 0.045, 0.045, 0, random() * Math.PI, 0]);
      }
      bars.push([x, top + 0.3, z, 0.04, 0.6, 0.04, 0, 0, 0]);
    }

    if (bowls.length < MAX_DISHES && random() < 0.14) {
      const x = minX + random() * (maxX - minX);
      const z = minZ + random() * (maxZ - minZ);
      const mh = 0.85 + random() * 0.65;
      mounts.push([x, roof.height + mh / 2, z, 1, mh, 1, 0, 0, 0]);
      const tilt = 0.55 + random() * 0.45;
      bowls.push([x, roof.height + mh + 0.14, z, 1, 0.6, 1, tilt, random() * Math.PI * 2, 0]);
    }
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();

  const instanced = (geometry, material, list) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach(([x, y, z, sx, sy, sz, rx, ry, rz], i) => {
      euler.set(rx, ry, rz);
      quaternion.setFromEuler(euler);
      position.set(x, y, z);
      scale.set(sx, sy, sz);
      mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  };

  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.55, metalness: 0.6 });
  const dishMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8dde0,
    roughness: 0.5,
    metalness: 0.3,
    side: THREE.DoubleSide
  });

  instanced(new THREE.CylinderGeometry(0.045, 0.07, 1, 5), metal, masts);
  instanced(new THREE.BoxGeometry(1, 1, 1), metal, bars);
  instanced(new THREE.SphereGeometry(0.45, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.45), dishMaterial, bowls);
  instanced(new THREE.CylinderGeometry(0.06, 0.085, 1, 5), metal, mounts);

  return {};
}
