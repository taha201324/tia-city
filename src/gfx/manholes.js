// Round manhole covers and rectangular drain grates lying flat on the road near the kerbs.
export function create({ THREE, group, city, random }) {
  const ROAD_LINES = [-140, -70, 0, 70, 140];
  const ROAD_HALF = 7;
  const CITY_HALF = 210;
  const EDGE_INSET = 3.6;
  // world.js keeps street props outside x,z in (76,134) around the TIA LAB tower.
  const LAB_MIN = 76;
  const LAB_MAX = 134;
  const MAX_COVERS = 120;
  const MAX_GRATES = 80;
  const GRATE_BARS = 5;

  const COVER_Y = 0.05;
  const RING_Y = 0.044;
  const FRAME_Y = 0.044;
  const BAR_Y = 0.054;

  // Cut the roads into the same non-intersection segments used by world.js.
  const edges = [-CITY_HALF];
  for (const line of ROAD_LINES) edges.push(line - ROAD_HALF, line + ROAD_HALF);
  edges.push(CITY_HALF);
  const segments = [];
  for (let i = 0; i < edges.length; i += 2) {
    const start = edges[i];
    const end = edges[i + 1];
    if (end - start > EDGE_INSET * 2 + 1) segments.push([start, end]);
  }

  const coverCandidates = [];
  const grateCandidates = [];
  const placed = [];

  function clearOfLab(x, z, r) {
    return !(x + r > LAB_MIN && x - r < LAB_MAX && z + r > LAB_MIN && z - r < LAB_MAX);
  }

  function clearOfPlaced(x, z, r) {
    for (let i = 0; i < placed.length; i++) {
      const other = placed[i];
      const dx = x - other.x;
      const dz = z - other.z;
      const minDist = r + other.r + 0.9;
      if (dx * dx + dz * dz < minDist * minDist) return false;
    }
    return true;
  }

  function tryPlace(line, side, along, alongAxisX) {
    const isCover = random() < 0.58;
    // Both sit near the kerb, roughly 5.2-6.4 from the road centreline.
    const lateral = isCover
      ? 5.3 + random() * 1.0
      : 5.75 + random() * 0.65;
    const x = alongAxisX ? along : line + side * lateral;
    const z = alongAxisX ? line + side * lateral : along;

    if (isCover) {
      const diameter = 0.84 + random() * 0.26;
      const radius = diameter * 0.54;
      if (!clearOfLab(x, z, radius) || !clearOfPlaced(x, z, radius)) return;
      coverCandidates.push({
        x, z, diameter,
        yaw: random() * Math.PI * 2
      });
      placed.push({ x, z, r: radius });
    } else {
      const width = 0.42 + random() * 0.12;
      const length = 0.86 + random() * 0.32;
      const radius = Math.hypot(width, length) / 2;
      if (!clearOfLab(x, z, radius) || !clearOfPlaced(x, z, radius)) return;
      const baseYaw = alongAxisX ? Math.PI / 2 : 0;
      grateCandidates.push({
        x, z, width, length,
        yaw: baseYaw + (random() - 0.5) * 0.06
      });
      placed.push({ x, z, r: radius });
    }
  }

  for (const line of ROAD_LINES) {
    for (const side of [-1, 1]) {
      for (const [start, end] of segments) {
        const a = start + EDGE_INSET;
        const b = end - EDGE_INSET;
        if (b - a < 2) continue;
        // Road running along z at x = line.
        for (let along = a + random() * 5; along <= b; along += 9 + random() * 11) {
          tryPlace(line, side, along, false);
        }
        // Road running along x at z = line.
        for (let along = a + random() * 5; along <= b; along += 9 + random() * 11) {
          tryPlace(line, side, along, true);
        }
      }
    }
  }

  // Spread the capped covers and grates over the whole city instead of filling the first streets.
  function capShuffled(list, max) {
    if (list.length <= max) return list;
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const swap = list[i];
      list[i] = list[j];
      list[j] = swap;
    }
    list.length = max;
    return list;
  }
  const covers = capShuffled(coverCandidates, MAX_COVERS);
  const grates = capShuffled(grateCandidates, MAX_GRATES);

  const COVER_COLORS = [0x4b4f52, 0x3f4346, 0x565a5d, 0x44403b, 0x50565a];
  const RING_COLORS = [0x26292b, 0x2c3032, 0x222426, 0x2f3133];
  const GRATE_COLORS = [0x34383b, 0x2d3134, 0x3b3f42, 0x30353a];
  const BAR_COLORS = [0x5a6064, 0x4e5458, 0x666c70, 0x53595d];
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const tone = (hex) => new THREE.Color(hex).multiplyScalar(0.9 + random() * 0.2);

  const coverRings = [];
  const coverDiscs = [];
  for (const c of covers) {
    const outerD = c.diameter * 1.08;
    coverRings.push({
      x: c.x, y: RING_Y, z: c.z,
      sx: outerD, sy: 0.018, sz: outerD, ry: c.yaw,
      c: tone(pick(RING_COLORS))
    });
    const discD = c.diameter * 0.84;
    coverDiscs.push({
      x: c.x, y: COVER_Y, z: c.z,
      sx: discD, sy: 0.026, sz: discD, ry: c.yaw,
      c: tone(pick(COVER_COLORS))
    });
  }

  const grateFrames = [];
  const grateBars = [];
  for (const g of grates) {
    grateFrames.push({
      x: g.x, y: FRAME_Y, z: g.z,
      sx: g.width, sy: 0.016, sz: g.length, ry: g.yaw,
      c: tone(pick(GRATE_COLORS))
    });
    const cos = Math.cos(g.yaw);
    const sin = Math.sin(g.yaw);
    const barWidth = g.width * 0.12;
    const barLength = g.length * 0.86;
    const barColor = tone(pick(BAR_COLORS));
    for (let i = 0; i < GRATE_BARS; i++) {
      const lx = (i / (GRATE_BARS - 1) - 0.5) * g.width * 0.72;
      grateBars.push({
        x: g.x + lx * cos, y: BAR_Y, z: g.z - lx * sin,
        sx: barWidth, sy: 0.012, sz: barLength, ry: g.yaw,
        c: barColor
      });
    }
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();

  function instanced(geometry, material, list) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      position.set(item.x, item.y, item.z);
      euler.set(0, item.ry, 0);
      quaternion.setFromEuler(euler);
      scale.set(item.sx, item.sy, item.sz);
      mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      mesh.setColorAt(i, item.c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  }

  const coverGeometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const ringMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.5 });
  const coverMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58, metalness: 0.62 });
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66, metalness: 0.5 });
  const barMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.66 });

  instanced(coverGeometry, ringMaterial, coverRings);
  instanced(coverGeometry, coverMaterial, coverDiscs);
  instanced(boxGeometry, frameMaterial, grateFrames);
  instanced(boxGeometry, barMaterial, grateBars);

  return {
    update() {}
  };
}
