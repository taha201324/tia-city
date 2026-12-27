// Water tanks, air-conditioning units and blinking aviation lights on building roofs.
export function create({ THREE, group, city, random }) {
  const roofs = city.colliders.filter((c) => c.type === 'building' && c.height);
  const units = [], tanks = [], beacons = [];
  for (const roof of roofs) {
    const w = roof.maxX - roof.minX - 2.4;
    const d = roof.maxZ - roof.minZ - 2.4;
    if (w < 2 || d < 2) continue;
    const spot = () => [roof.minX + 1.2 + random() * w, roof.maxZ - 1.2 - random() * d];
    for (let i = 0; i < 2; i++) {
      const [x, z] = spot();
      units.push([x, roof.height + 0.4, z, 1 + random(), 0.8, 0.9 + random() * 0.6]);
    }
    if (random() < 0.45) {
      const [x, z] = spot();
      tanks.push([x, roof.height + 1.3, z, 1.8, 2.6, 1.8]);
    }
    if (roof.height > 36) beacons.push([(roof.minX + roof.maxX) / 2, roof.height + 2.4, (roof.minZ + roof.maxZ) / 2, 0.45, 0.45, 0.45]);
  }
  const matrix = new THREE.Matrix4();
  const instanced = (geometry, material, list) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach(([x, y, z, sx, sy, sz], i) => mesh.setMatrixAt(i, matrix.makeScale(sx, sy, sz).setPosition(x, y, z)));
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };
  instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xaab0b4, roughness: 0.6, metalness: 0.4 }), units);
  instanced(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), new THREE.MeshStandardMaterial({ color: 0x7a6152, roughness: 0.85 }), tanks);
  const light = new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false });
  instanced(new THREE.SphereGeometry(0.5, 8, 6), light, beacons);
  return {
    update(delta, { night, elapsed }) {
      light.color.setHex(night && elapsed % 2 < 1 ? 0xff3b30 : 0x3a1210);
    }
  };
}
