import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';

const HUMAN_MODEL_URL = './assets/people/quaternius-human.glb';
const carColors = [0xc64e45, 0x3c6d9c, 0xd4d0c5, 0x252b32, 0xc49b48, 0x47745c];
const pedestrianGeometry = new THREE.CapsuleGeometry(0.24, 0.9, 4, 8);
const wheelGeometry = new THREE.CylinderGeometry(0.38, 0.38, 0.22, 18);
const wheelHubGeometry = new THREE.CylinderGeometry(0.19, 0.19, 0.235, 16);

function addPart(parent, geometry, material, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeCar(scene, x, z, direction, color, bus = false) {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.92,
    clearcoatRoughness: 0.16
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0x20262c, roughness: 0.48, metalness: 0.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111417, roughness: 0.93 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x9ca5aa, roughness: 0.28, metalness: 0.86 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x263e50,
    roughness: 0.1,
    metalness: 0.22,
    transparent: true,
    opacity: 0.72,
    transmission: 0.12,
    thickness: 0.08,
    clearcoat: 1
  });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffd88a, emissiveIntensity: 0.28 });
  const tailLightMat = new THREE.MeshStandardMaterial({ color: 0x8c1f1d, emissive: 0xe52e28, emissiveIntensity: 0.38 });

  if (bus) {
    addPart(group, new THREE.BoxGeometry(2.35, 2.65, 8.2), paint, [0, 1.65, 0]);
    addPart(group, new THREE.BoxGeometry(2.2, 0.9, 6.9), glass, [0, 2.25, -0.1]);
    addPart(group, new THREE.BoxGeometry(2.42, 0.18, 8.25), trim, [0, 0.45, 0]);
  } else {
    addPart(group, new THREE.BoxGeometry(1.96, 0.56, 4.15), paint, [0, 0.76, 0]);
    addPart(group, new THREE.BoxGeometry(1.78, 0.22, 1.1), paint, [0, 1.0, 1.42]);
    addPart(group, new THREE.BoxGeometry(1.78, 0.2, 0.85), paint, [0, 0.98, -1.52]);
    addPart(group, new THREE.BoxGeometry(1.58, 0.62, 1.9), paint, [0, 1.28, -0.24]);
    addPart(group, new THREE.BoxGeometry(1.43, 0.44, 0.055), glass, [0, 1.34, 0.73], [-0.22, 0, 0]);
    addPart(group, new THREE.BoxGeometry(1.42, 0.4, 0.05), glass, [0, 1.34, -1.18], [0.2, 0, 0]);
    for (const side of [-1, 1]) {
      addPart(group, new THREE.BoxGeometry(0.045, 0.38, 1.52), glass, [side * 0.79, 1.35, -0.22]);
      addPart(group, new THREE.BoxGeometry(0.12, 0.1, 0.22), trim, [side * 0.95, 1.28, 0.58]);
      addPart(group, new THREE.BoxGeometry(0.1, 0.1, 0.24), paint, [side * 1.02, 1.31, 0.55]);
      addPart(group, new THREE.BoxGeometry(0.055, 0.13, 0.26), trim, [side * 0.88, 0.78, 0.1]);
    }
    addPart(group, new THREE.BoxGeometry(1.86, 0.18, 0.14), trim, [0, 0.56, 2.1]);
    addPart(group, new THREE.BoxGeometry(1.86, 0.18, 0.14), trim, [0, 0.56, -2.1]);
    addPart(group, new THREE.BoxGeometry(1.8, 0.045, 0.04), trim, [0, 0.48, 0.05]);
    addPart(group, new THREE.BoxGeometry(1.8, 0.045, 0.04), trim, [0, 0.48, -0.78]);

    const dashboard = new THREE.MeshStandardMaterial({ color: 0x20272d, roughness: 0.76 });
    addPart(group, new THREE.BoxGeometry(1.55, 0.2, 0.42), dashboard, [0, 1.08, 0.7]);
    addPart(group, new THREE.BoxGeometry(0.32, 0.025, 0.18), rim, [0, 1.2, 0.66]);
    const steering = addPart(group, new THREE.TorusGeometry(0.22, 0.025, 8, 20), trim, [-0.44, 1.27, 0.47], [0, 0, 0]);
    steering.userData.isSteering = true;
  }

  const wheels = [];
  const wheelCount = bus ? 6 : 4;
  for (let i = 0; i < wheelCount; i++) {
    const wheel = new THREE.Group();
    const axleSide = i % 2 ? 1 : -1;
    const axlePosition = bus ? -2.7 + Math.floor(i / 2) * 2.7 : (i < 2 ? -1.32 : 1.32);
    const tire = addPart(wheel, wheelGeometry, rubber, [0, 0, 0], [0, 0, Math.PI / 2]);
    addPart(wheel, wheelHubGeometry, rim, [axleSide * 0.015, 0, 0], [0, 0, Math.PI / 2]);
    wheel.position.set(axleSide * (bus ? 1.1 : 0.98), 0.4, axlePosition);
    group.add(wheel);
    wheels.push(wheel);
  }

  const headlights = [];
  for (const side of [-1, 1]) {
    const headlight = addPart(group, new THREE.BoxGeometry(0.36, 0.14, 0.055), headlightMat, [side * (bus ? 0.8 : 0.66), bus ? 0.98 : 0.87, bus ? 4.12 : 2.1]);
    headlights.push(headlight);
    addPart(group, new THREE.BoxGeometry(0.34, 0.14, 0.055), tailLightMat, [side * (bus ? 0.8 : 0.66), bus ? 0.98 : 0.87, bus ? -4.12 : -2.1]);
  }

  group.position.set(x, 0, z);
  group.rotation.y = direction === 'z' ? 0 : Math.PI / 2;
  scene.add(group);

  return {
    group,
    direction,
    heading: group.rotation.y,
    speed: bus ? 3.5 : 5 + Math.random() * 3,
    driveSpeed: 0,
    lane: direction === 'z' ? x : z,
    phase: Math.random() * 220,
    wheels,
    headlights,
    isBus: bus,
    driven: false,
    parked: false,
    headlightFlashUntil: 0
  };
}

