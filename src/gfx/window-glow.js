// Small warm lit windows on distant building faces; each window switches
// slowly on and off at night via a per-instance phase in the vertex shader.
// One InstancedMesh (PlaneGeometry quads) and one DOM status chip.
// The Persian RTL chip sits above the bottom-left minimap, clear of the
// mission box (top left) and the control panel (right). Text changes are
// throttled to at most four per second and update() allocates nothing.
export function create({ THREE, group, city, camera, random }) {
  const MAX_WINDOWS = 1800;
  const MIN_DISTANCE = 60;
  const COL_STEP = 2.3;
  const ROW_STEP = 2.8;
  const Y_BASE = 4.9;
  const WINDOW_CHANCE = 0.42;
  const TEXT_ON = 'پنجره‌های شبانه: روشن';
  const TEXT_OFF = 'پنجره‌های شبانه: خاموش';
  const HTML_INTERVAL = 0.25;
  const EMPTY = {};

  const ox = camera && camera.position ? camera.position.x : 0;
  const oz = camera && camera.position ? camera.position.z : 0;
  const inLab = (c) => c.maxX > 80 && c.minX < 130 && c.maxZ > 80 && c.minZ < 130;

  const roofs = city.colliders.filter((c) => {
    if (c.type !== 'building' || !(c.height > 8) || inLab(c)) return false;
    const cx = (c.minX + c.maxX) / 2 - ox;
    const cz = (c.minZ + c.maxZ) / 2 - oz;
    return cx * cx + cz * cz >= MIN_DISTANCE * MIN_DISTANCE;
  });
  // Shuffle the far buildings so the window cap is spread across the skyline.
  for (let i = roofs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = roofs[i];
    roofs[i] = roofs[j];
    roofs[j] = tmp;
  }

  const items = [];
  const addFace = (startX, startZ, stepX, stepZ, cols, rows, rotY) => {
    for (let r = 0; r < rows && items.length < MAX_WINDOWS; r++) {
      const y = Y_BASE + r * ROW_STEP;
      for (let c = 0; c < cols && items.length < MAX_WINDOWS; c++) {
        if (random() > WINDOW_CHANCE) continue;
        const x = startX + c * stepX;
        const z = startZ + c * stepZ;
        items.push({
          x, y, z,
          ry: rotY,
          w: 0.78 + random() * 0.3,
          h: 0.95 + random() * 0.32,
          phase: random(),
          tone: random()
        });
      }
    }
  };

  for (let b = 0; b < roofs.length && items.length < MAX_WINDOWS; b++) {
    const roof = roofs[b];
    // Collider bounds carry a 0.28 m margin around the visible facade.
    const x0 = roof.minX + 0.28;
    const x1 = roof.maxX - 0.28;
    const z0 = roof.minZ + 0.28;
    const z1 = roof.maxZ - 0.28;
    const w = x1 - x0;
    const d = z1 - z0;
    const colsW = Math.floor((w - 1.4) / COL_STEP);
    const colsD = Math.floor((d - 1.4) / COL_STEP);
    const rows = Math.floor((roof.height - Y_BASE - 1.2) / ROW_STEP) + 1;
    if (colsW < 1 || colsD < 1 || rows < 1) continue;
    const midX = (x0 + x1) / 2;
    const midZ = (z0 + z1) / 2;
    const startXW = midX - ((colsW - 1) * COL_STEP) / 2;
    const startZD = midZ - ((colsD - 1) * COL_STEP) / 2;
    // +z / -z faces run along x; +x / -x faces run along z.
    addFace(startXW, z1 + 0.03, COL_STEP, 0, colsW, rows, 0);
    addFace(startXW, z0 - 0.03, COL_STEP, 0, colsW, rows, Math.PI);
    addFace(x1 + 0.03, startZD, 0, COL_STEP, colsD, rows, Math.PI / 2);
    addFace(x0 - 0.03, startZD, 0, COL_STEP, colsD, rows, -Math.PI / 2);
  }

  const uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uWarm: { value: new THREE.Color(0xffb45c) },
    uPale: { value: new THREE.Color(0xffe6b0) }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      'attribute vec2 aSeed;',
      'uniform float uTime;',
      'uniform float uNight;',
      'varying float vLit;',
      'varying float vTone;',
      'void main() {',
      '  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);',
      '  gl_Position = projectionMatrix * mvPosition;',
      '  float cycle = 0.5 + 0.5 * sin(uTime * 0.14 + aSeed.x * 6.2831853);',
      '  float on = smoothstep(0.25, 0.72, cycle);',
      '  vLit = uNight * on;',
      '  vTone = aSeed.y;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uWarm;',
      'uniform vec3 uPale;',
      'varying float vLit;',
      'varying float vTone;',
      'void main() {',
      '  if (vLit < 0.02) discard;',
      '  vec3 col = mix(uWarm, uPale, vTone * 0.65);',
      '  gl_FragColor = vec4(col, vLit);',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  let mesh = null;
  if (items.length) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    const seeds = new Float32Array(items.length * 2);
    for (let i = 0; i < items.length; i++) {
      seeds[i * 2] = items[i].phase;
      seeds[i * 2 + 1] = items[i].tone;
    }
    geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 2));

    mesh = new THREE.InstancedMesh(geometry, material, items.length);
    mesh.name = 'window-glow';
    mesh.renderOrder = 1;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      quaternion.setFromAxisAngle(up, it.ry);
      matrix.compose(position.set(it.x, it.y, it.z), quaternion, scale.set(it.w, it.h, 1));
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  let status = null;
  if (typeof document !== 'undefined') {
    const hud = document.querySelector('#hud') || document.body;
    status = document.createElement('div');
    status.id = 'windowGlowStatus';
    status.className = 'window-glow-status';
    status.dir = 'rtl';
    status.style.cssText =
      'position:fixed;left:24px;bottom:238px;width:190px;direction:rtl;text-align:right;' +
      'padding:6px 10px;font-family:Vazirmatn,system-ui,sans-serif;font-size:12px;' +
      'color:#ffe8c4;background:#0b1524c0;border:1px solid #ffffff22;border-radius:10px;' +
      'pointer-events:none;user-select:none;white-space:nowrap;z-index:14';
    status.textContent = TEXT_OFF;
    // no on-screen label: graphics modules are visual only
  }

  let clock = 0;
  let shownNight = false;
  let lastHtml = -Infinity;

  return {
    update(delta, state) {
      const s = state || EMPTY;
      const dt = Number.isFinite(delta) && delta > 0 ? delta : 0;
      clock += dt;
      const now = Number.isFinite(s.elapsed) ? s.elapsed : clock;
      const hour = s.hour;
      const dark = s.night === true || (Number.isFinite(hour) && (hour < 6 || hour >= 19));
      uniforms.uTime.value = now;
      uniforms.uNight.value = dark ? 1 : 0;
      if (mesh) mesh.visible = dark;
      if (dark !== shownNight && now - lastHtml >= HTML_INTERVAL) {
        shownNight = dark;
        lastHtml = now;
        if (status) status.textContent = dark ? TEXT_ON : TEXT_OFF;
      }
    }
  };
}
