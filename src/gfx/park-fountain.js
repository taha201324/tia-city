// Small park fountain with circular base, central jet and looping water particles.
// Billboarded sprite particles (#a0e0ff, 0.1 m) in a pre‑allocated pool.
// Persian label "فواره" rendered as a 3D Sprite in camera space at top‑right.
// Position at (44.9, 44.9) – a clear lawn spot in the park outside the existing fountain (r≈3.3),
// benches (r≈9.8), flower beds (r≈12.5), TIA LAB (x/z 82..128) and roads.
export function create({ THREE, group, city, camera, random }) {
  const TAU = Math.PI * 2;
  const BASE_RADIUS = 2;
  const BASE_HEIGHT = 0.2;
  const JET_RADIUS = 0.15;
  const JET_HEIGHT = 0.3;
  const PARTICLE_COUNT = 96; // Under 6 drawables, well under 40k tris
  const PARTICLE_SIZE = 0.1;
  const PARTICLE_COLOR = 0xa0e0ff;
  const PARK_CENTER_X = 35;
  const PARK_CENTER_Z = 35;
  const EXISTING_FOUNTAIN_RADIUS = 3.3;
  const BENCH_RADIUS = 9.8;
  const FLOWER_BED_RADIUS = 12.5;
  const TIA_LAB_MIN = 82;
  const TIA_LAB_MAX = 128;
  const ROAD_LINES = [-140, -70, 0, 70, 140];

  // 1. Find a clear spot for the fountain (start with 44.9, 44.9)
  const candidates = [
    [44.9, 44.9],
    [44.9, -44.9],
    [-44.9, 44.9],
    [-44.9, -44.9],
    [44.9, 0],
    [0, 44.9],
    [44.9, 35],
    [35, 44.9]
  ];

  let fx = 44.9, fz = 44.9;
  let found = false;
  for (let i = 0; i < candidates.length; i++) {
    const [cx, cz] = candidates[i];
    const distToCenter = Math.hypot(cx - PARK_CENTER_X, cz - PARK_CENTER_Z);
    const distToExistingFountain = Math.hypot(cx - PARK_CENTER_X, cz - PARK_CENTER_Z) - EXISTING_FOUNTAIN_RADIUS;
    const distToBenches = distToCenter - BENCH_RADIUS;
    const distToFlowerBeds = distToCenter - FLOWER_BED_RADIUS;

    // Check TIA LAB clearance
    const overlapsLab = cx > TIA_LAB_MIN && cx < TIA_LAB_MAX && cz > TIA_LAB_MIN && cz < TIA_LAB_MAX;
    if (overlapsLab) continue;

    // Check roads
    const nearRoadX = ROAD_LINES.some(l => Math.abs(cx - l) < 8);
    const nearRoadZ = ROAD_LINES.some(l => Math.abs(cz - l) < 8);
    if (nearRoadX || nearRoadZ) continue;

    // Check colliders (buildings, etc.)
    const colliders = city.colliders || [];
    let blocked = false;
    for (let j = 0; j < colliders.length; j++) {
      const c = colliders[j];
      if (c.type !== 'building' && c.type !== 'tree' && c.type !== 'bench' && c.type !== 'traffic-light') continue;
      const centerX = (c.minX + c.maxX) / 2;
      const centerZ = (c.minZ + c.maxZ) / 2;
      const radius = Math.hypot(cx - centerX, cz - centerZ);
      if (radius < c.maxX - c.minX + c.maxZ - c.minZ + 2) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Check distance from existing park features
    if (distToExistingFountain < 2) continue; // Too close to existing fountain
    if (distToBenches < 2) continue; // Too close to benches
    if (distToFlowerBeds < 2) continue; // Too close to flower beds

    fx = cx;
    fz = cz;
    found = true;
    break;
  }

  // 2. Base geometry
  const baseGeometry = new THREE.CylinderGeometry(BASE_RADIUS, BASE_RADIUS, BASE_HEIGHT, 24);
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.8, metalness: 0.2 });
  const base = new THREE.Mesh(baseGeometry, baseMaterial);
  base.position.set(fx, BASE_HEIGHT / 2, fz);
  group.add(base);

  // 3. Central jet
  const jetGeometry = new THREE.CylinderGeometry(JET_RADIUS, JET_RADIUS, JET_HEIGHT, 12);
  const jetMaterial = new THREE.MeshBasicMaterial({ color: 0x4a90e2 });
  const jet = new THREE.Mesh(jetGeometry, jetMaterial);
  jet.position.set(fx, BASE_HEIGHT + JET_HEIGHT / 2, fz);
  group.add(jet);

  // 4. Particle pool (InstancedMesh)
  const particleGeometry = new THREE.PlaneGeometry(PARTICLE_SIZE, PARTICLE_SIZE);
  const particleMaterial = new THREE.MeshBasicMaterial({
    color: PARTICLE_COLOR,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const particles = new THREE.InstancedMesh(particleGeometry, particleMaterial, PARTICLE_COUNT);
  particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particles.frustumCulled = false;
  particles.name = 'park-fountain-particles';
  group.add(particles);

  // 5. Particle state (pre-allocated)
  const angles = new Float32Array(PARTICLE_COUNT);
  const radii = new Float32Array(PARTICLE_COUNT);
  const heights = new Float32Array(PARTICLE_COUNT);
  const speeds = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    angles[i] = random() * TAU;
    radii[i] = 0.5 + random() * 1.5; // Radius from fountain center
    heights[i] = 0.1 + random() * 0.4; // Height above ground
    speeds[i] = 0.8 + random() * 1.2; // Animation speed
  }

  // 6. Billboard matrices (reused)
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  // 7. Persian label as 3D Sprite (positioned in world space at the fountain)
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.direction = 'rtl';
  ctx.font = 'bold 48px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('فواره', 240, 32);

  const labelTexture = new THREE.CanvasTexture(canvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;

  const labelMaterial = new THREE.SpriteMaterial({
    map: labelTexture,
    transparent: true,
    depthTest: false,
    opacity: 0.9,
    renderOrder: 1000
  });

  const labelSprite = new THREE.Sprite(labelMaterial);
  labelSprite.scale.set(4, 1, 1);
  labelSprite.position.set(fx, BASE_HEIGHT + 0.5, fz);
  labelSprite.frustumCulled = false;
  group.add(labelSprite);

  // 8. Update function (no allocations)
  const clock = { value: 0 };

  return {
    update(delta, { night, hour, weather, quality, elapsed, camera }) {
      // Clamp delta to avoid spiral
      const dt = Math.min(Math.max(delta || 0, 0), 0.25);
      clock.value += dt;
      const t = clock.value;

      // Update particles
      const baseX = fx, baseZ = fz;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        angles[i] += speeds[i] * dt;
        if (angles[i] > TAU) angles[i] -= TAU;

        // Looping circular motion
        const angle = angles[i];
        const radius = radii[i];
        const x = baseX + Math.cos(angle) * radius;
        const z = baseZ + Math.sin(angle) * radius;

        position.set(x, heights[i], z);
        quaternion.copy(camera.quaternion);
        scale.set(PARTICLE_SIZE, PARTICLE_SIZE, PARTICLE_SIZE);
        matrix.compose(position, quaternion, scale);
        particles.setMatrixAt(i, matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      // Update label orientation to face camera (billboard)
      if (camera) {
        labelSprite.quaternion.copy(camera.quaternion);
      }
    }
  };
}