function makeFallbackPerson(scene, x, z, color, phase, index) {
  const group = new THREE.Group();
  const coat = new THREE.Mesh(pedestrianGeometry, new THREE.MeshStandardMaterial({ color, roughness: 0.88 }));
  coat.position.y = 0.94;
  coat.castShadow = true;
  coat.receiveShadow = true;
  group.add(coat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc99773, roughness: 0.82 }));
  head.position.y = 1.67;
  head.castShadow = true;
  group.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.195, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: index % 2 ? 0x342820 : 0x1e2025, roughness: 0.95 }));
  hair.position.set(0, 1.72, -0.025);
  group.add(hair);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x303944, roughness: 0.88 });
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.48, 4, 8), legMat);
    leg.position.set(side * 0.12, 0.34, 0);
    group.add(leg);
  }
  group.position.set(x, 0.05, z);
  scene.add(group);
  return {
    group, x, z, phase,
    speed: 0.65 + Math.random() * 0.35,
    baseX: x, baseZ: z,
    mixer: null, model: null,
    interactionUntil: 0
  };
}

export class CityLife {
  constructor(scene) {
    this.scene = scene;
    this.vehicles = [];
    this.people = [];
    this.signals = [];
    this.realPeopleLoaded = false;
    this.realPeopleError = null;
    this.elapsed = 0;

    for (let i = 0; i < 9; i++) {
      const lane = i % 2 ? -3.1 : 3.1;
      this.vehicles.push(makeCar(scene, lane, -105 + i * 25, 'z', carColors[i % carColors.length]));
    }
    for (let i = 0; i < 5; i++) {
      const lane = i % 2 ? 3.1 : -3.1;
      this.vehicles.push(makeCar(scene, -105 + i * 48, lane, 'x', carColors[(i + 2) % carColors.length]));
    }
    this.vehicles.push(makeCar(scene, -3.1, 65, 'z', 0x287b83, true));

    const peopleColors = [0x6a587c, 0x3f6875, 0x9a624d, 0x4c7259, 0x9b7950, 0x586b91, 0x754f55];
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (12.2 + Math.random() * 1.3);
      const z = -105 + i * 9.5;
      this.people.push(makeFallbackPerson(scene, x, z, peopleColors[i % peopleColors.length], Math.random() * Math.PI * 2, i));
    }

