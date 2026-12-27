// Colourful hot-air balloons drifting slowly high above the daytime city.
const TAU = Math.PI * 2;
const LAB_MIN = 82;
const LAB_MAX = 128;
const LAB_MARGIN = 24;
const GORES = 24;
const MIN_BALLOONS = 3;
const MAX_BALLOONS = 5;
const EMPTY_STATE = {};

// Envelope silhouette from bottom cap to crown (radius, height).
const ENVELOPE_PROFILE = [
  [0.0, -13.0],
  [1.0, -13.0],
  [2.0, -12.85],
  [3.4, -12.35],
  [5.0, -11.45],
  [6.7, -10.1],
  [8.3, -8.35],
  [9.7, -6.2],
  [10.9, -3.8],
  [11.8, -1.3],
  [12.35, 1.2],
  [12.55, 3.7],
  [12.3, 6.1],
  [11.55, 8.3],
  [10.2, 10.2],
  [8.2, 11.75],
  [5.8, 12.75],
  [3.3, 13.25],
  [1.3, 13.4],
  [0.0, 13.45]
];
const BAND_LEVELS = [-1.9, -1.3, 0, 1.2, 2.2, 3.0];
const ROPE_PARTS = [
  [0.13, 5.7, 0.13, 1.35, -15.65, 1.35],
  [0.13, 5.7, 0.13, -1.35, -15.65, 1.35],
  [0.13, 5.7, 0.13, 1.35, -15.65, -1.35],
  [0.13, 5.7, 0.13, -1.35, -15.65, -1.35]
];

function radiusAt(profile, y) {
  for (let i = 1; i < profile.length; i++) {
    const p0 = profile[i - 1];
    const p1 = profile[i];
    if (y <= p1[1]) {
      const span = p1[1] - p0[1];
      if (span < 1e-6) return Math.max(p0[0], p1[0]);
      const t = Math.max(0, (y - p0[1]) / span);
      return p0[0] + (p1[0] - p0[0]) * t;
    }
  }
  return profile[profile.length - 1][0];
}

