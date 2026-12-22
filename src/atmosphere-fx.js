import * as THREE from 'three';

// Ambient life and weather effects that need no assets: birds, drifting leaves, lightning and passing
// cloud shadows (a slow sun dimming). All motion is frozen when window.__TIA_CAPTURE_MODE is set so visual
// tests stay deterministic.

const BIRD_COUNT = 26;
const LEAF_COUNT = 260;
const LEAF_BOX = 46;
const LEAF_COLORS = [0xb86a2a, 0xc9892f, 0x9a7a2c, 0x7d8a33, 0xa5472b];

function noise1(t) {
  // Smooth pseudo-random in [0,1] from a few sines (no state, deterministic).
  return 0.5 + 0.5 * (Math.sin(t * 0.37) * 0.5 + Math.sin(t * 0.91 + 1.3) * 0.3 + Math.sin(t * 2.1 + 4.1) * 0.2);
}

export function createAtmosphereFx(scene, { vents = [] } = {}) {
  // Birds: one instanced V-shaped mesh, wings flap by scaling the instance on Y.
  const birdGeometry = new THREE.BufferGeometry();
  birdGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    0, 0, 0.35,  -1.0, 0.28, -0.1,  0, 0, -0.4,
    0, 0, 0.35,  0, 0, -0.4,  1.0, 0.28, -0.1
  ]), 3));
  birdGeometry.computeVertexNormals();
  const birdMaterial = new THREE.MeshBasicMaterial({ color: 0x20262b, side: THREE.DoubleSide, fog: true });
  const birds = new THREE.InstancedMesh(birdGeometry, birdMaterial, BIRD_COUNT);
  birds.frustumCulled = false;
  birds.name = 'birds';
  birds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(birds);
  const birdData = Array.from({ length: BIRD_COUNT }, (_, i) => ({
    radius: 110 + (i * 37) % 120,
    height: 55 + (i * 53) % 55,
    speed: (0.05 + ((i * 29) % 11) / 220) * (i % 2 ? 1 : -1),
    phase: i * 2.399,
    flap: 7 + (i % 5),
    scale: 0.55 + ((i * 13) % 7) / 14
  }));
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const axisY = new THREE.Vector3(0, 1, 0);

  // Leaves: points in a box around the camera, falling and swaying.
  const leafGeometry = new THREE.BufferGeometry();
  const leafPositions = new Float32Array(LEAF_COUNT * 3);
  const leafColors = new Float32Array(LEAF_COUNT * 3);
  const leafColor = new THREE.Color();
  for (let i = 0; i < LEAF_COUNT; i++) {
    leafPositions[i * 3] = (Math.random() - 0.5) * LEAF_BOX;
    leafPositions[i * 3 + 1] = Math.random() * 14;
    leafPositions[i * 3 + 2] = (Math.random() - 0.5) * LEAF_BOX;
    leafColor.setHex(LEAF_COLORS[i % LEAF_COLORS.length]);
    leafColors.set([leafColor.r, leafColor.g, leafColor.b], i * 3);
  }
  leafGeometry.setAttribute('position', new THREE.BufferAttribute(leafPositions, 3));
  leafGeometry.setAttribute('color', new THREE.BufferAttribute(leafColors, 3));
  // Fixed pixel size: world-size points became huge squares when close to the camera.
  const leaves = new THREE.Points(leafGeometry, new THREE.PointsMaterial({ size: 2.4, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
  leaves.frustumCulled = false;
  leaves.name = 'leaves';
  scene.add(leaves);

  // Street steam: soft additive puffs rising from the nearest manholes.
  const STEAM_VENTS = 10, PUFFS = 7;
  const steamGeometry = new THREE.BufferGeometry();
  const steamPositions = new Float32Array(STEAM_VENTS * PUFFS * 3);
  const steamColors = new Float32Array(STEAM_VENTS * PUFFS * 3);
  steamGeometry.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
  steamGeometry.setAttribute('color', new THREE.BufferAttribute(steamColors, 3));
  const steamCanvas = document.createElement('canvas');
  steamCanvas.width = steamCanvas.height = 64;
  {
    const ctx = steamCanvas.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const steam = new THREE.Points(steamGeometry, new THREE.PointsMaterial({
    size: 1.6, map: new THREE.CanvasTexture(steamCanvas), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
  }));
  steam.frustumCulled = false;
  steam.name = 'street-steam';
  scene.add(steam);
  let nearVents = [];
  let ventTimer = 0;

  // Aircraft warning beacon on a mast above the TIA LAB tower roof (blinks red).
  const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0xff2a1e, fog: false });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), beaconMaterial);
  beacon.position.set(105, 79, 105);
  beacon.name = 'tower-beacon';
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 9, 6), new THREE.MeshStandardMaterial({ color: 0x555b62, roughness: 0.6, metalness: 0.5 }));
  mast.position.set(105, 74.5, 105);
  scene.add(beacon, mast);

  const lightning = { next: 9, flash: 0, bolt: 0 };
  const frozen = () => Boolean(window.__TIA_CAPTURE_MODE);

  return {
    lightning,
    sunFactor: 1,
    update(delta, elapsed, { center, weather, night, indoors, low = false }) {
      const capture = frozen();
      const t = capture ? 0 : elapsed;

      // Birds: daytime, not in rain/fog, not inside the tower.
      birds.visible = !low && !night && !indoors && (weather === 'clear' || weather === 'cloudy');
      if (birds.visible) {
        for (let i = 0; i < BIRD_COUNT; i++) {
          const b = birdData[i];
          const angle = b.phase + t * b.speed;
          position.set(center.x + Math.cos(angle) * b.radius, b.height + Math.sin(t * 0.4 + i) * 4, center.z + Math.sin(angle) * b.radius);
          const heading = -angle + (b.speed > 0 ? -Math.PI / 2 : Math.PI / 2);
          quaternion.setFromAxisAngle(axisY, heading);
          const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * b.flap + i));
          scale.set(b.scale * 1.4, b.scale * flap * 1.4, b.scale * 1.4);
          matrix.compose(position, quaternion, scale);
          birds.setMatrixAt(i, matrix);
        }
        birds.instanceMatrix.needsUpdate = true;
      }

      // Leaves: only in dry daylight outdoors.
      leaves.visible = !low && !night && !indoors && (weather === 'clear' || weather === 'cloudy');
      if (leaves.visible) {
        const array = leafGeometry.attributes.position.array;
        const half = LEAF_BOX / 2;
        for (let i = 0; i < LEAF_COUNT; i++) {
          const k = i * 3;
          if (!capture) {
            array[k] += Math.sin(elapsed * 0.9 + i) * 0.45 * delta + 0.9 * delta;
            array[k + 1] -= (0.35 + (i % 5) * 0.08) * delta;
            array[k + 2] += Math.cos(elapsed * 0.7 + i * 1.3) * 0.4 * delta;
          }
          if (array[k + 1] < 0.02) array[k + 1] = 12 + (i % 7);
          if (array[k] > half) array[k] -= LEAF_BOX; else if (array[k] < -half) array[k] += LEAF_BOX;
          if (array[k + 2] > half) array[k + 2] -= LEAF_BOX; else if (array[k + 2] < -half) array[k + 2] += LEAF_BOX;
        }
        leafGeometry.attributes.position.needsUpdate = true;
        leaves.position.set(center.x, 0, center.z);
      }

      // Steam: refresh the nearest vents once a second, then animate puffs rising and fading.
      ventTimer -= delta;
      if (ventTimer <= 0 && vents.length) {
        ventTimer = 1;
        nearVents = vents.map(v => ({ v, d: (v[0] - center.x) ** 2 + (v[1] - center.z) ** 2 }))
          .filter(entry => entry.d < 80 * 80).sort((a, b) => a.d - b.d).slice(0, STEAM_VENTS).map(entry => entry.v);
      }
      steam.visible = !low && !indoors && nearVents.length > 0;
      beacon.visible = mast.visible = !low;
      if (steam.visible) {
        const strength = weather === 'rain' || weather === 'fog' || night ? 0.32 : 0.14;
        for (let v = 0; v < STEAM_VENTS; v++) {
          const vent = nearVents[v];
          for (let k = 0; k < PUFFS; k++) {
            const idx = (v * PUFFS + k) * 3;
            if (!vent) { steamColors[idx] = steamColors[idx + 1] = steamColors[idx + 2] = 0; continue; }
            const life = capture ? (k + 0.5) / PUFFS : ((t * 0.22 + k / PUFFS + v * 0.13) % 1);
            steamPositions[idx] = vent[0] + Math.sin(life * 6 + k + v) * 0.35 * life;
            steamPositions[idx + 1] = 0.1 + life * 3.6;
            steamPositions[idx + 2] = vent[1] + Math.cos(life * 5 + k * 2 + v) * 0.35 * life;
            const a = Math.sin(life * Math.PI) * strength;
            steamColors[idx] = steamColors[idx + 1] = steamColors[idx + 2] = a;
          }
        }
        steamGeometry.attributes.position.needsUpdate = true;
        steamGeometry.attributes.color.needsUpdate = true;
      }

      // Beacon blink (2 s cycle, on for 0.5 s); always on in capture mode for stable screenshots.
      beaconMaterial.color.setHex(capture || (elapsed % 2) < 0.5 ? 0xff2a1e : 0x3a0d0a);

      // Lightning: random strikes in rain; flash decays quickly with a double flicker.
      if (weather === 'rain' && !indoors && !capture) {
        lightning.next -= delta;
        if (lightning.next <= 0) {
          lightning.flash = 1;
          lightning.next = 7 + Math.random() * 18;
        }
      }
      lightning.flash = Math.max(0, lightning.flash - delta * 3.2);
      lightning.bolt = lightning.flash > 0 ? lightning.flash * (0.6 + 0.4 * Math.abs(Math.sin(elapsed * 60))) : 0;

      // Passing cloud shadows: the sun dims smoothly by up to ~22% under clouds.
      this.sunFactor = weather === 'clear' || weather === 'cloudy' ? 1 - 0.22 * Math.max(0, noise1(t * 0.08) - 0.45) / 0.55 * (weather === 'cloudy' ? 1 : 0.7) : 1;
    }
  };
}