    for (let i = 0; i < 4; i++) this.makeSignal(i % 2 ? 13 : -13, i < 2 ? 12 : -12);
    this.peopleReady = this.loadRealPeople();
  }

  async loadRealPeople() {
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(HUMAN_MODEL_URL);
      if (!gltf.scene || !gltf.animations?.length) throw new Error('The local human asset has no rigged animation clips.');
      const walkClip = gltf.animations.find(clip => /walk/i.test(clip.name)) || gltf.animations[0];
      const runClip = gltf.animations.find(clip => /run/i.test(clip.name)) || walkClip;
      const tintColors = [0xffffff, 0xe7d8c8, 0xd4dfeb, 0xf1dfd0, 0xd7e2d1, 0xe5d9ef];
      const modelPeople = this.people.slice(0, 12);
      const sourceBounds = new THREE.Box3().setFromObject(gltf.scene);
      const sourceSize = sourceBounds.getSize(new THREE.Vector3());
      const sourceCenter = sourceBounds.getCenter(new THREE.Vector3());
      const sourceHeight = sourceSize.y;
      if (!Number.isFinite(sourceHeight) || sourceHeight < 0.1) {
        throw new Error('The rigged human GLB has invalid model bounds.');
      }
      const humanScale = 1.72 / sourceHeight;

      for (let index = 0; index < modelPeople.length; index++) {
        const person = modelPeople[index];
        const model = cloneSkinnedModel(gltf.scene);
        model.scale.multiplyScalar(humanScale);
        model.position.set(
          person.baseX - sourceCenter.x * humanScale,
          0.05 - sourceBounds.min.y * humanScale,
          person.baseZ - sourceCenter.z * humanScale
        );
        model.updateMatrixWorld(true);
        person.modelHeight = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
        model.rotation.y = Math.PI;
        model.traverse(object => {
          if (!object.isMesh) return;
          object.castShadow = true;
          object.receiveShadow = true;
          if (Array.isArray(object.material)) {
            object.material = object.material.map(source => {
              const copy = source.clone();
              if (copy.color) copy.color.multiply(new THREE.Color(tintColors[index % tintColors.length]));
              return copy;
            });
          } else if (object.material) {
            object.material = object.material.clone();
            if (object.material.color) object.material.color.multiply(new THREE.Color(tintColors[index % tintColors.length]));
          }
        });

        const mixer = new THREE.AnimationMixer(model);
        const walkAction = mixer.clipAction(walkClip);
        walkAction.setLoop(THREE.LoopRepeat, Infinity);
        walkAction.timeScale = 0.68 + Math.random() * 0.18;
        walkAction.play();

        this.scene.add(model);
        person.model = model;
        person.mixer = mixer;
        person.walkAction = walkAction;
        person.runAction = mixer.clipAction(runClip);
        person.runAction.setLoop(THREE.LoopRepeat, Infinity);
        person.runAction.timeScale = 0.9;
        person.group.visible = false;
      }

      this.realPeopleLoaded = modelPeople.length === 12;
      return this.realPeopleLoaded;
    } catch (error) {
      this.realPeopleError = error?.message || String(error);
      console.warn('TIA CITY local pedestrian asset could not be loaded:', this.realPeopleError);
      return false;
    }
  }

  makeSignal(x, z) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.5, 8), new THREE.MeshStandardMaterial({ color: 0x29333b, metalness: 0.5 }));
    pole.position.y = 2.25;
    group.add(pole);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.25, 0.42), new THREE.MeshStandardMaterial({ color: 0x20272d, roughness: 0.55 }));
    housing.position.set(0, 4.35, 0);
    group.add(housing);
    const lights = [];
    for (let i = 0; i < 3; i++) {
      const color = [0xe34c46, 0xe6b64d, 0x4bc17a][i];
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i === 0 ? 1.2 : 0.05 }));
      bulb.position.set(0, 4.72 - i * 0.37, 0.23);
      group.add(bulb);
      lights.push(bulb);
    }
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.signals.push({ lights, timer: Math.random() * 12 });
  }

  getNearestVehicle(position, maxDistance = 11) {
    let nearest = null;
    let nearestDistance = maxDistance;
    for (const vehicle of this.vehicles) {
      if (vehicle.isBus || vehicle.driven || vehicle.parked) continue;
      const distance = Math.hypot(
        vehicle.group.position.x - position.x,
        vehicle.group.position.z - position.z
      );
      if (distance < nearestDistance) {
        nearest = vehicle;
        nearestDistance = distance;
      }
    }
    return nearest ? { vehicle: nearest, distance: nearestDistance } : null;
  }

  getNearestPerson(position, maxDistance = 3.8) {
    let nearest = null;
    let nearestDistance = maxDistance;
    for (const person of this.people) {
      const target = person.model || person.group;
      if (!target.visible) continue;
      const distance = Math.hypot(target.position.x - position.x, target.position.z - position.z);
      if (distance < nearestDistance) {
        nearest = person;
        nearestDistance = distance;
      }
    }
    return nearest ? { person: nearest, distance: nearestDistance } : null;
  }

  interact(position) {
    const nearest = this.getNearestPerson(position);
    if (nearest) {
      nearest.person.interactionUntil = this.elapsed + 1.8;
      nearest.person.walkAction?.stop();
      return { type: 'person', message: 'به عابر شهر سلام کردی' };
    }
    const vehicle = this.getNearestVehicle(position, 5.2);
    if (vehicle) {
      vehicle.vehicle.headlightFlashUntil = this.elapsed + 1.4;
      return { type: 'vehicle', message: 'چراغ خودرو چشمک زد' };
    }
    return { type: 'none', message: 'چیزی در محدوده تعامل نیست' };
  }

  enterVehicle(vehicle) {
    if (!vehicle || vehicle.isBus || vehicle.driven || vehicle.parked) return false;
    vehicle.driven = true;
    vehicle.driveSpeed = 0;
    vehicle.heading = vehicle.group.rotation.y;
    return true;
  }

  exitVehicle(vehicle) {
    if (!vehicle) return;
    vehicle.driven = false;
    vehicle.parked = true;
    vehicle.driveSpeed = 0;
  }

  driveVehicle(vehicle, delta, keys, player) {
    if (!vehicle || !vehicle.driven) return;
    const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    const steer = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const braking = keys.has('Space');
    if (braking) vehicle.driveSpeed = THREE.MathUtils.damp(vehicle.driveSpeed, 0, 11, delta);
    else {
      const acceleration = forward > 0 ? 10.5 : forward < 0 ? 6.5 : 0;
      vehicle.driveSpeed += forward * acceleration * delta;
      vehicle.driveSpeed = THREE.MathUtils.damp(vehicle.driveSpeed, 0, forward ? 0.7 : 1.5, delta);
    }
    vehicle.driveSpeed = THREE.MathUtils.clamp(vehicle.driveSpeed, -5.2, 23);
    const steeringStrength = Math.min(1, Math.abs(vehicle.driveSpeed) / 5.5);
    vehicle.heading += steer * steeringStrength * delta * 1.15 * (vehicle.driveSpeed < 0 ? -1 : 1);
    vehicle.group.rotation.y = vehicle.heading;

    const direction = new THREE.Vector3(Math.sin(vehicle.heading), 0, Math.cos(vehicle.heading));
    const nextX = vehicle.group.position.x + direction.x * vehicle.driveSpeed * delta;
    const nextZ = vehicle.group.position.z + direction.z * vehicle.driveSpeed * delta;
    if (!player.collides(nextX, nextZ, 1.15)) {
      vehicle.group.position.x = THREE.MathUtils.clamp(nextX, -202, 202);
      vehicle.group.position.z = THREE.MathUtils.clamp(nextZ, -202, 202);
    } else {
      vehicle.driveSpeed = 0;
    }

    for (const wheel of vehicle.wheels) wheel.rotation.x -= vehicle.driveSpeed * delta / 0.38;
    player.position.set(vehicle.group.position.x, 0, vehicle.group.position.z);
  }

  update(delta, elapsed, playerPosition) {
    this.elapsed = elapsed;
    for (const vehicle of this.vehicles) {
      if (vehicle.driven || vehicle.parked) continue;
      vehicle.phase += vehicle.speed * delta;
      const range = 112;
      const offset = (vehicle.phase % (range * 2)) - range;
      if (vehicle.direction === 'z') vehicle.group.position.z = offset;
      else vehicle.group.position.x = offset;
      for (const wheel of vehicle.wheels) wheel.rotation.x -= vehicle.speed * delta / 0.38;
    }

    const personPositions = [];
    for (const person of this.people) {
      person.phase += delta * person.speed;
      const zOffset = Math.sin(person.phase * 0.24) * 7.5;
      const xOffset = Math.sin(person.phase) * 0.28;
      const movingForward = Math.cos(person.phase * 0.24) > 0;
      const x = person.baseX + xOffset;
      let z = person.baseZ + zOffset;
      let avoidanceX = 0;
      let avoidanceZ = 0;

      for (const other of personPositions) {
        const dx = x - other.x;
        const dz = z - other.z;
        const distanceSq = dx * dx + dz * dz;
        if (distanceSq > 0 && distanceSq < 1.6 * 1.6) {
          const distance = Math.sqrt(distanceSq);
          const push = (1.6 - distance) * 0.35;
          avoidanceX += dx / distance * push;
          avoidanceZ += dz / distance * push;
        }
      }
      personPositions.push({ x, z });
      z += avoidanceZ;

      const interactionActive = person.interactionUntil > elapsed;
      const distance = playerPosition ? Math.hypot(playerPosition.x - x, playerPosition.z - z) : 0;
      const target = person.model || person.group;
      target.position.set(x + avoidanceX, 0.05, z);

      if (person.model) {
        person.model.rotation.y = interactionActive && playerPosition
          ? Math.atan2(playerPosition.x - x, playerPosition.z - z)
          : (movingForward ? Math.PI : 0);
        person.model.visible = distance < 145;
        if (person.mixer && !interactionActive) person.mixer.update(delta);
        if (interactionActive) {
          person.walkAction?.stop();
          person.model.rotation.y = Math.atan2(playerPosition.x - x, playerPosition.z - z);
        } else if (person.walkAction && !person.walkAction.isRunning()) {
          person.walkAction.play();
        }
      } else {
        person.group.position.y = 0.05 + Math.abs(Math.sin(person.phase * 4)) * 0.025;
        person.group.rotation.y = interactionActive && playerPosition
          ? Math.atan2(playerPosition.x - x, playerPosition.z - z)
          : (movingForward ? Math.PI : 0);
        person.group.visible = true;
      }
    }

    for (const vehicle of this.vehicles) {
      const flash = vehicle.headlightFlashUntil > elapsed;
      const intensity = flash ? 3.5 : 0.28;
      for (const headlight of vehicle.headlights) headlight.material.emissiveIntensity = intensity;
    }

    for (const signal of this.signals) {
      signal.timer += delta;
      const phase = Math.floor(signal.timer / 5) % 3;
      signal.lights.forEach((light, index) => {
        light.material.emissiveIntensity = index === phase ? 1.25 : 0.04;
      });
    }
  }
}
