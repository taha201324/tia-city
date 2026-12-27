// Very fine sunlit dust motes drifting through a small volume around the camera.
const HALF_X = 6;
const HALF_Z = 6;
const HALF_Y_DOWN = 1.5;
const HALF_Y_UP = 2;
const SPAN_X = HALF_X * 2;
const SPAN_Z = HALF_Z * 2;
const SPAN_Y = HALF_Y_DOWN + HALF_Y_UP;
const COUNT = 220;

const EMPTY_STATE = {};

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(edge0, edge1, value) {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function wrap(value, range) {
  let wrapped = value % range;
  if (wrapped < 0) wrapped += range;
  return wrapped;
}

function moteOpacity(hour, weather) {
  const dayProgress = (hour - 6) / 13.5;
  const elevation = 62 * Math.sin(dayProgress * Math.PI);
  const sunUp = smoothstep(0, 5, elevation);
  const dayAmount = smoothstep(-4, 10, elevation);
  const golden = clamp01(1 - Math.abs(elevation - 8) / 30) * sunUp;
  const weatherDim = weather === 'rain' ? 0.15 : weather === 'fog' ? 0.2 : weather === 'cloudy' ? 0.45 : 1;
  return (0.045 + 0.065 * dayAmount + 0.72 * golden) * weatherDim;
}

export function create({ THREE, group, camera, random }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,248,226,1)');
  glow.addColorStop(0.32, 'rgba(255,231,184,0.68)');
  glow.addColorStop(0.68, 'rgba(255,214,150,0.18)');
  glow.addColorStop(1, 'rgba(255,205,135,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.PointsMaterial({
    map: texture,
    color: 0xffe4b6,
    size: 0.032,
    sizeAttenuation: true,
    transparent: true,
    opacity: moteOpacity(12, 'clear'),
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    fog: false
  });

  const positions = new Float32Array(COUNT * 3);
  const velX = new Float32Array(COUNT);
  const velY = new Float32Array(COUNT);
  const velZ = new Float32Array(COUNT);
  const start = camera && camera.position ? camera.position : { x: 0, y: 1.7, z: 0 };
  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    positions[i3] = start.x + (random() * 2 - 1) * HALF_X;
    positions[i3 + 1] = start.y - HALF_Y_DOWN + random() * SPAN_Y;
    positions[i3 + 2] = start.z + (random() * 2 - 1) * HALF_Z;
    velX[i] = (random() - 0.5) * 0.11;
    velY[i] = (random() - 0.35) * 0.05;
    velZ[i] = (random() - 0.5) * 0.11;
  }

  const geometry = new THREE.BufferGeometry();
  const positionAttr = new THREE.BufferAttribute(positions, 3);
  positionAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positionAttr);

  const points = new THREE.Points(geometry, material);
  points.name = 'dust-motes';
  points.frustumCulled = false;
  group.add(points);

  const center = new THREE.Vector3(start.x, start.y, start.z);

  return {
    update(delta, state = EMPTY_STATE) {
      const dt = Math.min(Math.max(delta || 0, 0), 0.1);
      const hour = Number.isFinite(state.hour) ? state.hour : state.night ? 22.5 : 12;
      material.opacity = moteOpacity(hour, state.weather);

      const activeCamera = state.camera || camera;
      if (activeCamera && activeCamera.position) center.copy(activeCamera.position);
      const cx = center.x;
      const cy = center.y;
      const cz = center.z;
      const yBase = cy - HALF_Y_DOWN;

      for (let i = 0; i < COUNT; i++) {
        const i3 = i * 3;
        const rawX = positions[i3] + velX[i] * dt;
        const rawY = positions[i3 + 1] + velY[i] * dt;
        const rawZ = positions[i3 + 2] + velZ[i] * dt;
        positions[i3] = cx + wrap(rawX - cx + HALF_X, SPAN_X) - HALF_X;
        positions[i3 + 1] = yBase + wrap(rawY - yBase, SPAN_Y);
        positions[i3 + 2] = cz + wrap(rawZ - cz + HALF_Z, SPAN_Z) - HALF_Z;
      }
      positionAttr.needsUpdate = true;
    }
  };
}
