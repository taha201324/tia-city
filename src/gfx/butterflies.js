// Daytime butterflies fluttering around tree canopies in clear weather.
const FRAME = 32;
const FRAMES = 4;
const TAU = Math.PI * 2;

const MAX_TREES = 24;
const MAX_PER_TREE = 12;
const MAX_TOTAL = 144;
const SPECIES_COUNT = 3;

const EMPTY_STATE = {};

function drawButterflyFrame(ctx, ox, species, openness) {
  const cx = ox + FRAME / 2;
  const cy = FRAME / 2;
  const span = 12.5 * openness;

  const palette = [
    { fill: 'rgba(238,126,30,0.84)', stroke: 'rgba(34,24,18,0.9)', spot: 'rgba(255,244,220,0.9)', vein: 'rgba(52,32,18,0.55)' },
    { fill: 'rgba(40,38,48,0.86)', stroke: 'rgba(14,13,18,0.95)', spot: 'rgba(246,240,224,0.9)', vein: 'rgba(120,116,130,0.45)' },
    { fill: 'rgba(248,245,235,0.88)', stroke: 'rgba(74,64,54,0.86)', spot: 'rgba(32,28,26,0.9)', vein: 'rgba(150,140,126,0.5)' }
  ][species];
  const bodyColor = 'rgba(28,24,26,0.92)';

  ctx.save();
  ctx.translate(cx, cy);

  for (let side = -1; side <= 1; side += 2) {
    // Upper wing lobe.
    ctx.beginPath();
    ctx.moveTo(side * 0.9, -1.5);
    ctx.bezierCurveTo(side * span * 0.35, -11.5, side * span, -13, side * span, -5);
    ctx.bezierCurveTo(side * span, -1.2, side * span * 0.6, 0.8, side * 0.9, 1);
    ctx.closePath();
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = palette.stroke;
    ctx.stroke();

    // Lower wing lobe.
    ctx.beginPath();
    ctx.moveTo(side * 0.9, 0.6);
    ctx.bezierCurveTo(side * span * 0.5, 1.6, side * span * 0.86, 4.4, side * span * 0.78, 8.2);
    ctx.bezierCurveTo(side * span * 0.68, 11, side * span * 0.3, 9.2, side * 0.9, 3.2);
    ctx.closePath();
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.strokeStyle = palette.stroke;
    ctx.stroke();

    // Veins.
    ctx.strokeStyle = palette.vein;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(side * 1.2, -1.2);
    ctx.lineTo(side * span * 0.8, -7.4);
    ctx.moveTo(side * 1.2, 1.8);
    ctx.lineTo(side * span * 0.62, 7.2);
    ctx.stroke();

    // Wing spots.
    ctx.fillStyle = palette.spot;
    ctx.beginPath();
    ctx.arc(side * span * 0.72, -7.8, 1.05, 0, TAU);
    ctx.arc(side * span * 0.55, -3.6, 0.8, 0, TAU);
    ctx.arc(side * span * 0.52, 6.4, 0.9, 0, TAU);
    ctx.fill();
  }

  // Body, head and antennae.
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, 0.6, 1.05, 5.4, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -5, 1.25, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-0.4, -5.8);
  ctx.quadraticCurveTo(-2.4, -9, -3.2, -9.6);
  ctx.moveTo(0.4, -5.8);
  ctx.quadraticCurveTo(2.4, -9, 3.2, -9.6);
  ctx.stroke();

  ctx.restore();
}

