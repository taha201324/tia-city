// Small helpers shared by graphics modules. No game state lives here.
export function instanced(THREE, group, geometry, material, items, name) {
  // items: { p:[x,y,z], s?:[x,y,z] | number, r?:[x,y,z], c?:hex }
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
  mesh.count = items.length;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color();
  items.forEach((item, i) => {
    const scale = item.s ?? 1;
    if (typeof scale === 'number') s.setScalar(scale); else s.set(...scale);
    q.setFromEuler(e.set(...(item.r || [0, 0, 0])));
    mesh.setMatrixAt(i, m.compose(p.set(...item.p), q, s));
    if (item.c !== undefined) mesh.setColorAt(i, color.setHex(item.c));
  });
  mesh.computeBoundingSphere();
  if (name) mesh.name = name;
  group.add(mesh);
  return mesh;
}

export const lit = (THREE, color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
export const glow = (THREE, color, extra) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });

const LINES = [-140, -70, 0, 70, 140];
const inLab = (x, z) => x > 80 && x < 130 && z > 80 && z < 130;
const free = (city, x, z, clearance) => !city.colliders.some((c) =>
  x > c.minX - clearance && x < c.maxX + clearance && z > c.minZ - clearance && z < c.maxZ + clearance);

// Places the player must reach (start, missions, jobs, pickups): no props on top of them.
const KEEP_CLEAR = [[8.7, 24], [8.7, -30], [-8.7, -55], [-24, -8.7], [-8.7, 62], [61.3, 24], [24, 61.3], [-61.3, 30], [-30, -61.3],
  [105, 78.7], [8.7, 100], [-8.7, 118], [-105, -8.7], [105, -78.7], [-78.7, -105], [8.7, -12], [-8.7, 12], [61.3, -12], [8.7, -105],
  [-8.7, -35], [61.3, 80], [-8.7, -80], [8.7, 35], [-61.3, -35], [78.7, 35], [105, 61.3], [-61.3, 12], [8.7, 12]];
export const reserved = (x, z) => KEEP_CLEAR.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 4);

// Free spots on sidewalks, away from crossroads: { x, z, yaw } with yaw facing the road.
export function sidewalk(city, random, count, clearance = 0.9) {
  const spots = [];
  for (let tries = 0; tries < count * 40 && spots.length < count; tries++) {
    const line = LINES[Math.floor(random() * 5)];
    const side = random() < 0.5 ? -1 : 1;
    const along = -150 + random() * 300;
    if (LINES.some((other) => Math.abs(along - other) < 14)) continue;
    const across = line + side * (8.2 + random() * 1.4);
    const vertical = random() < 0.5;
    const x = vertical ? across : along, z = vertical ? along : across;
    if (inLab(x, z) || reserved(x, z) || !free(city, x, z, clearance) || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 4)) continue;
    spots.push({ x, z, yaw: vertical ? -side * Math.PI / 2 : side > 0 ? Math.PI : 0 });
  }
  return spots;
}

export const buildings = (city) => city.colliders.filter((c) => c.type === 'building' && c.height);
export const trees = (city) => city.colliders.filter((c) => c.type === 'tree')
  .map((c) => ({ x: (c.minX + c.maxX) / 2, z: (c.minZ + c.maxZ) / 2 }));
export const pick = (random, list, count) => {
  const rest = list.slice(), out = [];
  while (rest.length && out.length < count) out.push(rest.splice(Math.floor(random() * rest.length), 1)[0]);
  return out;
};
