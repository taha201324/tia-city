import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';

const HUMAN_MODEL_URL = 'https://grab3d.com/dl/man-in-t-shirt-rigged/man-in-t-shirt-rigged.glb';
const carColors = [0xc64e45, 0x3c6d9c, 0xd4d0c5, 0x252b32, 0xc49b48, 0x47745c];
const carGeometry = new THREE.BoxGeometry(1.9, 0.72, 4.1);
const wheelGeometry = new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12);
const pedestrianGeometry = new THREE.CapsuleGeometry(0.24, 0.9, 4, 8);

function makeCar(scene, x, z, direction, color, bus = false) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(bus ? new THREE.BoxGeometry(2.35, 2.65, 8.2) : carGeometry, new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.16 }));
  body.position.y = bus ? 1.65 : 0.8;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(bus ? 2.22 : 1.65, bus ? 0.85 : 0.42, bus ? 5.5 : 2.1), new THREE.MeshPhysicalMaterial({ color: 0x263e50, roughness: 0.12, metalness: 0.32, clearcoat: 0.8 }));
  glass.position.set(0, bus ? 2.15 : 1.15, bus ? -0.25 : -0.25);
  group.add(glass);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x171a1d, roughness: 0.9 });
  const wheelCount = bus ? 6 : 4;
  for (let i = 0; i < wheelCount; i++) {
    const wheel = new THREE.Mesh(wheelGeometry, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(i % 2 ? 1 : -1, 0.42, bus ? -2.7 + Math.floor(i / 2) * 2.7 : (i < 2 ? -1.25 : 1.25));
    wheel.scale.setScalar(bus ? 1.15 : 1);
    group.add(wheel);
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c7, emissive: 0xffd17c, emissiveIntensity: 0.35 });
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), lampMat);
    lamp.position.set(side * (bus ? 0.78 : 0.62), bus ? 0.95 : 0.82, 2.06);
    group.add(lamp);
  }
  group.position.set(x, 0, z);
  group.rotation.y = direction === 'z' ? 0 : Math.PI / 2;
  scene.add(group);
  return { group, direction, speed: bus ? 3.5 : 5 + Math.random() * 3, lane: direction === 'z' ? x : z, phase: Math.random() * 220 };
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
  return { group, x, z, phase, speed: 0.65 + Math.random() * 0.35, baseX: x, baseZ: z, mixer: null, model: null };
}

export class CityLife {
  constructor(scene) {
    this.scene = scene;
    this.vehicles = [];
    this.people = [];
    this.signals = [];
    this.realPeopleLoaded = false;
    this.realPeopleError = null;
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
      if (!gltf.scene || !gltf.animations?.length) throw new Error('The human asset has no rigged animation clips.');
      const walkClip = gltf.animations.find(clip => /walk/i.test(clip.name)) || gltf.animations[0];
      const runClip = gltf.animations.find(clip => /run/i.test(clip.name)) || walkClip;
      const tintColors = [0xffffff, 0xe7d8c8, 0xd4dfeb, 0xf1dfd0, 0xd7e2d1, 0xe5d9ef];
      const modelPeople = this.people.slice(0, 12);

      for (let index = 0; index < modelPeople.length; index++) {
        const person = modelPeople[index];
        const model = cloneSkinnedModel(gltf.scene);
        model.scale.setScalar(1);
        model.position.set(person.baseX, 0.05, person.baseZ);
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

      this.realPeopleLoaded = true;
      if (window.TIA_CITY_TEST) window.TIA_CITY_TEST.realPeopleLoaded = true;
      return true;
    } catch (error) {
      this.realPeopleError = error?.message || String(error);
      if (window.TIA_CITY_TEST) window.TIA_CITY_TEST.realPeopleError = this.realPeopleError;
      console.warn('TIA CITY realistic pedestrian asset could not be loaded:', this.realPeopleError);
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

  update(delta, elapsed, playerPosition) {
    for (const vehicle of this.vehicles) {
      vehicle.phase += vehicle.speed * delta;
      const range = 112;
      const offset = (vehicle.phase % (range * 2)) - range;
      if (vehicle.direction === 'z') vehicle.group.position.z = offset;
      else vehicle.group.position.x = offset;
    }

    for (const person of this.people) {
      person.phase += delta * person.speed;
      const zOffset = Math.sin(person.phase * 0.24) * 7.5;
      const xOffset = Math.sin(person.phase) * 0.28;
      const movingForward = Math.cos(person.phase * 0.24) > 0;
      const x = person.baseX + xOffset;
      const z = person.baseZ + zOffset;
      const distance = playerPosition ? Math.hypot(playerPosition.x - x, playerPosition.z - z) : 0;

      if (person.model) {
        person.model.position.set(x, 0.05, z);
        person.model.rotation.y = movingForward ? Math.PI : 0;
        person.model.visible = distance < 145;
        if (person.mixer) person.mixer.update(delta);
        if (person.walkAction && person.runAction && person.runAction.isRunning()) {
          person.runAction.stop();
          person.walkAction.play();
        }
      } else {
        person.group.position.set(x, 0.05 + Math.abs(Math.sin(person.phase * 4)) * 0.025, z);
        person.group.rotation.y = movingForward ? Math.PI : 0;
        person.group.visible = !person.model;
      }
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