export function create({ THREE, group, city, camera, random }) {
  const colliders = (city && city.colliders) || [];
  const trees = [];
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.type === 'tree') {
      trees.push([(c.minX + c.maxX) * 0.5, (c.minZ + c.maxZ) * 0.5]);
    }
  }

  // Deterministic shuffle so the capped selection is spread over the city.
  for (let i = trees.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const swap = trees[i];
    trees[i] = trees[j];
    trees[j] = swap;
  }

  // Preallocated flat per-butterfly data.
  const baseX = new Float32Array(MAX_TOTAL);
  const baseZ = new Float32Array(MAX_TOTAL);
  const baseY = new Float32Array(MAX_TOTAL);
  const orbitX = new Float32Array(MAX_TOTAL);
  const orbitZ = new Float32Array(MAX_TOTAL);
  const orbitY = new Float32Array(MAX_TOTAL);
  const phase = new Float32Array(MAX_TOTAL);
  const phaseY = new Float32Array(MAX_TOTAL);
  const speed = new Float32Array(MAX_TOTAL);
  const sizeArr = new Float32Array(MAX_TOTAL);
  const species = new Uint8Array(MAX_TOTAL);
  const slot = new Int32Array(MAX_TOTAL);
  const speciesCounts = [0, 0, 0];

  let total = 0;
  const treeLimit = Math.min(trees.length, MAX_TREES);
  for (let ti = 0; ti < treeLimit && total < MAX_TOTAL; ti++) {
    const tx = trees[ti][0];
    const tz = trees[ti][1];
    const canopyY = 3.5 + random() * 0.9;
    let perTree = 4 + Math.floor(random() * 5);
    if (perTree > MAX_PER_TREE) perTree = MAX_PER_TREE;
    if (total + perTree > MAX_TOTAL) perTree = MAX_TOTAL - total;
    for (let k = 0; k < perTree; k++) {
      const i = total++;
      baseX[i] = tx;
      baseZ[i] = tz;
      baseY[i] = canopyY + (random() - 0.5) * 0.5;
      orbitX[i] = 0.5 + random() * 1.3;
      orbitZ[i] = 0.5 + random() * 1.3;
      orbitY[i] = 0.35 + random() * 0.55;
      phase[i] = random() * TAU;
      phaseY[i] = random() * TAU;
      speed[i] = 0.5 + random() * 0.5;
      sizeArr[i] = 0.3 + random() * 0.14;
      const sp = i % SPECIES_COUNT;
      species[i] = sp;
      slot[i] = speciesCounts[sp]++;
    }
  }

  const textures = [];
  const meshes = [];
  const planeGeometry = new THREE.PlaneGeometry(1, 1);

  for (let sp = 0; sp < SPECIES_COUNT; sp++) {
    const canvas = document.createElement('canvas');
    canvas.width = FRAME * FRAMES;
    canvas.height = FRAME;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const openness = [1, 0.68, 0.34, 0.68];
      for (let f = 0; f < FRAMES; f++) {
        drawButterflyFrame(ctx, f * FRAME, sp, openness[f]);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.repeat.set(1 / FRAMES, 1);
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    textures.push(texture);

    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      alphaTest: 0.01,
      toneMapped: false
    });
    const count = speciesCounts[sp];
    const mesh = new THREE.InstancedMesh(planeGeometry, material, Math.max(count, 1));
    mesh.count = count;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.add(mesh);
    meshes.push(mesh);
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const tiltQuaternion = new THREE.Quaternion();
  const workQuaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();

  function writeInstances(t, cam) {
    if (cam && cam.quaternion) quaternion.copy(cam.quaternion);
    else quaternion.identity();

    for (let i = 0; i < total; i++) {
      const sp = speed[i];
      const p = t * sp + phase[i];
      const q = t * sp * 0.67 + phaseY[i];
      position.set(
        baseX[i] + Math.sin(p) * orbitX[i] + Math.sin(p * 2.1 + phaseY[i]) * 0.18,
        baseY[i] + Math.sin(q) * orbitY[i],
        baseZ[i] + Math.cos(p) * orbitZ[i] + Math.cos(q * 1.7) * 0.16
      );
      euler.set(0, 0, Math.sin(p * 1.3) * 0.22);
      tiltQuaternion.setFromEuler(euler);
      workQuaternion.copy(quaternion).multiply(tiltQuaternion);
      const s = sizeArr[i];
      scale.set(s, s, s);
      matrix.compose(position, workQuaternion, scale);
      meshes[species[i]].setMatrixAt(slot[i], matrix);
    }
    for (let sp = 0; sp < SPECIES_COUNT; sp++) {
      meshes[sp].instanceMatrix.needsUpdate = true;
    }
  }

  writeInstances(0, camera);
  group.visible = false;
  let clock = 0;

  return {
    update(delta, state = EMPTY_STATE) {
      const hour = Number.isFinite(state.hour) ? state.hour : state.night ? 0 : 12;
      const show = hour > 0.5 && state.weather === 'clear';
      group.visible = show;
      if (!show) return;

      const dt = Math.min(Math.max(delta || 0, 0), 0.1);
      clock += dt;
      const t = Number.isFinite(state.elapsed) ? state.elapsed : clock;

      // Step through the 4 flap frames on each species sheet.
      for (let sp = 0; sp < SPECIES_COUNT; sp++) {
        textures[sp].offset.x = (Math.floor(t * 10 + sp * 0.43) % FRAMES) / FRAMES;
      }

      writeInstances(t, state.camera || camera);
    }
  };
}