export function create({ THREE, group, city, random }) {
  const palettes = [
    [0xe63946, 0xfff3d6],
    [0xffb703, 0x1d3557],
    [0x06d6a0, 0xff5d8f],
    [0x8338ec, 0xffd166],
    [0xff6b35, 0x00b4d8]
  ];
  const paletteOrder = palettes.map((_, i) => i);
  for (let i = paletteOrder.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = paletteOrder[i];
    paletteOrder[i] = paletteOrder[j];
    paletteOrder[j] = tmp;
  }

  const colliders = (city && city.colliders) || [];
  let tallest = 0;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.type !== 'building' || !(c.height > tallest)) continue;
    if (c.maxX > LAB_MIN && c.minX < LAB_MAX && c.maxZ > LAB_MIN && c.minZ < LAB_MAX) continue;
    tallest = c.height;
  }
  const minBase = Math.min(285, Math.max(195, tallest + 80));
  const inLab = (x, z) => x > LAB_MIN - LAB_MARGIN && x < LAB_MAX + LAB_MARGIN
    && z > LAB_MIN - LAB_MARGIN && z < LAB_MAX + LAB_MARGIN;

  const count = MIN_BALLOONS + Math.floor(random() * (MAX_BALLOONS - MIN_BALLOONS + 1));
  const balloons = [];
  for (let i = 0; i < count; i++) {
    let x = 0;
    let z = 0;
    for (let attempt = 0; attempt < 20; attempt++) {
      const angle = (i / count) * TAU + 0.55 + (random() - 0.5) * 0.85;
      const distance = 240 + random() * 160;
      x = Math.cos(angle) * distance;
      z = Math.sin(angle) * distance;
      if (!inLab(x, z)) break;
    }
    balloons.push({
      x,
      y: minBase + random() * (300 - minBase),
      z,
      scale: 0.82 + random() * 0.42,
      yaw: random() * TAU,
      yawDrift: (random() < 0.5 ? -1 : 1) * (0.012 + random() * 0.012),
      yawSwayAmp: 0.12 + random() * 0.16,
      yawSwaySpeed: 0.07 + random() * 0.06,
      yawSwayPhase: random() * TAU,
      bobAmp: 6 + random() * 3.5,
      bobSpeed: 0.065 + random() * 0.045,
      bobPhase: random() * TAU,
      swayXAmp: 7 + random() * 6,
      swayXSpeed: 0.1 + random() * 0.07,
      swayXPhase: random() * TAU,
      swayZAmp: 7 + random() * 6,
      swayZSpeed: 0.09 + random() * 0.06,
      swayZPhase: random() * TAU,
      rockAmp: 0.03 + random() * 0.025,
      rockAmpZ: 0.028 + random() * 0.022,
      rockSpeed: 0.12 + random() * 0.07,
      rockPhase: random() * TAU
    });
  }

  // Lathe with duplicated gore columns so every panel has a crisp shade edge.
  function buildGoredLathe(profile, shades) {
    const rows = profile.length;
    const vertexCount = GORES * rows * 2;
    const positions = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const indices = new Uint16Array(GORES * (rows - 1) * 6);
    let v = 0;
    let k = 0;
    for (let s = 0; s < GORES; s++) {
      const shade = shades[s % shades.length];
      const a0 = (s / GORES) * TAU;
      const a1 = ((s + 1) / GORES) * TAU;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const base = v;
      for (let r = 0; r < rows; r++) {
        const radius = profile[r][0];
        const y = profile[r][1];
        positions[v * 3] = radius * c0;
        positions[v * 3 + 1] = y;
        positions[v * 3 + 2] = radius * s0;
        colors[v * 3] = shade;
        colors[v * 3 + 1] = shade;
        colors[v * 3 + 2] = shade;
        v++;
        positions[v * 3] = radius * c1;
        positions[v * 3 + 1] = y;
        positions[v * 3 + 2] = radius * s1;
        colors[v * 3] = shade;
        colors[v * 3 + 1] = shade;
        colors[v * 3 + 2] = shade;
        v++;
      }
      for (let r = 0; r < rows - 1; r++) {
        const a = base + r * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices[k++] = a;
        indices[k++] = c;
        indices[k++] = b;
        indices[k++] = b;
        indices[k++] = c;
        indices[k++] = d;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    return geometry;
  }

  function mergeBoxes(parts) {
    const chunks = [];
    let total = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const box = new THREE.BoxGeometry(p[0], p[1], p[2]).translate(p[3], p[4], p[5]);
      const geo = box.index ? box.toNonIndexed() : box;
      if (geo !== box) box.dispose();
      chunks.push(geo);
      total += geo.attributes.position.count;
    }
    const positions = new Float32Array(total * 3);
    const normals = new Float32Array(total * 3);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      const geo = chunks[i];
      positions.set(geo.attributes.position.array, offset * 3);
      normals.set(geo.attributes.normal.array, offset * 3);
      offset += geo.attributes.position.count;
      geo.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    return merged;
  }

  const envelopeGeometry = buildGoredLathe(ENVELOPE_PROFILE, [1.0, 0.82]);
  const bandProfile = BAND_LEVELS.map((y) => [radiusAt(ENVELOPE_PROFILE, y) + 0.14, y]);
  const bandGeometry = buildGoredLathe(bandProfile, [1.0, 0.86]);
  const ropeGeometry = mergeBoxes(ROPE_PARTS);
  const basketGeometry = new THREE.BoxGeometry(3.0, 2.2, 3.0).translate(0, -19.5, 0);
  const burnerGeometry = new THREE.SphereGeometry(0.8, 8, 6).translate(0, -14.0, 0);

  const envelopeMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.0,
    fog: false
  });
  const bandMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.55,
    metalness: 0.0,
    fog: false
  });
  const basketMaterial = new THREE.MeshStandardMaterial({
    color: 0x8a5a33,
    roughness: 0.92,
    metalness: 0.0,
    fog: false
  });
  const ropeMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b2f26,
    roughness: 0.9,
    metalness: 0.0,
    fog: false
  });
  const burnerMaterial = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    toneMapped: false,
    fog: false
  });

  const instanced = (geometry, material, name) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const envelopes = instanced(envelopeGeometry, envelopeMaterial, 'balloon-envelopes');
  const bands = instanced(bandGeometry, bandMaterial, 'balloon-bands');
  const baskets = instanced(basketGeometry, basketMaterial, 'balloon-baskets');
  const ropes = instanced(ropeGeometry, ropeMaterial, 'balloon-ropes');
  const burners = instanced(burnerGeometry, burnerMaterial, 'balloon-burners');

  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const palette = palettes[paletteOrder[i % paletteOrder.length]];
    tint.setHex(palette[0]);
    envelopes.setColorAt(i, tint);
    tint.setHex(palette[1]);
    bands.setColorAt(i, tint);
  }
  if (envelopes.instanceColor) envelopes.instanceColor.needsUpdate = true;
  if (bands.instanceColor) bands.instanceColor.needsUpdate = true;

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scaleVec = new THREE.Vector3();

  function writeMatrices(t) {
    for (let i = 0; i < count; i++) {
      const b = balloons[i];
      position.set(
        b.x + Math.sin(t * b.swayXSpeed + b.swayXPhase) * b.swayXAmp,
        b.y + Math.sin(t * b.bobSpeed + b.bobPhase) * b.bobAmp,
        b.z + Math.cos(t * b.swayZSpeed + b.swayZPhase) * b.swayZAmp
      );
      euler.set(
        Math.sin(t * b.rockSpeed + b.rockPhase) * b.rockAmp,
        b.yaw + t * b.yawDrift + Math.sin(t * b.yawSwaySpeed + b.yawSwayPhase) * b.yawSwayAmp,
        Math.cos(t * b.rockSpeed * 0.82 + b.rockPhase * 1.3) * b.rockAmpZ,
        'YXZ'
      );
      quaternion.setFromEuler(euler);
      scaleVec.set(b.scale, b.scale, b.scale);
      matrix.compose(position, quaternion, scaleVec);
      envelopes.setMatrixAt(i, matrix);
      bands.setMatrixAt(i, matrix);
      baskets.setMatrixAt(i, matrix);
      ropes.setMatrixAt(i, matrix);
      burners.setMatrixAt(i, matrix);
    }
    envelopes.instanceMatrix.needsUpdate = true;
    bands.instanceMatrix.needsUpdate = true;
    baskets.instanceMatrix.needsUpdate = true;
    ropes.instanceMatrix.needsUpdate = true;
    burners.instanceMatrix.needsUpdate = true;
  }

  writeMatrices(0);
  let clock = 0;

  return {
    update(delta, state) {
      const s = state || EMPTY_STATE;
      const dt = Math.min(Math.max(delta || 0, 0), 0.25);
      clock += dt;
      const hour = Number.isFinite(s.hour) ? s.hour : 12;
      const isNight = typeof s.night === 'boolean' ? s.night : (hour < 6 || hour >= 20);
      const weather = typeof s.weather === 'string' ? s.weather : 'clear';
      const visible = !isNight && weather !== 'rain' && weather !== 'fog';
      group.visible = visible;
      if (!visible) return;
      const t = Number.isFinite(s.elapsed) ? s.elapsed : clock;
      writeMatrices(t);
    }
  };
}
