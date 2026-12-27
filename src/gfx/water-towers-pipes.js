// Roof pipes and exhaust vents paired beside each other on tall buildings.
export function create({ THREE, group, city, random }) {
  const inLab = (c) => c.maxX > 82 && c.minX < 128 && c.maxZ > 82 && c.minZ < 128;
  const roofs = city.colliders.filter((c) => c.type === 'building' && c.height > 26 && !inLab(c));

  const pipes = [], fittings = [], vents = [], caps = [], bases = [];
  const MAX_ROOFS = 120;
  let used = 0;

  for (const roof of roofs) {
    if (used >= MAX_ROOFS) break;
    const minX = roof.minX + 1.2;
    const maxX = roof.maxX - 1.2;
    const minZ = roof.minZ + 1.2;
    const maxZ = roof.maxZ - 1.2;
    if (maxX - minX < 2.2 || maxZ - minZ < 2.2) continue;

    // Pick one spot near a roof edge.
    const side = Math.floor(random() * 4);
    const inward = 0.85 + random() * 0.9;
    let x, z;
    if (side === 0) {
      x = minX + inward;
      z = minZ + random() * (maxZ - minZ);
    } else if (side === 1) {
      x = maxX - inward;
      z = minZ + random() * (maxZ - minZ);
    } else if (side === 2) {
      z = minZ + inward;
      x = minX + random() * (maxX - minX);
    } else {
      z = maxZ - inward;
      x = minX + random() * (maxX - minX);
    }

    const r = 0.14 + random() * 0.08;
    const pH = 1.5 + random() * 1.5;
    const vr = r + 0.08 + random() * 0.07;
    const vH = 1.9 + random() * 2.4;
    const top = roof.height;

    // Vent sits directly beside the pipe, along the edge toward the roof interior.
    let vx = x, vz = z;
    if (side === 0 || side === 1) {
      const dir = z < (minZ + maxZ) / 2 ? 1 : -1;
      vz = Math.min(maxZ, Math.max(minZ, z + dir * (1.0 + random() * 0.9)));
    } else {
      const dir = x < (minX + maxX) / 2 ? 1 : -1;
      vx = Math.min(maxX, Math.max(minX, x + dir * (1.0 + random() * 0.9)));
    }
    const dx = vx - x;
    const dz = vz - z;
    const pairDist = Math.hypot(dx, dz);
    if (pairDist < 0.55) continue;
    const dirX = dx / pairDist;
    const dirZ = dz / pairDist;

    // Vertical pipe + horizontal manifold connecting to the vent side.
    pipes.push([x, top + pH / 2, z, r, pH, r, 0, 0, 0]);
    const horizontalX = Math.abs(dx) >= Math.abs(dz);
    pipes.push([
      (x + vx) / 2, top + 0.28 + r, (z + vz) / 2,
      r * 1.1, pairDist, r * 1.1,
      horizontalX ? 0 : Math.PI / 2, 0, horizontalX ? Math.PI / 2 : 0
    ]);

    // Elbow at the top, base flange and mid collar.
    const eLen = 0.35 + random() * 0.25;
    fittings.push([
      x + dirX * (eLen / 2), top + pH, z + dirZ * (eLen / 2),
      r * 0.95, eLen, r * 0.95,
      horizontalX ? 0 : Math.PI / 2, 0, horizontalX ? Math.PI / 2 : 0
    ]);
    fittings.push([x, top + 0.08, z, r * 2.4, 0.16, r * 2.4, 0, 0, 0]);
    fittings.push([x, top + pH * 0.5, z, r * 1.8, 0.12, r * 1.8, 0, 0, 0]);
    fittings.push([vx, top + vH + 0.04, vz, vr * 1.35, 0.12, vr * 1.35, 0, 0, 0]);

    // Exhaust vent stack and rain cap.
    vents.push([vx, top + vH / 2, vz, vr, vH, vr, 0, 0, 0]);
    caps.push([vx, top + vH + 0.26, vz, vr * 1.75, 0.34, vr * 1.75, 0, 0, 0]);

    // Low mounting bases under both the pipe and the vent.
    bases.push([x, top + 0.07, z, r * 3.0, 0.14, r * 3.0, 0, 0, 0]);
    bases.push([vx, top + 0.08, vz, vr * 2.8, 0.16, vr * 2.8, 0, 0, 0]);
    used++;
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

  const pipeMaterial = new THREE.MeshStandardMaterial({ color: 0x8d979e, roughness: 0.42, metalness: 0.75 });
  const fittingMaterial = new THREE.MeshStandardMaterial({ color: 0x6f7a81, roughness: 0.48, metalness: 0.7 });
  const ventMaterial = new THREE.MeshStandardMaterial({ color: 0x9aa2a6, roughness: 0.45, metalness: 0.68 });
  const capMaterial = new THREE.MeshStandardMaterial({ color: 0x555e64, roughness: 0.5, metalness: 0.72 });
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x666d70, roughness: 0.65, metalness: 0.5 });

  const pipeGeometry = new THREE.CylinderGeometry(1, 1, 1, 7);
  instanced(pipeGeometry, pipeMaterial, pipes);
  instanced(pipeGeometry, fittingMaterial, fittings);
  instanced(new THREE.CylinderGeometry(1, 1, 1, 8), ventMaterial, vents);
  instanced(new THREE.ConeGeometry(1, 1, 8), capMaterial, caps);
  instanced(new THREE.BoxGeometry(1, 1, 1), baseMaterial, bases);

  return {};
}
