// Tall flag poles with original geometric flags waving near the city-centre crossroads.
const SIDEWALK_CENTER = 8.7;
const SIDEWALK_TOP = 0.2;
const LAB_MIN = 82;
const LAB_MAX = 128;
const MAX_POLES = 4;
const COLS = 6;
const ROWS = 2;
const CELL_OVERLAP_X = 1.07;
const CELL_OVERLAP_Y = 1.05;
const FLAG_START = 0.08;
const WAVE_K = 5.4;
const TAU = Math.PI * 2;
const EMPTY_STATE = {};

export function create({ THREE, group, city, random }) {
  const colliders = (city && city.colliders) || [];

  function clearOfColliders(x, z, r) {
    if (x + r > LAB_MIN && x - r < LAB_MAX && z + r > LAB_MIN && z - r < LAB_MAX) return false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const clearance = c.type === 'street-light' || c.type === 'traffic-light' ? 1.1 : 0.7;
      if (x + r > c.minX - clearance && x - r < c.maxX + clearance
        && z + r > c.minZ - clearance && z - r < c.maxZ + clearance) return false;
    }
    return true;
  }

  // Sidewalk corners of the central crossroads, stepping along the sidewalks if a corner is occupied.
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const strides = [0, 2.4, 4.8, 7.2, 10];
  const placed = [];
  for (let s = 0; s < corners.length; s++) {
    const sx = corners[s][0];
    const sz = corners[s][1];
    let found = null;
    for (let k = 0; k < strides.length && !found; k++) {
      const d = strides[k];
      const options = [
        [sx * SIDEWALK_CENTER, sz * (SIDEWALK_CENTER + d)],
        [sx * (SIDEWALK_CENTER + d), sz * SIDEWALK_CENTER]
      ];
      for (let o = 0; o < options.length; o++) {
        const x = options[o][0];
        const z = options[o][1];
        if (!clearOfColliders(x, z, 0.9)) continue;
        let ok = true;
        for (let j = 0; j < placed.length; j++) {
          const dx = x - placed[j].x;
          const dz = z - placed[j].z;
          if (dx * dx + dz * dz < 16) { ok = false; break; }
        }
        if (!ok) continue;
        found = { x, z, sx, sz };
        break;
      }
    }
    if (found) placed.push(found);
    if (placed.length >= MAX_POLES) break;
  }

  if (!placed.length) return { update() {} };

  const palettes = [
    [0x2e6f9e, 0xf2e8cf, 0xd95d4a],
    [0x3a7d5d, 0xf4d35e, 0x263238],
    [0x7a3e8f, 0xf0c987, 0x2a9d8f],
    [0xc44536, 0xf6f1e7, 0x264653],
    [0x1d7a8c, 0xf2b705, 0xeaeaea],
    [0x5b4b8a, 0xe07a5f, 0xf4f1de]
  ];
  const paletteOrder = palettes.map((_, i) => i);
  for (let i = paletteOrder.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const swap = paletteOrder[i];
    paletteOrder[i] = paletteOrder[j];
    paletteOrder[j] = swap;
  }

  const flags = [];
  for (let i = 0; i < placed.length; i++) {
    const p = placed[i];
    const height = 9.5 + random() * 2.6;
    // Point the cloth diagonally in towards the crossroads, with a little variation.
    const yaw = Math.atan2(p.sz, -p.sx) + (random() - 0.5) * 0.7;
    const length = 2.2 + random() * 0.65;
    const flagH = 1.45 + random() * 0.25;
    flags.push({
      x: p.x,
      z: p.z,
      height,
      length,
      cellW: length / COLS,
      cellH: flagH / ROWS,
      anchorY: SIDEWALK_TOP + height - 0.35 - flagH,
      yaw,
      cos: Math.cos(yaw),
      sin: Math.sin(yaw),
      phase: random() * TAU,
      speed: 2.6 + random() * 1.1,
      amp: 0.18 + random() * 0.1,
      waveK: WAVE_K * (0.85 + random() * 0.3),
      design: i % 4,
      palette: palettes[paletteOrder[i % paletteOrder.length]]
    });
  }

  function colorSlot(design, col, row) {
    if (design === 0) return col < 2 ? 0 : col < 4 ? 1 : 2;
    if (design === 1) return col < 1 ? 2 : row === 0 ? 0 : 1;
    if (design === 2) return (col + row * 2) % 3;
    if (col === COLS - 1) return 2;
    return (Math.floor(col / 2) + row) % 2 === 0 ? 0 : 1;
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const n = flags.length;
  const poleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.075, 0.115, 1, 8),
    new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.45, metalness: 0.7 }),
    n
  );
  const baseMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.3, 0.42, 1, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b4043, roughness: 0.85, metalness: 0.2 }),
    n
  );
  const finialMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xd9b25c, roughness: 0.3, metalness: 0.8 }),
    n
  );

  quaternion.identity();
  for (let i = 0; i < n; i++) {
    const f = flags[i];
    position.set(f.x, SIDEWALK_TOP + f.height / 2, f.z);
    scale.set(1, f.height, 1);
    poleMesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));

    position.set(f.x, SIDEWALK_TOP + 0.25, f.z);
    scale.set(1, 0.5, 1);
    baseMesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));

    position.set(f.x, SIDEWALK_TOP + f.height + 0.1, f.z);
    scale.set(0.16, 0.16, 0.16);
    finialMesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
  }

  for (let i = 0; i < 3; i++) {
    const mesh = i === 0 ? poleMesh : i === 1 ? baseMesh : finialMesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  const cellsPerFlag = COLS * ROWS;
  const flagMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, side: THREE.DoubleSide }),
    n * cellsPerFlag
  );
  flagMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flagMesh.castShadow = true;
  flagMesh.frustumCulled = false;
  group.add(flagMesh);

  const tint = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const f = flags[i];
    let idx = i * cellsPerFlag;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++, idx++) {
        tint.setHex(f.palette[colorSlot(f.design, c, r)]);
        flagMesh.setColorAt(idx, tint);
      }
    }
  }
  if (flagMesh.instanceColor) flagMesh.instanceColor.needsUpdate = true;

  function writeFlags(time) {
    for (let i = 0; i < n; i++) {
      const f = flags[i];
      let idx = i * cellsPerFlag;
      for (let r = 0; r < ROWS; r++) {
        const rowY = (r + 0.5) * f.cellH;
        for (let c = 0; c < COLS; c++, idx++) {
          const u = (c + 0.5) / COLS;
          const phase = time * f.speed + f.phase - u * f.waveK;
          const s = Math.sin(phase);
          const k = Math.cos(phase);
          const lz = f.amp * u * s;
          const ly = rowY + 0.035 * u * k;
          const lx = FLAG_START + (c + 0.5) * f.cellW;
          position.set(
            f.x + f.cos * lx + f.sin * lz,
            f.anchorY + ly,
            f.z - f.sin * lx + f.cos * lz
          );
          const slope = (f.amp * (s - u * f.waveK * k)) / f.length;
          quaternion.setFromAxisAngle(up, f.yaw - Math.atan(slope));
          scale.set(f.cellW * CELL_OVERLAP_X, f.cellH * CELL_OVERLAP_Y, 1);
          flagMesh.setMatrixAt(idx, matrix.compose(position, quaternion, scale));
        }
      }
    }
    flagMesh.instanceMatrix.needsUpdate = true;
  }

  writeFlags(0);
  let clock = 0;

  return {
    update(delta, state = EMPTY_STATE) {
      const dt = Math.min(Math.max(delta || 0, 0), 0.1);
      clock += dt;
      const t = state && Number.isFinite(state.elapsed) ? state.elapsed : clock;
      writeFlags(t);
      return;
    }
  };
}
