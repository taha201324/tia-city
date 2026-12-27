// Warm glowing abstract advert panels standing beside bus stops, lit at night.
export function create({ THREE, group, city, random }) {
  const ROAD_LINES = [-140, -70, 0, 70, 140];
  const ROAD_CLEAR = 7.5;
  const LAB_MIN = 82;
  const LAB_MAX = 128;
  const SIDEWALK_TOP = 0.2;

  const PANEL_W = 1.5;
  const PANEL_H = 2.0;
  const PANEL_D = 0.1;
  const FRAME_BAR = 0.09;
  const FRAME_DEPTH = 0.16;
  const PANEL_BOTTOM = SIDEWALK_TOP + 0.38;
  const PANEL_CENTER_Y = PANEL_BOTTOM + PANEL_H / 2;

  // The collider is always axis-aligned while the shelter mesh has its own
  // rotation, so keep a circular keep-out covering the shelter at any yaw.
  const SHELTER_RADIUS = 2.35;
  const COLLIDER_CLEAR = 0.35;

  const colliders = (city && city.colliders) || [];
  const stops = colliders.filter((c) => c.type === 'bus-stop');

  function nearestRoadVertical(cx, cz) {
    let best = Infinity;
    let vertical = false;
    for (let i = 0; i < ROAD_LINES.length; i++) {
      const line = ROAD_LINES[i];
      const dx = Math.abs(cx - line);
      if (dx < best) {
        best = dx;
        vertical = true;
      }
      const dz = Math.abs(cz - line);
      if (dz < best) {
        best = dz;
        vertical = false;
      }
    }
    return vertical;
  }

  function footprint(yaw, halfW, halfD) {
    const c = Math.abs(Math.cos(yaw));
    const s = Math.abs(Math.sin(yaw));
    return [halfW * c + halfD * s, halfW * s + halfD * c];
  }

  function clearOfRoad(x, z, hx, hz) {
    for (let i = 0; i < ROAD_LINES.length; i++) {
      const line = ROAD_LINES[i];
      if (Math.abs(x - line) - hx < ROAD_CLEAR) return false;
      if (Math.abs(z - line) - hz < ROAD_CLEAR) return false;
    }
    return true;
  }

  function clearOfLab(x, z, hx, hz) {
    return !(x + hx > LAB_MIN && x - hx < LAB_MAX && z + hz > LAB_MIN && z - hz < LAB_MAX);
  }

  function clearOfColliders(x, z, hx, hz) {
    const minX = x - hx;
    const maxX = x + hx;
    const minZ = z - hz;
    const maxZ = z + hz;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const clearance = c.type === 'street-light' ? 0.85 : COLLIDER_CLEAR;
      if (maxX > c.minX - clearance && minX < c.maxX + clearance
        && maxZ > c.minZ - clearance && minZ < c.maxZ + clearance) return false;
      if (c.type === 'bus-stop') {
        const scx = (c.minX + c.maxX) / 2;
        const scz = (c.minZ + c.maxZ) / 2;
        const px = Math.max(minX, Math.min(scx, maxX));
        const pz = Math.max(minZ, Math.min(scz, maxZ));
        const dx = px - scx;
        const dz = pz - scz;
        if (dx * dx + dz * dz < SHELTER_RADIUS * SHELTER_RADIUS) return false;
      }
    }
    return true;
  }

  const placed = [];
  const halfW = PANEL_W / 2 + FRAME_BAR;
  const halfD = FRAME_DEPTH / 2 + 0.02;

  function clearOfPlaced(x, z, hx, hz) {
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      if (x + hx > p.x - p.hx - 0.6 && x - hx < p.x + p.hx + 0.6
        && z + hz > p.z - p.hz - 0.6 && z - hz < p.z + p.hz + 0.6) return false;
    }
    return true;
  }

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const cx = (stop.minX + stop.maxX) / 2;
    const cz = (stop.minZ + stop.maxZ) / 2;
    const verticalRoad = nearestRoadVertical(cx, cz);
    // Face the nearest road: width runs along the sidewalk beside the shelter.
    const yaw = verticalRoad ? Math.PI / 2 : 0;
    const [hx, hz] = footprint(yaw, halfW, halfD);
    const distances = [3.5, 4.4, 5.3, 6.2];
    let found = null;

    for (let d = 0; d < distances.length && !found; d++) {
      const dist = distances[d];
      for (let s = 0; s < 2 && !found; s++) {
        const sign = s === 0 ? -1 : 1;
        const x = verticalRoad ? cx : cx + sign * dist;
        const z = verticalRoad ? cz + sign * dist : cz;
        if (!clearOfRoad(x, z, hx, hz)) continue;
        if (!clearOfLab(x, z, hx, hz)) continue;
        if (!clearOfColliders(x, z, hx, hz)) continue;
        if (!clearOfPlaced(x, z, hx, hz)) continue;
        found = { x, z, yaw, hx, hz };
      }
    }

    if (!found) {
      const crossYaw = verticalRoad ? 0 : Math.PI / 2;
      const [chx, chz] = footprint(crossYaw, halfW, halfD);
      for (let d = 0; d < distances.length && !found; d++) {
        const dist = distances[d];
        for (let s = 0; s < 2 && !found; s++) {
          const sign = s === 0 ? -1 : 1;
          const x = verticalRoad ? cx + sign * dist : cx;
          const z = verticalRoad ? cz : cz + sign * dist;
          if (!clearOfRoad(x, z, chx, chz)) continue;
          if (!clearOfLab(x, z, chx, chz)) continue;
          if (!clearOfColliders(x, z, chx, chz)) continue;
          if (!clearOfPlaced(x, z, chx, chz)) continue;
          found = { x, z, yaw: crossYaw, hx: chx, hz: chz };
        }
      }
    }

    if (found) placed.push(found);
  }

  // Original abstract advert pattern, generated once from the seeded random().
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const W = canvas.width;
    const H = canvas.height;
    const PALETTE = ['#fff4d6', '#ffd166', '#ff8a5c', '#e8556d', '#9c3f6b', '#5c3b6e', '#ffb347'];
    const pick = () => PALETTE[Math.min(PALETTE.length - 1, Math.floor(random() * PALETTE.length))];

    const bg = ctx.createLinearGradient(0, 0, W * (0.3 + random() * 0.5), H);
    bg.addColorStop(0, '#ffe3aa');
    bg.addColorStop(0.55, '#ff9e5e');
    bg.addColorStop(1, '#c9485f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const sunX = W * (0.28 + random() * 0.44);
    const sunY = H * (0.24 + random() * 0.28);
    const sunR = W * (0.2 + random() * 0.13);
    const sun = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 1.5);
    sun.addColorStop(0, '#fff6df');
    sun.addColorStop(0.5, '#ffd166');
    sun.addColorStop(1, 'rgba(255,171,92,0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 1.5, 0, Math.PI * 2);
    ctx.fill();

    const ringCount = 4 + Math.floor(random() * 3);
    for (let i = 0; i < ringCount; i++) {
      const r = sunR * (0.75 + i * 0.22 + random() * 0.08);
      ctx.strokeStyle = i % 2 ? '#fff1cf' : pick();
      ctx.globalAlpha = 0.55 + random() * 0.35;
      ctx.lineWidth = 3 + random() * 6;
      ctx.beginPath();
      const start = random() * Math.PI * 2;
      ctx.arc(sunX, sunY, r, start, start + Math.PI * (0.55 + random() * 0.9));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const ribbonCount = 3 + Math.floor(random() * 3);
    for (let i = 0; i < ribbonCount; i++) {
      const y0 = H * (0.45 + random() * 0.45);
      const slope = (random() - 0.5) * H * 0.5;
      ctx.strokeStyle = pick();
      ctx.globalAlpha = 0.45 + random() * 0.35;
      ctx.lineWidth = 8 + random() * 14;
      ctx.beginPath();
      ctx.moveTo(-10, y0);
      ctx.lineTo(W + 10, y0 + slope);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const barCount = 5 + Math.floor(random() * 4);
    for (let i = 0; i < barCount; i++) {
      const bw = W / barCount;
      const x = i * bw + bw * 0.18;
      const bh = H * (0.12 + random() * 0.3);
      ctx.fillStyle = pick();
      ctx.globalAlpha = 0.6 + random() * 0.3;
      ctx.fillRect(x, H - bh, bw * 0.64, bh);
    }
    ctx.globalAlpha = 1;

    const dots = 18 + Math.floor(random() * 12);
    for (let i = 0; i < dots; i++) {
      const r = 2 + random() * 7;
      ctx.fillStyle = pick();
      ctx.globalAlpha = 0.5 + random() * 0.45;
      ctx.beginPath();
      ctx.arc(random() * W, random() * H, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const patternMap = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace !== undefined) patternMap.colorSpace = THREE.SRGBColorSpace;

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  const glowCtx = glowCanvas.getContext('2d');
  if (glowCtx) {
    const gradient = glowCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    glowCtx.fillStyle = gradient;
    glowCtx.fillRect(0, 0, 64, 64);
  }
  const glowMap = new THREE.CanvasTexture(glowCanvas);

  const panelItems = [];
  const frameItems = [];
  const haloItems = [];

  for (let i = 0; i < placed.length; i++) {
    const p = placed[i];
    const cos = Math.cos(p.yaw);
    const sin = Math.sin(p.yaw);
    panelItems.push({
      x: p.x, y: PANEL_CENTER_Y, z: p.z, yaw: p.yaw,
      sx: PANEL_W, sy: PANEL_H, sz: PANEL_D
    });

    const addFrame = (lx, ly, lz, sx, sy, sz) => {
      frameItems.push({
        x: p.x + lx * cos + lz * sin,
        y: ly,
        z: p.z - lx * sin + lz * cos,
        yaw: p.yaw,
        sx, sy, sz
      });
    };
    const outerW = PANEL_W + FRAME_BAR * 2;
    const topY = PANEL_CENTER_Y + PANEL_H / 2 + FRAME_BAR / 2;
    const botY = PANEL_CENTER_Y - PANEL_H / 2 - FRAME_BAR / 2;
    addFrame(0, topY, 0, outerW, FRAME_BAR, FRAME_DEPTH);
    addFrame(0, botY, 0, outerW, FRAME_BAR, FRAME_DEPTH);
    addFrame(-(PANEL_W / 2 + FRAME_BAR / 2), PANEL_CENTER_Y, 0, FRAME_BAR, PANEL_H, FRAME_DEPTH);
    addFrame(PANEL_W / 2 + FRAME_BAR / 2, PANEL_CENTER_Y, 0, FRAME_BAR, PANEL_H, FRAME_DEPTH);

    const legTop = botY - FRAME_BAR / 2;
    const legH = Math.max(0.05, legTop - SIDEWALK_TOP);
    const legY = SIDEWALK_TOP + legH / 2;
    const legX = PANEL_W / 2 - 0.25;
    addFrame(-legX, legY, 0, 0.12, legH, 0.12);
    addFrame(legX, legY, 0, 0.12, legH, 0.12);

    haloItems.push({
      x: p.x, y: PANEL_CENTER_Y + 0.08, z: p.z, yaw: p.yaw,
      sx: 2.4, sy: 2.9, sz: 1
    });
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();

  function instanced(geometry, material, list, transparent) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      position.set(item.x, item.y, item.z);
      euler.set(0, item.yaw, 0);
      quaternion.setFromEuler(euler);
      scale.set(item.sx, item.sy, item.sz);
      mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = !transparent;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  }

  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const panelMaterial = new THREE.MeshBasicMaterial({
    map: patternMap,
    color: 0x4a4640,
    toneMapped: false
  });
  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b4247,
    roughness: 0.55,
    metalness: 0.65
  });
  const haloMaterial = new THREE.MeshBasicMaterial({
    map: glowMap,
    color: 0xffb45a,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false
  });

  instanced(boxGeometry, panelMaterial, panelItems, false);
  instanced(boxGeometry, frameMaterial, frameItems, false);
  const haloMesh = instanced(new THREE.PlaneGeometry(1, 1), haloMaterial, haloItems, true);
  if (haloMesh) haloMesh.visible = false;

  return {
    update(delta, { night }) {
      panelMaterial.color.setHex(night ? 0xfff1d2 : 0x4a4640);
      if (haloMesh) {
        haloMesh.visible = night;
        haloMaterial.opacity = night ? 0.55 : 0;
      }
    }
  };
}
