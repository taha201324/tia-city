// Flower planters with small coloured blossoms along city sidewalks.
import { reserved } from './kit.js';

export function create({ THREE, group, city, random }) {
  const ROAD_LINES = [-140, -70, 0, 70, 140];
  const ROAD_HALF = 7;
  const SIDEWALK_CENTER = 8.7;
  const CITY_HALF = 210;
  const SIDEWALK_TOP = 0.055;
  const EDGE_INSET = 3;
  const ROAD_CLEAR = ROAD_HALF + 0.5;
  // world.js keeps street props outside x,z in (76,134) around the TIA LAB tower.
  const LAB_MIN = 76;
  const LAB_MAX = 134;
  const MAX_PLANTERS = 220;
  const BLOSSOMS_PER_PLANTER = 3;

  const colliders = (city && city.colliders) || [];
  const BOX_COLORS = [0x9a5b3d, 0x86503a, 0x7d6a5a, 0x6f6256, 0xa36b46];
  const MOUND_COLORS = [0x3f5f3a, 0x4b6b3f, 0x566b3e, 0x38563b];
  const BLOOM_COLORS = [0xe86a8a, 0xf2b84b, 0xc76ad6, 0xf4efe0, 0xe8534a, 0x7f9fe8, 0xf08c4a, 0xef7fb2];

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

  const candidates = [];

  function clearOfRoad(cx, cz, r) {
    for (const line of ROAD_LINES) {
      if (Math.abs(cx - line) - r < ROAD_CLEAR) return false;
      if (Math.abs(cz - line) - r < ROAD_CLEAR) return false;
    }
    return true;
  }

  function clearOfLab(cx, cz, r) {
    return !(cx + r > LAB_MIN && cx - r < LAB_MAX && cz + r > LAB_MIN && cz - r < LAB_MAX);
  }

  function clearOfColliders(cx, cz, r) {
    for (const c of colliders) {
      // Lamps sit near the sidewalk centre line, so keep extra room around their posts and arms.
      const clearance = c.type === 'street-light' ? 1.0 : 0.55;
      if (cx + r > c.minX - clearance && cx - r < c.maxX + clearance
        && cz + r > c.minZ - clearance && cz - r < c.maxZ + clearance) return false;
    }
    return true;
  }

  function tryPlace(cx, cz, alongAxisX) {
    const length = 0.9 + random() * 0.5;
    const depth = 0.5 + random() * 0.15;
    const height = 0.36 + random() * 0.2;
    const yaw = (alongAxisX ? 0 : Math.PI / 2) + (random() - 0.5) * 0.26;
    const radius = Math.hypot(length, depth) / 2;
    const lateral = (random() - 0.5) * 0.4;
    const x = alongAxisX ? cx : cx + lateral;
    const z = alongAxisX ? cz + lateral : cz;
    if (!clearOfRoad(x, z, radius)) return;
    if (reserved(x, z)) return;
    if (!clearOfLab(x, z, radius)) return;
    if (!clearOfColliders(x, z, radius)) return;
    for (let i = 0; i < candidates.length; i++) {
      const other = candidates[i];
      const dx = x - other.x;
      const dz = z - other.z;
      const minDist = radius + other.radius + 0.8;
      if (dx * dx + dz * dz < minDist * minDist) return;
    }
    candidates.push({ x, z, yaw, length, depth, height, radius });
  }

  for (const line of ROAD_LINES) {
    for (const side of [-1, 1]) {
      for (const [start, end] of segments) {
        const a = start + EDGE_INSET;
        const b = end - EDGE_INSET;
        if (b - a < 2) continue;
        // Road running along z at x = line.
        for (let along = a + random() * 2; along <= b; along += 3 + random() * 2) {
          tryPlace(line + side * SIDEWALK_CENTER, along, false);
        }
        // Road running along x at z = line.
        for (let along = a + random() * 2; along <= b; along += 3 + random() * 2) {
          tryPlace(along, line + side * SIDEWALK_CENTER, true);
        }
      }
    }
  }

  // Spread the capped planters over the whole city instead of filling the first streets.
  if (candidates.length > MAX_PLANTERS) {
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const swap = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = swap;
    }
    candidates.length = MAX_PLANTERS;
  }

  const pick = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const boxes = [];
  const mounds = [];
  const blossoms = [];

  for (const p of candidates) {
    const topY = SIDEWALK_TOP + p.height;
    const boxColor = new THREE.Color(pick(BOX_COLORS)).multiplyScalar(0.92 + random() * 0.16);
    boxes.push({
      x: p.x, y: SIDEWALK_TOP + p.height / 2, z: p.z,
      sx: p.length, sy: p.height, sz: p.depth, ry: p.yaw, c: boxColor
    });

    const moundRx = p.length * (0.36 + random() * 0.06);
    const moundRy = 0.2 + random() * 0.1;
    const moundRz = p.depth * (0.4 + random() * 0.08);
    const moundY = topY + moundRy * 0.35;
    const moundColor = new THREE.Color(pick(MOUND_COLORS)).multiplyScalar(0.9 + random() * 0.2);
    mounds.push({
      x: p.x, y: moundY, z: p.z,
      sx: moundRx, sy: moundRy, sz: moundRz, ry: p.yaw, c: moundColor
    });

    const cos = Math.cos(p.yaw);
    const sin = Math.sin(p.yaw);
    for (let i = 0; i < BLOSSOMS_PER_PLANTER; i++) {
      const lx = (random() - 0.5) * p.length * 0.5;
      const lz = (random() - 0.5) * p.depth * 0.55;
      const bx = p.x + lx * cos + lz * sin;
      const bz = p.z - lx * sin + lz * cos;
      const s = 0.07 + random() * 0.07;
      const bloomColor = new THREE.Color(pick(BLOOM_COLORS)).multiplyScalar(0.92 + random() * 0.16);
      blossoms.push({
        x: bx, y: moundY + moundRy * (0.65 + random() * 0.3), z: bz,
        sx: s, sy: s * (0.75 + random() * 0.5), sz: s, ry: random() * Math.PI * 2,
        c: bloomColor
      });
    }
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();

  function instanced(geometry, material, list, castShadow) {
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
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  }

  const boxMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 });
  const moundMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const blossomMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 });

  instanced(new THREE.BoxGeometry(1, 1, 1), boxMaterial, boxes, true);
  instanced(new THREE.IcosahedronGeometry(1, 0), moundMaterial, mounds, false);
  instanced(new THREE.OctahedronGeometry(1, 0), blossomMaterial, blossoms, false);

  return {
    update() {}
  };
}
