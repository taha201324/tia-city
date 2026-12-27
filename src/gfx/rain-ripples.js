// Expanding rain ripple rings recycled from a small fixed pool around the camera.
const POOL_SIZE = 6;
const GROUND_Y = 0.21;
const START_RADIUS = 0.12;
const MAX_RADIUS = 1.5;
const BASE_OPACITY = 0.55;
const SPAWN_MIN = 0.12;
const SPAWN_SPREAD = 0.14;
const LIFE_MIN = 0.85;
const LIFE_SPREAD = 0.45;
const SPREAD_RADIUS = 9;
const TAU = Math.PI * 2;

export function create({ THREE, group, camera, random }) {
  const geometry = new THREE.RingGeometry(0.8, 1, 28);
  geometry.rotateX(-Math.PI / 2);

  const slots = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const material = new THREE.MeshBasicMaterial({
      color: 0xb4c8d8,
      transparent: true,
      opacity: BASE_OPACITY,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'rain-ripple-' + i;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    group.add(mesh);
    slots.push({ mesh, active: false, x: 0, z: 0, age: 0, life: 1 });
  }

  let spawnTimer = 0;

  return {
    update(delta, state = {}) {
      const dt = Math.min(Math.max(delta || 0, 0), 0.1);
      const activeCamera = state.camera || camera;
      const camPos = activeCamera && activeCamera.position;

      if (state.weather !== 'rain') {
        spawnTimer = 0;
        for (let i = 0; i < POOL_SIZE; i++) {
          const slot = slots[i];
          if (!slot.active) continue;
          slot.active = false;
          slot.mesh.visible = false;
        }
        return;
      }

      const cx = camPos ? camPos.x : 0;
      const cz = camPos ? camPos.z : 0;

      for (let i = 0; i < POOL_SIZE; i++) {
        const slot = slots[i];
        if (!slot.active) continue;
        slot.age += dt;
        if (slot.age >= slot.life) {
          slot.active = false;
          slot.mesh.visible = false;
          continue;
        }
        const t = slot.age / slot.life;
        const fade = 1 - t;
        const radius = START_RADIUS + (MAX_RADIUS - START_RADIUS) * (1 - fade * fade);
        slot.mesh.position.set(slot.x, GROUND_Y, slot.z);
        slot.mesh.scale.setScalar(radius);
        slot.mesh.material.opacity = BASE_OPACITY * fade;
      }

      spawnTimer -= dt;
      if (spawnTimer > 0) return;
      spawnTimer = SPAWN_MIN + random() * SPAWN_SPREAD;

      let free = null;
      for (let i = 0; i < POOL_SIZE; i++) {
        if (!slots[i].active) {
          free = slots[i];
          break;
        }
      }
      if (!free) return;

      const angle = random() * TAU;
      const dist = 0.8 + random() * (SPREAD_RADIUS - 0.8);
      free.active = true;
      free.x = cx + Math.cos(angle) * dist;
      free.z = cz + Math.sin(angle) * dist;
      free.age = 0;
      free.life = LIFE_MIN + random() * LIFE_SPREAD;
      free.mesh.position.set(free.x, GROUND_Y, free.z);
      free.mesh.scale.setScalar(START_RADIUS);
      free.mesh.material.opacity = BASE_OPACITY;
      free.mesh.visible = true;
    }
  };
}
