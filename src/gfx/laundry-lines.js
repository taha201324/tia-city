// Clothes lines with swaying laundry on some low roofs.
const LOW_HEIGHT = 19;
const EDGE = 1.3;
const MAX_LINES = 36;
const LINE_CHANCE = 0.7;
const MIN_SPAN = 2.4;
const MAX_SPAN = 5.2;
const COLS = 3;
const ROWS = 3;
const CELL_OVERLAP_X = 1.06;
const CELL_OVERLAP_Y = 1.04;
const TAU = Math.PI * 2;
const EMPTY_STATE = {};
const CLOTH_COLORS = [
  0xf2e8cf, 0xd95d4a, 0x4f86b0, 0x6fae7f,
  0xf0c987, 0xdfe6ea, 0xc98fb0, 0x9fc5a8
];

export function create({ THREE, group, city, random }) {
  const inLab = (c) => c.maxX > 82 && c.minX < 128 && c.maxZ > 82 && c.minZ < 128;
  const roofs = city.colliders.filter(
    (c) => c.type === 'building' && c.height && c.height < LOW_HEIGHT && !inLab(c)
  );

  const lines = [];
  const cloths = [];

  function addLine(roof) {
    const innerW = roof.maxX - roof.minX - EDGE * 2;
    const innerD = roof.maxZ - roof.minZ - EDGE * 2;
    if (innerW < MIN_SPAN || innerD < MIN_SPAN) return false;

    const alongX = innerW >= innerD ? random() < 0.8 : random() < 0.2;
    const span = alongX ? innerW : innerD;
    const length = Math.min(MAX_SPAN, MIN_SPAN + random() * (MAX_SPAN - MIN_SPAN), span);
    const half = length / 2;
    const x = alongX
      ? roof.minX + EDGE + half + random() * (innerW - length)
      : roof.minX + EDGE + random() * innerW;
    const z = alongX
      ? roof.minZ + EDGE + random() * innerD
      : roof.minZ + EDGE + half + random() * (innerD - length);
    const yaw = alongX ? (random() - 0.5) * 0.16 : Math.PI / 2 + (random() - 0.5) * 0.16;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const poleH = 2.0 + random() * 0.45;
    const ropeY = roof.height + poleH - 0.12;
    lines.push({ x, z, yaw, cos, sin, length, poleH, roofY: roof.height, ropeY });

    const count = length >= 4.0 ? 3 : 2;
    const slotW = (length - 0.5) / count;
    const width = Math.min(0.98, slotW - 0.16);
    if (width < 0.4) return true;
    const start = -(length - 0.5) / 2 + slotW / 2;
    for (let j = 0; j < count; j++) {
      const w = width * (0.86 + random() * 0.18);
      const h = 0.82 + random() * 0.42;
      cloths.push({
        x, z, yaw, cos, sin, ropeY,
        off: start + j * slotW,
        w, h,
        cellW: w / COLS,
        cellH: h / ROWS,
        phase: random() * TAU,
        speed: 1.7 + random() * 1.0,
        amp: 0.13 + random() * 0.1,
        waveK: 2.4 + random() * 1.2,
        color: CLOTH_COLORS[Math.floor(random() * CLOTH_COLORS.length)]
      });
    }
    return true;
  }

  for (let i = 0; i < roofs.length && lines.length < MAX_LINES; i++) {
    if (random() < LINE_CHANCE) addLine(roofs[i]);
  }
  // Always dress at least one low roof so the feature is visible even if the rolls are unlucky.
  for (let i = 0; i < roofs.length && !lines.length; i++) addLine(roofs[i]);
  if (!lines.length) return { update() {} };

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const yawQuat = new THREE.Quaternion();
  const pitchQuat = new THREE.Quaternion();
  const axisX = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3();

  const lineCount = lines.length;
  const poleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 6),
    new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.48, metalness: 0.62 }),
    lineCount * 2
  );
  const ropeMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x4b4640, roughness: 0.92 }),
    lineCount
  );

  quaternion.identity();
  for (let i = 0; i < lineCount; i++) {
    const ln = lines[i];
    for (let s = -1; s <= 1; s += 2) {
      const dx = s * ln.length / 2;
      position.set(ln.x + ln.cos * dx, ln.roofY + ln.poleH / 2, ln.z - ln.sin * dx);
      scale.set(0.055, ln.poleH, 0.055);
      poleMesh.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), matrix.compose(position, quaternion, scale));
    }
    position.set(ln.x, ln.ropeY, ln.z);
    quaternion.setFromAxisAngle(up, ln.yaw);
    scale.set(ln.length, 0.028, 0.028);
    ropeMesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    quaternion.identity();
  }

  poleMesh.castShadow = true;
  poleMesh.receiveShadow = true;
  poleMesh.instanceMatrix.needsUpdate = true;
  poleMesh.computeBoundingSphere();
  ropeMesh.instanceMatrix.needsUpdate = true;
  ropeMesh.computeBoundingSphere();
  group.add(poleMesh);
  group.add(ropeMesh);

  const cellCount = cloths.length * COLS * ROWS;
  const clothMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, side: THREE.DoubleSide }),
    cellCount
  );
  clothMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  clothMesh.castShadow = true;
  clothMesh.frustumCulled = false;
  group.add(clothMesh);

  const tint = new THREE.Color();
  const cellsPerCloth = COLS * ROWS;
  for (let i = 0; i < cloths.length; i++) {
    tint.setHex(cloths[i].color);
    const base = i * cellsPerCloth;
    for (let k = 0; k < cellsPerCloth; k++) clothMesh.setColorAt(base + k, tint);
  }
  if (clothMesh.instanceColor) clothMesh.instanceColor.needsUpdate = true;

  function writeCloth(time) {
    let idx = 0;
    for (let i = 0; i < cloths.length; i++) {
      const cl = cloths[i];
      yawQuat.setFromAxisAngle(up, cl.yaw);
      for (let r = 0; r < ROWS; r++) {
        const v = (r + 0.5) / ROWS;
        const localY = -v * cl.h;
        for (let c = 0; c < COLS; c++, idx++) {
          const u = (c + 0.5) / COLS;
          const phase = time * cl.speed + cl.phase - v * cl.waveK + u * 0.35;
          const sway = Math.sin(phase);
          const localZ = cl.amp * v * sway;
          const dzDv = cl.amp * (sway - v * cl.waveK * Math.cos(phase));
          const pitch = -Math.atan(dzDv / cl.h);
          pitchQuat.setFromAxisAngle(axisX, pitch);
          quaternion.copy(yawQuat).multiply(pitchQuat);
          const localX = cl.off + (u - 0.5) * cl.w;
          position.set(
            cl.x + cl.cos * localX + cl.sin * localZ,
            cl.ropeY + localY,
            cl.z - cl.sin * localX + cl.cos * localZ
          );
          scale.set(cl.cellW * CELL_OVERLAP_X, cl.cellH * CELL_OVERLAP_Y, 1);
          clothMesh.setMatrixAt(idx, matrix.compose(position, quaternion, scale));
        }
      }
    }
    clothMesh.instanceMatrix.needsUpdate = true;
  }

  writeCloth(0);
  let clock = 0;

  return {
    update(delta, state = EMPTY_STATE) {
      const dt = Math.min(Math.max(delta || 0, 0), 0.1);
      clock += dt;
      const t = state && Number.isFinite(state.elapsed) ? state.elapsed : clock;
      writeCloth(t);
    }
  };
}
