import * as THREE from 'three';
import { buildSpatialGrid, querySpatialGrid, circleIntersectsAABB, resolveCircleAgainstBoxes } from './collision.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { decimateByClustering } from './lod.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';
import { signalStateAt, redLightDecision, junctionBlocked, nextIntersectionAlong, groupVehiclesByLane, activeAfterDensity, normalizeDensityFactor, STOP_LINE_CLEARANCE } from './traffic.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { collisionDamageForSpeed } from './vehicle-physics.js';

// CC0 vehicles by Kenney (assets/models/kenney, see CREDITS.md). Wheels are separate nodes, so they spin and steer.
const KENNEY_VEHICLE_ASSETS = [
  { name: 'truck-red', length: 4.3, url: new URL('../assets/models/kenney/vehicle-truck-red.glb', import.meta.url).href },
  { name: 'truck-green', length: 4.3, url: new URL('../assets/models/kenney/vehicle-truck-green.glb', import.meta.url).href },
  { name: 'truck-yellow', length: 4.3, url: new URL('../assets/models/kenney/vehicle-truck-yellow.glb', import.meta.url).href },
  { name: 'truck-purple', length: 4.3, url: new URL('../assets/models/kenney/vehicle-truck-purple.glb', import.meta.url).href },
  { name: 'motorcycle', length: 2.1, url: new URL('../assets/models/kenney/vehicle-motorcycle.glb', import.meta.url).href }
];

const REAL_PEOPLE_ASSETS = [
  { name: 'casual-man', url: new URL('../assets/people-real/casual-man.glb', import.meta.url).href },
  { name: 'casual-woman', url: new URL('../assets/people-real/casual-woman.glb', import.meta.url).href },
  { name: 'business-man', url: new URL('../assets/people-real/business-man.glb', import.meta.url).href },
  { name: 'business-woman', url: new URL('../assets/people-real/business-woman.glb', import.meta.url).href },
  { name: 'construction-worker', url: new URL('../assets/people-real/construction-worker.glb', import.meta.url).href },
  { name: 'doctor', url: new URL('../assets/people-real/doctor.glb', import.meta.url).href }
];

const HUMAN_MODEL_URL = new URL('../assets/people/quaternius-human.glb', import.meta.url).href;

function loadGLTFWithTimeout(loader, url, label, timeoutMs = 30000) {
  let timeoutId;
  return Promise.race([
    loader.loadAsync(url),
    new Promise((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(label + ' model timed out after ' + timeoutMs + 'ms')), timeoutMs);
    })
  ]).finally(() => clearTimeout(timeoutId));
}
const CAR_COLORS = [0xd8d9da, 0x2a2d31, 0x8f979d, 0xb43a34, 0x2f5680, 0xc9b28c, 0x3f6a55, 0x6e7377];
const SKIN_TONES = [0xf0c8a0, 0xd9a878, 0xb98a60, 0x8d6242, 0xf5d6b8];
const HAIR_TONES = [0x221913, 0x3b2a1c, 0x5a3c25, 0x87673d, 0x161616, 0x6b5a4b];
const SHIRT_TONES = [0x4c6a8b, 0x8a4a4a, 0x4d785d, 0xd4cdbf, 0x6a557b, 0xcc8738, 0x2f3b4a, 0xb1584e, 0x3e7d8a, 0xa2aab1];
const PANTS_TONES = [0x2b3440, 0x393d44, 0x1f2329, 0x463d35, 0x31455c, 0x595247];
const SHOE_TONES = [0x1a1a1c, 0x3a2a20, 0x2a2f36, 0x574e44];
const CAR_TYPES = ['sedan', 'hatch', 'sedan', 'van', 'sedan', 'hatch'];

function colored(geometry, color) {
  const count = geometry.attributes.position.count;
  const array = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    array[i * 3] = color.r;
    array[i * 3 + 1] = color.g;
    array[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(array, 3));
  return geometry;
}

function mergeColored(parts) {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return merged;
}

function boxPart(w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0) {
  const geometry = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  geometry.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(1, 1, 1)
  ));
  if (color) colored(geometry, color);
  return geometry;
}

function extrudePart(points, width, color, bevel = 0.025) {
  const shape = new THREE.Shape();
  points.forEach(([z, y], index) => {
    if (index === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  });
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    steps: 1
  });
  geometry.translate(0, 0, -width / 2);
  geometry.rotateY(-Math.PI / 2);
  // ExtrudeGeometry is non-indexed; drop its UVs so all merged parts share attributes.
  geometry.deleteAttribute('uv');
  for (const boxed of [geometry]) {
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', boxed.attributes.position);
    clean.setAttribute('normal', boxed.attributes.normal);
    if (color) colored(clean, color);
    boxed.dispose();
    return clean;
  }
  return geometry;
}

function cleanBox(geometry, color) {
  geometry.deleteAttribute('uv');
  return geometry;
}

function makeWheelGeometry(radius, width) {
  const tire = new THREE.CylinderGeometry(radius, radius, width, 20, 1).toNonIndexed();
  tire.rotateZ(Math.PI / 2);
  tire.deleteAttribute('uv');
  colored(tire, new THREE.Color(0x16181b));
  const rim = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.012, 16, 1).toNonIndexed();
  rim.rotateZ(Math.PI / 2);
  rim.deleteAttribute('uv');
  colored(rim, new THREE.Color(0xb8bec2));
  const hub = new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.026, 10, 1).toNonIndexed();
  hub.rotateZ(Math.PI / 2);
  hub.deleteAttribute('uv');
  colored(hub, new THREE.Color(0x30353a));
  // Five spokes and a brake disc make the wheel read as an alloy wheel, not a flat disc.
  const parts = [tire, rim, hub];
  const disc = new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width * 0.5, 14, 1).toNonIndexed();
  disc.rotateZ(Math.PI / 2);
  disc.deleteAttribute('uv');
  colored(disc, new THREE.Color(0x6a6f74));
  parts.push(disc);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.BoxGeometry(width + 0.03, radius * 0.5, radius * 0.1).toNonIndexed();
    spoke.translate(0, radius * 0.3, 0);
    spoke.rotateX((i / 5) * Math.PI * 2);
    spoke.deleteAttribute('uv');
    colored(spoke, new THREE.Color(0xd8dde0));
    parts.push(spoke);
  }
  return mergeColored(parts);
}

const WHEEL_CACHE = new Map();
function getWheelGeometry(radius, width) {
  const key = radius + ':' + width;
  if (!WHEEL_CACHE.has(key)) WHEEL_CACHE.set(key, makeWheelGeometry(radius, width));
  return WHEEL_CACHE.get(key);
}

const CAR_SHARED_MATERIALS = {
  trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x1f3345, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.5, depthWrite: false, ior: 1.5, specularIntensity: 1, reflectivity: 0.7, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8 }),
  wheels: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.3 }),
  hub: new THREE.MeshStandardMaterial({ color: 0x2a3036, roughness: 0.5, metalness: 0.5 })
};

const paintMaterialCache = new Map();
const kenneyPaintMaterials = [];
// Rain: wet paint is glossier and reflects the environment more (clearcoat water film).
export function setVehiclesWet(wet) {
  for (const material of paintMaterialCache.values()) {
    material.roughness = wet ? 0.14 : 0.26;
    material.clearcoatRoughness = wet ? 0.03 : 0.08;
    material.envMapIntensity = wet ? 2.2 : 1.5;
  }
  for (const material of kenneyPaintMaterials) {
    material.roughness = wet ? 0.16 : 0.3;
    material.clearcoatRoughness = wet ? 0.04 : 0.1;
    material.envMapIntensity = wet ? 2.2 : 1.5;
  }
  CAR_SHARED_MATERIALS.glass.envMapIntensity = wet ? 2.4 : 1.8;
}

function getPaintMaterial(color) {
  if (!paintMaterialCache.has(color)) {
    paintMaterialCache.set(color, new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.26,
      metalness: 0.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
      reflectivity: 0.7
    }));
  }
  return paintMaterialCache.get(color);
}

function makeSteeringWheel() {
  const steeringWheelPivot = new THREE.Group();
  steeringWheelPivot.position.set(0.34, 1.09, 0.46);
  const steeringWheelTilt = new THREE.Group();
  steeringWheelTilt.rotation.x = -0.45;
  steeringWheelPivot.add(steeringWheelTilt);
  const steeringWheelMaterial = new THREE.MeshStandardMaterial({ color: 0x10161b, roughness: 0.68, metalness: 0.18 });
  const steeringWheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 10, 28), steeringWheelMaterial);
  steeringWheelRing.castShadow = true;
  steeringWheelTilt.add(steeringWheelRing);
  const steeringHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.055, 16), steeringWheelMaterial);
  steeringHub.rotation.x = Math.PI / 2;
  steeringHub.position.z = 0.012;
  steeringWheelTilt.add(steeringHub);
  const steeringSpokeMaterial = new THREE.MeshStandardMaterial({ color: 0x252d34, roughness: 0.62, metalness: 0.32 });
  const lowerSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.17, 0.035), steeringSpokeMaterial);
  lowerSpoke.position.set(0, -0.09, 0.018);
  steeringWheelTilt.add(lowerSpoke);
  for (const side of [-1, 1]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.035), steeringSpokeMaterial);
    spoke.position.set(side * 0.075, 0.035, 0.018);
    spoke.rotation.z = side * -0.22;
    steeringWheelTilt.add(spoke);
  }
  return steeringWheelPivot;
}

function buildCarVisual({ type, color }) {
  const paintColor = new THREE.Color(color);
  const trimColor = new THREE.Color(0x23282d);
  const darkColor = new THREE.Color(0x111417);
  const plateColor = new THREE.Color(0xe6e4da);
  const lightColor = new THREE.Color(0xf2f0e8);
  const paintParts = [];
  const trimParts = [];
  const glassParts = [];
  let steeringWheelPivot = null;
  const headParts = [];
  const tailParts = [];

  let width = 1.82;
  let length = 4.3;
  let wheelRadius = 0.34;
  let wheelWidth = 0.24;
  let wheelZ = [1.32, -1.32];

  if (type === 'bus') {
    width = 2.4;
    length = 8.8;
    wheelRadius = 0.46;
    wheelWidth = 0.3;
    wheelZ = [2.7, -1.2, -3.0];
    paintParts.push(cleanBox(boxPart(width, 2.3, length, 0, 1.75, 0, paintColor), null));
    paintParts.push(cleanBox(boxPart(width * 0.96, 0.3, length * 0.98, 0, 2.95, 0, paintColor), null));
    glassParts.push(cleanBox(boxPart(width + 0.02, 0.85, length * 0.8, 0, 2.35, -0.1, null), null));
    glassParts.push(cleanBox(boxPart(width * 0.86, 1.1, 0.06, 0, 2.0, length / 2 + 0.01, null), null));
    trimParts.push(cleanBox(boxPart(width + 0.06, 0.24, length + 0.05, 0, 0.72, 0, trimColor), null));
    trimParts.push(cleanBox(boxPart(width + 0.02, 0.5, 0.24, 0, 0.62, length / 2 + 0.05, trimColor), null));
    trimParts.push(cleanBox(boxPart(width + 0.02, 0.5, 0.24, 0, 0.62, -length / 2 - 0.05, trimColor), null));
    for (const side of [-1, 1]) {
      headParts.push(cleanBox(boxPart(0.42, 0.18, 0.06, side * 0.82, 0.92, length / 2 + 0.14, null), null));
      tailParts.push(cleanBox(boxPart(0.4, 0.2, 0.06, side * 0.84, 1.0, -length / 2 - 0.14, null), null));
    }
  } else if (type === 'motorcycle') {
    width = 0.78;
    length = 2.05;
    wheelRadius = 0.3;
    wheelWidth = 0.16;
    wheelZ = [0.72, -0.72];
    paintParts.push(cleanBox(boxPart(0.22, 0.16, 1.15, 0, 0.72, 0, paintColor), null));
    trimParts.push(cleanBox(boxPart(0.42, 0.06, 0.2, 0, 0.84, 0.42, trimColor), null));
    trimParts.push(cleanBox(boxPart(0.1, 0.38, 0.1, 0, 0.52, 0, trimColor), null));
    for (const side of [-1, 1]) {
      headParts.push(cleanBox(boxPart(0.08, 0.08, 0.08, side * 0.16, 0.82, 0.4, lightColor), null));
    }
    // every merged part list needs at least one box: windscreen and tail light
    glassParts.push(cleanBox(boxPart(0.3, 0.22, 0.03, 0, 1.0, 0.55, null, -0.4), null));
    tailParts.push(cleanBox(boxPart(0.14, 0.09, 0.05, 0, 0.78, -0.62, lightColor), null));
  } else {
    const isHatch = type === 'hatch';
    const isVan = type === 'van';
    const half = isHatch ? 2.0 : isVan ? 2.35 : 2.15;
    length = half * 2;
    const bodyWidth = isVan ? 1.9 : 1.82;
    width = bodyWidth;

    // Lower body profile (side silhouette) extruded across the car width.
    const lower = [
      [-half, 0.34], [-half - 0.02, 0.62], [-half + 0.08, 0.88],
      [-half * 0.62, 0.97], [half * 0.35, 0.98],
      [half * 0.68, 0.9], [half - 0.08, 0.8], [half, 0.56], [half - 0.04, 0.34],
      [half - 0.3, 0.27], [-half + 0.3, 0.27]
    ];
    paintParts.push(extrudePart(lower, bodyWidth, paintColor));

    // Glass cabin.
    const cabinFront = isVan ? half * 0.62 : half * 0.42;
    const cabinRear = isHatch ? -half * 0.78 : isVan ? -half * 0.72 : -half * 0.62;
    const roofY = isVan ? 1.86 : 1.48;
    const glassProfile = [
      [cabinRear - 0.25, 0.98],
      [cabinRear + 0.12, roofY - 0.05],
      [cabinFront - 0.4, roofY - 0.03],
      [cabinFront, 0.98]
    ];
    glassParts.push(extrudePart(glassProfile, bodyWidth * 0.86, null, 0.012));

    // Roof panel, pillars and first-person cockpit.
    const roofStart = cabinFront - 0.42;
    const roofEnd = cabinRear + 0.14;
    const roofCenter = (roofStart + roofEnd) / 2;
    paintParts.push(cleanBox(boxPart(bodyWidth * 0.9, 0.07, roofStart - roofEnd + 0.12, 0, roofY - 0.005, roofCenter, paintColor), null));
    // Dark interior headliner so the cabin ceiling reads as a car interior, not open sky.
    trimParts.push(cleanBox(boxPart(bodyWidth * 0.82, 0.025, roofStart - roofEnd - 0.02, 0, roofY - 0.052, roofCenter, new THREE.Color(0x1b2026)), null));
    const pillarColor = new THREE.Color(0x18222b);
    const frontDz = cabinFront - roofStart;
    const frontDy = (roofY - 0.04) - 0.98;
    const frontLen = Math.hypot(frontDz, frontDy) + 0.05;
    const frontAngle = Math.atan2(frontDy, frontDz);
    const rearDz = (cabinRear + 0.12) - (cabinRear - 0.25);
    const rearDy = (roofY - 0.04) - 0.98;
    const rearLen = Math.hypot(rearDz, rearDy) + 0.05;
    const rearAngle = -Math.atan2(rearDy, rearDz);
    for (const side of [-1, 1]) {
      const px = side * (bodyWidth * 0.43);
      paintParts.push(cleanBox(boxPart(0.035, 0.055, frontLen, px, (0.98 + roofY - 0.04) / 2, (cabinFront + roofStart) / 2, pillarColor, frontAngle, 0, 0), null));
      paintParts.push(cleanBox(boxPart(0.035, 0.055, rearLen, px, (0.98 + roofY - 0.04) / 2, cabinRear - 0.06, pillarColor, rearAngle, 0, 0), null));
      paintParts.push(cleanBox(boxPart(0.045, (roofY - 1.0), 0.075, px, (roofY + 0.98) / 2, roofCenter, pillarColor), null));
      // Side mirrors.
      paintParts.push(cleanBox(boxPart(0.16, 0.11, 0.24, side * (bodyWidth / 2 + 0.11), 1.04, cabinFront - 0.22, paintColor), null));
      // Door handles.
      trimParts.push(cleanBox(boxPart(0.035, 0.035, 0.2, side * (bodyWidth / 2 + 0.014), 0.9, 0.15, trimColor), null));
      trimParts.push(cleanBox(boxPart(0.035, 0.035, 0.2, side * (bodyWidth / 2 + 0.014), 0.9, -0.82, trimColor), null));
      // Wheel arch liners.
      for (const wz of [1.32, -1.32]) {
        trimParts.push(cleanBox(boxPart(0.2, 0.52, 0.96, side * (bodyWidth / 2 - 0.1), 0.56, wz, darkColor), null));
      }
    }
    // Dashboard and steering wheel (left-hand drive).
    trimParts.push(cleanBox(boxPart(bodyWidth * 0.9, 0.14, 0.34, 0, 0.99, 0.6, trimColor), null));
    steeringWheelPivot = makeSteeringWheel();
    trimParts.push(cleanBox(boxPart(0.05, 0.05, 0.3, 0.34, 1.04, 0.63, trimColor), null));

    // Bumpers, grille, sills, plates.
    trimParts.push(cleanBox(boxPart(bodyWidth + 0.04, 0.24, 0.24, 0, 0.46, half - 0.02, trimColor), null));
    trimParts.push(cleanBox(boxPart(bodyWidth + 0.04, 0.24, 0.24, 0, 0.46, -half + 0.02, trimColor), null));
    trimParts.push(cleanBox(boxPart(bodyWidth * 0.56, 0.22, 0.07, 0, 0.68, half + 0.03, darkColor), null));
    trimParts.push(cleanBox(boxPart(bodyWidth * 0.62, 0.1, 0.05, 0, 0.42, half + 0.09, plateColor), null));
    trimParts.push(cleanBox(boxPart(bodyWidth * 0.62, 0.1, 0.05, 0, 0.5, -half - 0.08, plateColor), null));
    trimParts.push(cleanBox(boxPart(bodyWidth * 0.96, 0.12, length * 0.5, 0, 0.3, 0, darkColor), null));
    // Exhaust pipe.
    trimParts.push(cleanBox(boxPart(0.08, 0.07, 0.2, -bodyWidth * 0.3, 0.3, -half - 0.04, trimColor), null));
    // Headlights and tail lights.
    for (const side of [-1, 1]) {
      headParts.push(cleanBox(boxPart(0.42, 0.15, 0.07, side * bodyWidth * 0.32, 0.76, half + 0.015, lightColor), null));
      tailParts.push(cleanBox(boxPart(0.42, 0.14, 0.07, side * bodyWidth * 0.32, 0.8, -half - 0.015, lightColor), null));
    }
    if (isVan) {
      paintParts.push(cleanBox(boxPart(bodyWidth * 0.98, 0.16, 0.16, 0, roofY + 0.06, cabinRear + 0.3, paintColor), null));
    }
    wheelZ = [1.32, -1.32];
  }

  const group = new THREE.Group();
  const paintGeometry = mergeColored(paintParts);
  const trimGeometry = mergeColored(trimParts);
  const glassGeometry = mergeColored(glassParts.map(part => { part.deleteAttribute('color'); return part; }));
  const headGeometry = mergeColored(headParts.map(part => { part.deleteAttribute('color'); return part; }));
  const tailGeometry = mergeColored(tailParts.map(part => { part.deleteAttribute('color'); return part; }));

  const paintMesh = new THREE.Mesh(paintGeometry, getPaintMaterial(color));
  paintMesh.castShadow = true;
  paintMesh.receiveShadow = true;
  group.add(paintMesh);

  const trimMesh = new THREE.Mesh(trimGeometry, CAR_SHARED_MATERIALS.trim);
  trimMesh.castShadow = true;
  group.add(trimMesh);

  if (steeringWheelPivot) group.add(steeringWheelPivot);
  const glassMesh = new THREE.Mesh(glassGeometry, CAR_SHARED_MATERIALS.glass);
  group.add(glassMesh);

  const headlightMaterial = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffd27a, emissiveIntensity: 0.35, roughness: 0.2 });
  const headlightMesh = new THREE.Mesh(headGeometry, headlightMaterial);
  group.add(headlightMesh);

  const tailMaterial = new THREE.MeshStandardMaterial({ color: 0x7d1512, emissive: 0xff2a20, emissiveIntensity: 0.5, roughness: 0.3 });
  const tailMesh = new THREE.Mesh(tailGeometry, tailMaterial);
  group.add(tailMesh);

  const wheelGeometry = getWheelGeometry(wheelRadius, wheelWidth);
  const wheelPositions = [];
  const halfTrack = width / 2 - wheelWidth / 2 + 0.02;
  for (let i = 0; i < wheelZ.length; i++) {
    // a motorcycle has one wheel per axle, in the middle
    for (const side of type === 'motorcycle' ? [0] : [-1, 1]) {
      wheelPositions.push({ x: side * halfTrack, y: wheelRadius, z: wheelZ[i], steer: i === 0 && type !== 'bus' });
    }
  }
  const wheelMesh = new THREE.InstancedMesh(wheelGeometry, CAR_SHARED_MATERIALS.wheels, wheelPositions.length);
  wheelMesh.castShadow = true;
  wheelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(wheelMesh);

  return {
    group,
    steeringWheel: steeringWheelPivot,
    wheelMesh,
    wheelPositions,
    wheelRadius,
    headlightMaterial,
    tailMaterial,
    halfWidth: width / 2,
    halfLength: length / 2,
    wheelBase: type === 'motorcycle' ? 1.44 : 2.64
  };
}

const WHEEL_MATRIX = new THREE.Matrix4();
const WHEEL_QUAT = new THREE.Quaternion();
const WHEEL_EULER = new THREE.Euler();
const WHEEL_POS = new THREE.Vector3();
const WHEEL_ONE = new THREE.Vector3(1, 1, 1);

// Replace a procedural vehicle's visuals with a Kenney GLB model, keeping the same group (position, heading,
// collision size and traffic state stay with the vehicle). Wheel nodes spin and the front ones steer.
function applyGlbVehicle(vehicle, gltf, targetLength, assetName) {
  const group = vehicle.group;
  for (const child of [...group.children]) group.remove(child);
  const model = cloneSkinnedModel(gltf.scene);
  model.updateMatrixWorld(true);
  const raw = new THREE.Box3().setFromObject(model);
  const rawSize = raw.getSize(new THREE.Vector3());
  const scale = targetLength / Math.max(rawSize.z, 0.01);
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const centre = box.getCenter(new THREE.Vector3());
  model.position.set(-centre.x, -box.min.y, -centre.z);
  const wheels = [];
  model.traverse(object => {
    if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; object.frustumCulled = true; }
    if (/^wheel/.test(object.name)) {
      object.rotation.order = 'YXZ';
      wheels.push({ node: object, steer: /front/.test(object.name) });
    }
  });
  group.add(model);
  const size = box.getSize(new THREE.Vector3());
  const zs = wheels.map(w => w.node.position.z);
  vehicle.glbWheels = wheels;
  vehicle.wheelMesh = null;
  vehicle.wheelPositions = [];
  vehicle.steeringWheel = makeSteeringWheel();
  if (targetLength < 3) vehicle.steeringWheel.position.x = 0;
  group.add(vehicle.steeringWheel);
  vehicle.wheelRadius = 0.3 * scale;
  vehicle.halfWidth = size.x / 2;
  vehicle.halfLength = size.z / 2;
  vehicle.wheelBase = zs.length > 1 ? (Math.max(...zs) - Math.min(...zs)) * scale : vehicle.wheelBase;
  vehicle.headlightMaterial = new THREE.MeshBasicMaterial();
  vehicle.tailMaterial = new THREE.MeshBasicMaterial();
  vehicle.baseType = vehicle.type;
  vehicle.modelName = assetName || '';
  vehicle.type = 'kenney';
  updateWheelMatrices(vehicle);
}

function updateWheelMatrices(vehicle) {
  if (vehicle.glbWheels) {
    // The cockpit steering wheel only costs draw calls while somebody is driving.
    if (vehicle.steeringWheel) vehicle.steeringWheel.visible = Boolean(vehicle.driven);
    for (const wheel of vehicle.glbWheels) {
      wheel.node.rotation.x = vehicle.wheelSpin;
      wheel.node.rotation.y = wheel.steer ? -vehicle.steerAngle : 0;
    }
    return;
  }
  const { wheelMesh, wheelPositions, wheelRadius, wheelSpin, steerAngle } = vehicle;
  for (let i = 0; i < wheelPositions.length; i++) {
    const position = wheelPositions[i];
    WHEEL_POS.set(position.x, position.y, position.z);
    WHEEL_EULER.set(wheelSpin, position.steer ? -steerAngle : 0, 0, 'YXZ');
    WHEEL_QUAT.setFromEuler(WHEEL_EULER);
    WHEEL_MATRIX.compose(WHEEL_POS, WHEEL_QUAT, WHEEL_ONE);
    wheelMesh.setMatrixAt(i, WHEEL_MATRIX);
  }
  wheelMesh.instanceMatrix.needsUpdate = true;
  void wheelRadius;
}

function createVehicle(scene, { type = 'sedan', color, x = 0, z = 0, heading = 0, axis = 'z', dir = 1, lane = 0, roadLine = 0, speed = 9, parked = false }) {
  // Dust and age: a deterministic 0-30% pull towards a dusty grey-brown, so the fleet is not showroom-fresh.
  const wearSeed = Math.abs(Math.round(x * 7.31 + z * 13.17 + lane * 3.1)) % 10;
  const wornColor = type === 'bus' ? color : new THREE.Color(color).lerp(new THREE.Color(0x77705f), wearSeed * 0.033).getHex();
  const visual = buildCarVisual({ type, color: wornColor });
  const vehicle = {
    group: visual.group,
    steeringWheel: visual.steeringWheel,
    wheelMesh: visual.wheelMesh,
    wheelPositions: visual.wheelPositions,
    wheelRadius: visual.wheelRadius,
    halfWidth: visual.halfWidth,
    halfLength: visual.halfLength,
    wheelBase: visual.wheelBase,
    headlightMaterial: visual.headlightMaterial,
    tailMaterial: visual.tailMaterial,
    isBus: type === 'bus',
    type,
    direction: axis,
    axis,
    dir,
    lane,
    roadLine,
    heading,
    speed,
    baseSpeed: speed,
    driveSpeed: 0,
    wheelSpin: 0,
    steerAngle: 0,
    phase: 0,
    pos: 0,
    driven: false,
    parked,
    active: true,
    castShadow: true,
    headlightFlashUntil: 0,
    health: 100,
    maxHealth: 100,
    fuel: 100,
    maxFuel: 100
  };
  vehicle.group.position.set(x, 0, z);
  vehicle.group.rotation.y = heading;
  vehicle.wheelSpin = Math.random() * 4;
  updateWheelMatrices(vehicle);
  scene.add(vehicle.group);
  return vehicle;
}

const PED_LOD_GEOMETRY = new WeakMap();

function setupTexturedPedestrianModel(gltf, slot, index) {
  const walkClip = gltf.animations.find(clip => /walk/i.test(clip.name)) || gltf.animations[0];
  const idleClip = gltf.animations.find(clip => /idle/i.test(clip.name)) || walkClip;
  const sourceBounds = new THREE.Box3().setFromObject(gltf.scene);
  const sourceSize = sourceBounds.getSize(new THREE.Vector3());
  const sourceCenter = sourceBounds.getCenter(new THREE.Vector3());
  if (!Number.isFinite(sourceSize.y) || sourceSize.y < 0.1) throw new Error('Invalid real pedestrian model bounds.');
  const model = cloneSkinnedModel(gltf.scene);
  const scaleJitter = 0.96 + ((index * 17) % 9) / 100;
  const humanScale = (1.72 / sourceSize.y) * scaleJitter;
  model.scale.multiplyScalar(humanScale);
  model.position.set(
    -sourceCenter.x * humanScale,
    -sourceBounds.min.y * humanScale,
    -sourceCenter.z * humanScale
  );
  model.rotation.y = 0;
  model.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = slot.kind !== 'idle';
    object.receiveShadow = true;
    object.frustumCulled = false;
    // Per-person clothing tint so the 6 shared models do not read as clones.
    const tint = new THREE.Color().setHSL(((index * 0.618) % 1), 0.18 + (index % 4) * 0.05, 0.86 + (index % 3) * 0.05);
    const tintMaterial = material => {
      const copy = material.clone();
      if (copy.color) copy.color.multiply(tint);
      return copy;
    };
    object.material = Array.isArray(object.material) ? object.material.map(tintMaterial) : tintMaterial(object.material);
  });
  // Low-detail twin of every skinned mesh (vertex clustering, same skeleton): used beyond ~32 m.
  const lodPairs = [];
  const skinned = [];
  model.traverse(object => { if (object.isSkinnedMesh) skinned.push(object); });
  for (const high of skinned) {
    let lowGeometry = PED_LOD_GEOMETRY.get(high.geometry);
    if (!lowGeometry) {
      lowGeometry = decimateByClustering(high.geometry, 0.03 / humanScale);
      PED_LOD_GEOMETRY.set(high.geometry, lowGeometry);
    }
    const low = new THREE.SkinnedMesh(lowGeometry, high.material);
    low.bind(high.skeleton, high.bindMatrix);
    low.frustumCulled = false;
    low.castShadow = false;
    low.receiveShadow = true;
    low.visible = false;
    high.parent.add(low);
    low.position.copy(high.position); low.quaternion.copy(high.quaternion); low.scale.copy(high.scale);
    lodPairs.push({ high, low });
  }
  const holder = new THREE.Group();
  holder.add(model);
  holder.position.set(slot.x, 0.055, slot.z);
  holder.visible = false;
  return {
    lodPairs,
    holder,
    model,
    modelHeight: sourceSize.y * humanScale,
    walkClip,
    idleClip
  };
}

function setupPedestrianModel(gltf, slot, index) {
  const walkClip = gltf.animations.find(clip => /walk/i.test(clip.name)) || gltf.animations[0];
  const idleClip = gltf.animations.find(clip => /idle/i.test(clip.name)) || walkClip;
  const sourceBounds = new THREE.Box3().setFromObject(gltf.scene);
  const sourceSize = sourceBounds.getSize(new THREE.Vector3());
  const sourceCenter = sourceBounds.getCenter(new THREE.Vector3());
  const humanScale = 1.72 / sourceSize.y;

  const model = cloneSkinnedModel(gltf.scene);
  model.updateMatrixWorld(true);
  const scaleJitter = 0.94 + ((index * 37) % 13) / 100;

  // The bundled CC0 mesh has no texture: paint skin, hair, shirt, trousers and shoes by bind-pose region.
  const skin = new THREE.Color(SKIN_TONES[index % SKIN_TONES.length]);
  const hair = new THREE.Color(HAIR_TONES[(index * 3 + 1) % HAIR_TONES.length]);
  const shirt = new THREE.Color(SHIRT_TONES[(index * 7 + 2) % SHIRT_TONES.length]);
  const pants = new THREE.Color(PANTS_TONES[(index * 5 + 3) % PANTS_TONES.length]);
  const shoes = new THREE.Color(SHOE_TONES[index % SHOE_TONES.length]);
  const vertex = new THREE.Vector3();
  model.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = slot.kind !== 'idle';
    object.receiveShadow = true;
    object.frustumCulled = false;
    if (object.isSkinnedMesh) {
      const geometry = object.geometry.clone();
      const position = geometry.attributes.position;
      const colors = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
        const t = (vertex.y - sourceBounds.min.y) / sourceSize.y;
        const dx = Math.abs(vertex.x - sourceCenter.x) / sourceSize.y;
        let color = shirt;
        if (t < 0.06) color = shoes;
        else if (t < 0.52) color = (dx > 0.068 && t > 0.34) ? skin : pants;
        else if (t < 0.8) color = dx > 0.072 ? (t < 0.51 ? skin : shirt) : shirt;
        else if (t < 0.95) color = skin;
        else color = hair;
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      object.geometry = geometry;
    }
    const sourceMaterial = Array.isArray(object.material) ? object.material[0] : object.material;
    if (sourceMaterial) {
      const material = sourceMaterial.clone();
      material.vertexColors = true;
      material.color.setHex(0xffffff);
      material.roughness = 0.86;
      material.metalness = 0.02;
      material.envMapIntensity = 0.7;
      object.material = material;
    }
  });
  model.scale.multiplyScalar(humanScale * scaleJitter);
  model.position.set(-sourceCenter.x * humanScale, -sourceBounds.min.y * humanScale, -sourceCenter.z * humanScale);
  model.rotation.y = 0;

  const holder = new THREE.Group();
  holder.add(model);
  holder.position.set(slot.x, 0.055, slot.z);
  holder.visible = false;
  return { holder, model, modelHeight: sourceSize.y * humanScale * scaleJitter, walkClip, idleClip };
}

export class CityLife {
  constructor(scene, colliders = []) {
    this.scene = scene;
    this.colliders = Array.isArray(colliders) ? colliders : [];
    this.vehicles = [];
    this.trafficVehicles = [];
    this.motorcycles = [];
    this.people = [];
    this.realPeopleLoaded = false;
    this.mixerUpdates = 0;
    this.realPeopleError = null;
    this.realPeopleSource = 'pending';
    this.realPeopleVariantCount = 0;
    this.peopleVariantNames = [];
    this.elapsed = 0;
    this.night = false;
    this.activePedestrians = 28;
    this.activeTraffic = 27;
    this.pedestrianGridCell = 4;
    this.cabinPitch = 0;
    this.cabinRoll = 0;

    this.buildTraffic();
    this.buildParkedCars();
    this.buildMotorcycles();
    this.buildSignals();
    this.staticGrid = buildSpatialGrid(this.colliders, 12);
    this.buildPedestrianSlots();
    this.peopleReady = this.loadRealPeople();
    this.kenneyVehiclesReady = this.loadKenneyVehicles();
  }

  buildTraffic() {
    const lanes = [
      { axis: 'z', roadLine: 0, dir: 1, lane: -3.1 },
      { axis: 'z', roadLine: 0, dir: -1, lane: 3.1 },
      { axis: 'x', roadLine: 0, dir: 1, lane: 3.1 },
      { axis: 'x', roadLine: 0, dir: -1, lane: -3.1 },
      { axis: 'z', roadLine: 70, dir: 1, lane: 66.9 },
      { axis: 'z', roadLine: 70, dir: -1, lane: 73.1 },
      { axis: 'x', roadLine: 70, dir: 1, lane: 73.1 },
      { axis: 'x', roadLine: 70, dir: -1, lane: 66.9 },
      { axis: 'z', roadLine: -70, dir: 1, lane: -73.1 },
      { axis: 'z', roadLine: -70, dir: -1, lane: -66.9 },
      { axis: 'z', roadLine: 140, dir: 1, lane: 136.9 },
      { axis: 'z', roadLine: 140, dir: -1, lane: 143.1 },
      { axis: 'x', roadLine: -140, dir: 1, lane: -136.9 },
      { axis: 'x', roadLine: -140, dir: -1, lane: -143.1 }
    ];
    const CARS_PER_LANE = 5;
    let index = 0;
    // Slot-major order keeps every road populated when a lower density preset only activates
    // the first part of the list.
    for (let slot = 0; slot < CARS_PER_LANE; slot++) {
      for (let laneIndex = 0; laneIndex < lanes.length; laneIndex++) {
        const lane = lanes[laneIndex];
        const heading = lane.axis === 'z'
          ? (lane.dir > 0 ? 0 : Math.PI)
          : (lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        const type = CAR_TYPES[(index + slot) % CAR_TYPES.length];
        const pos = -150 + ((slot * 60 + laneIndex * 21) % 300);
        const color = CAR_COLORS[(index * 3 + slot) % CAR_COLORS.length];
        const x = lane.axis === 'z' ? lane.lane : pos;
        const z = lane.axis === 'z' ? pos : lane.lane;
        const speed = 7.5 + ((index * 13 + slot * 5) % 9) * 0.55;
        const vehicle = createVehicle(this.scene, { type, color, x, z, heading, axis: lane.axis, dir: lane.dir, lane: lane.lane, roadLine: lane.roadLine, speed });
        vehicle.pos = pos;
        this.trafficVehicles.push(vehicle);
        this.vehicles.push(vehicle);
        index++;
      }
    }
    const busHeading = Math.PI;
    const bus = createVehicle(this.scene, { type: 'bus', color: 0x2b7d86, x: 3.6, z: 40, heading: busHeading, axis: 'z', dir: -1, lane: 3.6, roadLine: 0, speed: 6.2 });
    bus.pos = 40;
    bus.isBus = true;
    this.bus = bus;
    this.trafficVehicles.push(bus);
    this.vehicles.push(bus);
  }

  buildParkedCars() {
    const spots = [
      { x: 20, z: 5.55, heading: Math.PI / 2, color: 0x2f5680 },
      { x: 27, z: 5.55, heading: Math.PI / 2, color: 0xd8d9da },
      { x: 34, z: 5.55, heading: Math.PI / 2, color: 0x2a2d31 },
      { x: -5.55, z: -20, heading: Math.PI, color: 0xb43a34 },
      { x: -5.55, z: -27, heading: Math.PI, color: 0x8f979d },
      { x: 74.45, z: 22, heading: -Math.PI / 2, color: 0x3f6a55 }
    ];
    // Kerb-side parking along the blocks, away from intersections. The pattern is deterministic.
    const parkedColors = [0x2f5680, 0xd8d9da, 0x2a2d31, 0xb43a34, 0x8f979d, 0x3f6a55, 0x7a5a3a, 0x6d7a8a, 0xc9b27c, 0x4a3f63];
    const blockSegments = [[-133, -77], [-63, -7], [7, 63], [77, 133]];
    let parkedIndex = 0;
    for (const roadLine of [-70, 0, 70]) {
      for (const side of [-1, 1]) {
        for (const [from, to] of blockSegments) {
          for (let along = from + 14; along <= to - 14; along += 11) {
            parkedIndex++;
            if ((parkedIndex * 7 + roadLine) % 4 !== 0) continue;
            const alongRoadZ = { x: roadLine + side * 5.55, z: along, heading: side > 0 ? 0 : Math.PI };
            const alongRoadX = { x: along, z: roadLine + side * 5.55, heading: side > 0 ? -Math.PI / 2 : Math.PI / 2 };
            for (const candidate of [alongRoadZ, alongRoadX]) {
              const clash = spots.some(spot => Math.hypot(spot.x - candidate.x, spot.z - candidate.z) < 6);
              if (clash) continue;
              spots.push({ ...candidate, color: parkedColors[(parkedIndex + spots.length) % parkedColors.length] });
            }
          }
        }
      }
    }
    spots.forEach((spot, index) => {
      const vehicle = createVehicle(this.scene, {
        type: index % 3 === 1 ? 'hatch' : index % 4 === 3 ? 'van' : 'sedan',
        color: spot.color,
        x: spot.x,
        z: spot.z,
        heading: spot.heading,
        axis: 'x',
        dir: 1,
        parked: true
      });
      vehicle.speed = 0;
      // The first six are the original parked cars; the rest only appear at higher densities.
      if (index >= 6) vehicle.parkedExtra = true;
      this.vehicles.push(vehicle);
    });
  }

  buildMotorcycles() {
    const spots = [
      { x: 8.7, z: 44, heading: 0, color: 0x2a2d31 },
      { x: -8.7, z: -44, heading: Math.PI, color: 0xb43a34 }
    ];
    for (const spot of spots) {
      const vehicle = createVehicle(this.scene, {
        type: 'motorcycle',
        color: spot.color,
        x: spot.x,
        z: spot.z,
        heading: spot.heading,
        axis: 'z',
        dir: spot.heading === 0 ? 1 : -1,
        parked: true
      });
      vehicle.speed = 0;
      vehicle.isMotorcycle = true;
      this.vehicles.push(vehicle);
      this.motorcycles.push(vehicle);
    }
  }

  buildSignals() {
    const intersections = [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]];
    const parts = [];
    const metal = new THREE.Color(0x2a333a);
    const dark = new THREE.Color(0x1b2228);
    this.signalBulbs = [];
    for (const [ix, iz] of intersections) {
      for (const axis of ['z', 'x']) {
        const px = axis === 'z' ? ix + 8.05 : ix - 8.05;
        const pz = axis === 'z' ? iz + 8.05 : iz + 8.05;
        this.colliders.push({
          minX: px - 0.18, maxX: px + 0.18,
          minZ: pz - 0.18, maxZ: pz + 0.18,
          type: 'traffic-light'
        });
        const pole = new THREE.CylinderGeometry(0.075, 0.1, 4.7, 8).toNonIndexed();
        pole.deleteAttribute('uv');
        pole.translate(px, 2.35, pz);
        colored(pole, metal);
        parts.push(pole);
        const housing = new THREE.BoxGeometry(0.46, 1.2, 0.36).toNonIndexed();
        housing.deleteAttribute('uv');
        if (axis === 'x') housing.rotateY(Math.PI / 2);
        housing.translate(px, 4.25, pz);
        colored(housing, dark);
        parts.push(housing);
        this.signalBulbs.push({
          axis,
          positions: [0, 1, 2].map(i => new THREE.Vector3(px + (axis === 'x' ? -0.2 : 0), 4.62 - i * 0.36, pz + (axis === 'z' ? 0.2 : 0)))
        });
      }
    }
    const housingMesh = new THREE.Mesh(mergeColored(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 }));
    housingMesh.castShadow = true;
    this.scene.add(housingMesh);

    const bulbGeometry = new THREE.SphereGeometry(0.145, 12, 10);
    const bulbMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const bulbCount = this.signalBulbs.length * 3;
    this.signalBulbMesh = new THREE.InstancedMesh(bulbGeometry, bulbMaterial, bulbCount);
    const matrix = new THREE.Matrix4();
    let i = 0;
    for (const signal of this.signalBulbs) {
      for (const position of signal.positions) {
        matrix.makeTranslation(position.x, position.y, position.z);
        this.signalBulbMesh.setMatrixAt(i, matrix);
        this.signalBulbMesh.setColorAt(i, new THREE.Color(0x111111));
        i++;
      }
    }
    this.signalBulbMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.signalBulbMesh);
    this.signalRed = new THREE.Color(0x4a0a06);
    this.signalYellow = new THREE.Color(0x4a3606);
    this.signalGreen = new THREE.Color(0x063b1b);
    this.signalRedLit = new THREE.Color(0xff3226);
    this.signalYellowLit = new THREE.Color(0xffc233);
    this.signalGreenLit = new THREE.Color(0x37ff86);
    this.lastSignalSecond = -1;
  }

  buildPedestrianSlots() {
    let index = 0;
    const lanes = [];
    const segments = [[-133, -77], [-63, -7], [7, 63], [77, 133]];
    for (const roadLine of [-70, 0, 70]) {
      for (const side of [-1, 1]) {
        const coord = roadLine + side * 8.55;
        for (const [from, to] of segments) {
          lanes.push({ axis: 'z', coord, from: from + 1.5, to: to - 1.5 });
          lanes.push({ axis: 'x', coord, from: from + 1.5, to: to - 1.5 });
        }
      }
    }
    const idleSpots = [
      { x: 9.55, z: -31.6, yaw: -Math.PI / 2 },
      { x: 9.75, z: 50.2, yaw: 0 },
      { x: -9.55, z: 46.8, yaw: Math.PI / 2 },
      { x: 9.5, z: 37.5, yaw: -Math.PI / 2 },
      { x: -31.6, z: 9.55, yaw: Math.PI },
      { x: 50.2, z: 9.75, yaw: -Math.PI / 2 },
      { x: 46.8, z: -9.55, yaw: -Math.PI / 2 },
      { x: 37.5, z: 9.5, yaw: Math.PI },
      { x: -9.6, z: -52.4, yaw: Math.PI / 2 },
      { x: 9.6, z: 22.4, yaw: -Math.PI / 2 },
      { x: 79.6, z: 31.4, yaw: Math.PI / 2 },
      { x: -61.0, z: 8.5, yaw: 0 }
    ];
    const addIdle = spot => {
      this.people.push({
        kind: 'idle', state: 'Idle', x: spot.x, z: spot.z, baseX: spot.x, baseZ: spot.z, yaw: spot.yaw,
        phase: index * 1.7, speed: 0, index, mixer: null, model: null, holder: null,
        interactionUntil: 0, walkAction: null, idleAction: null,
        walkBlend: 0, gaitScale: 1,
        velocityX: 0, velocityZ: 0, avoidTimer: 0, turnTimer: 0, turnFrom: 0, turnTo: 0
      });
      index++;
    };
    // Five idle people first, then walkers, so the economy preset still shows
    // a lively sidewalk with at least six walkers in its active range.
    for (const spot of idleSpots.slice(0, 5)) addIdle(spot);
    while (index < 65) {
      const lane = lanes[index % lanes.length];
      const offset = 0.18 * (((index * 7) % 5) - 2);
      const coord = lane.coord + offset;
      const from = Math.min(lane.from, lane.to);
      const to = Math.max(lane.from, lane.to);
      const start = from + ((index * 17) % 100) / 100 * (to - from);
      const dir = (index % 2 === 0) ? 1 : -1;
      const x = lane.axis === 'z' ? coord : start;
      const z = lane.axis === 'z' ? start : coord;
      this.people.push({
        kind: 'walk', state: 'Walking', axis: lane.axis, coord, from, to, start, dir,
        pos: start, x, z, baseX: x, baseZ: z, yaw: 0,
        phase: index * 1.3, speed: 1.0 + ((index * 13) % 7) * 0.06, index,
        mixer: null, model: null, holder: null, interactionUntil: 0,
        walkAction: null, idleAction: null, turning: 0, turnFrom: 0, turnTo: 0,
        walkBlend: 1, gaitScale: 1,
        velocityX: 0, velocityZ: 0, avoidTimer: 0, turnTimer: 0
      });
      index++;
    }
    for (const spot of idleSpots.slice(5)) addIdle(spot);
  }

  // Swap about a third of the ordinary cars for CC0 Kenney vehicles (loaded once, models shared between clones).
  async loadKenneyVehicles() {
    try {
      const loader = new GLTFLoader();
      const loaded = await Promise.all(KENNEY_VEHICLE_ASSETS.map(async asset => ({ asset, gltf: await loadGLTFWithTimeout(loader, asset.url, asset.name) })));
      for (const { gltf } of loaded) {
        gltf.scene.traverse(object => {
          if (!object.isMesh) return;
          // Kenney vehicles use one colour-map texture per model; the body gets a glossy clearcoat paint layer.
          if (/^body$/i.test(object.name)) {
            const source = object.material;
            const paint = new THREE.MeshPhysicalMaterial({
              map: source.map || null,
              color: 0xffffff,
              roughness: 0.3,
              metalness: 0.35,
              clearcoat: 0.9,
              clearcoatRoughness: 0.1,
              envMapIntensity: 1.5,
              side: THREE.FrontSide
            });
            object.material = paint;
            kenneyPaintMaterials.push(paint);
            return;
          }
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
            material.roughness = 0.68; material.metalness = 0.12; material.envMapIntensity = 1.05; material.side = THREE.FrontSide;
          }
        });
      }
      const donors = this.vehicles.filter(v => !v.driven && !v.isBus && !v.glbWheels && (v.type === 'sedan' || v.type === 'hatch' || v.type === 'van'));
      let used = 0;
      donors.forEach((vehicle, i) => {
        if (i % 3 !== 1) return;
        const pick = loaded[(used * 7 + i) % loaded.length];
        applyGlbVehicle(vehicle, pick.gltf, pick.asset.length, pick.asset.name);
        used++;
      });
      // Swap parked motorcycles for the CC0 Kenney motorcycle model.
      const bikeDonors = this.vehicles.filter(v => v.isMotorcycle && !v.glbWheels);
      let bikes = 0;
      const bikeAsset = loaded.find(item => item.asset.name === 'motorcycle');
      if (bikeAsset) {
        for (const vehicle of bikeDonors) {
          applyGlbVehicle(vehicle, bikeAsset.gltf, bikeAsset.asset.length, bikeAsset.asset.name);
          vehicle.isMotorcycle = true;
          bikes++;
        }
      }
      this.kenneyMotorcycleCount = bikes;
      this.kenneyVehicleCount = used;
      return used;
    } catch (error) {
      this.kenneyVehicleError = error?.message || String(error);
      console.warn('TIA CITY Kenney vehicles could not be loaded:', this.kenneyVehicleError);
      return 0;
    }
  }

  async loadRealPeople() {
    try {
      const loader = new GLTFLoader();
      const remoteResults = await Promise.allSettled(
        REAL_PEOPLE_ASSETS.map(async asset => ({
          ...asset,
          gltf: await loadGLTFWithTimeout(loader, asset.url, asset.name)
        }))
      );
      const remoteVariants = remoteResults
        .filter(result => result.status === 'fulfilled')
        .map(result => result.value)
        .filter(item => item.gltf?.scene && item.gltf.animations?.length);

      let variants = remoteVariants;
      this.realPeopleSource = 'vinish-cc-by-4.0';
      if (variants.length === 0) {
        this.realPeopleError = remoteResults
          .map((result, index) => result.status === 'rejected'
            ? REAL_PEOPLE_ASSETS[index].name + ': ' + (result.reason?.message || String(result.reason))
            : null)
          .filter(Boolean)
          .join('; ') || 'No compatible textured pedestrian model could be loaded.';
        const fallback = await loadGLTFWithTimeout(loader, HUMAN_MODEL_URL, 'Local fallback human', 10000);
        if (!fallback.scene || !fallback.animations?.length) throw new Error('The local fallback human asset has no rigged animation clips.');
        variants = [{ name: 'quaternius-local-fallback', url: HUMAN_MODEL_URL, gltf: fallback }];
        this.realPeopleSource = 'quaternius-local-fallback';
      }

      this.peopleVariantNames = variants.map(item => item.name);
      this.realPeopleVariantCount = variants.length;
      for (const slot of this.people) {
        const variant = variants[(slot.index * 5 + (slot.kind === 'idle' ? 1 : 0)) % variants.length];
        const built = variant.name === 'quaternius-local-fallback'
          ? setupPedestrianModel(variant.gltf, slot, slot.index)
          : setupTexturedPedestrianModel(variant.gltf, slot, slot.index);
        slot.holder = built.holder;
        slot.model = built.model;
        slot.lodPairs = built.lodPairs || [];
        slot.modelHeight = built.modelHeight;
        slot.modelVariant = variant.name;
        slot.mixer = new THREE.AnimationMixer(built.model);
        slot.idleAction = slot.mixer.clipAction(built.idleClip);
        slot.idleAction.play();
        slot.walkAction = slot.mixer.clipAction(built.walkClip);
        slot.walkAction.setLoop(THREE.LoopRepeat, Infinity);
        slot.walkAction.play();
        // Desynchronise the crowd: every pedestrian starts at a different point of the gait/idle cycle.
        const phase = ((slot.index * 0.61803398875) % 1);
        slot.walkAction.time = phase * built.walkClip.duration;
        slot.idleAction.time = ((phase * 7.13) % 1) * built.idleClip.duration;
        slot.idleAction.timeScale = 0.85 + ((slot.index * 29) % 7) / 20;
        slot.walkBlend = slot.kind === 'walk' ? 1 : 0;
        slot.gaitScale = 1;
        slot.walkAction.setEffectiveWeight(slot.walkBlend);
        slot.idleAction.setEffectiveWeight(1 - slot.walkBlend);
        this.scene.add(slot.holder);
      }
      this.realPeopleLoaded = this.people.length > 0 && this.people.every(person => person.model);
      if (!this.realPeopleLoaded) throw new Error('Not every pedestrian slot received a model.');
      return true;
    } catch (error) {
      this.realPeopleError = error?.message || String(error);
      for (const slot of this.people) {
        if (slot.holder) slot.holder.visible = false;
      }
      console.warn('TIA CITY pedestrian models could not be loaded:', this.realPeopleError);
      return false;
    }
  }

  pointCollides(px, pz, pad = 0.2) {
    const nearby = querySpatialGrid(this.staticGrid, px, pz, pad + 1);
    for (const box of nearby) {
      if (px > box.minX - pad && px < box.maxX + pad && pz > box.minZ - pad && pz < box.maxZ + pad) return true;
    }
    return false;
  }

  getDynamicColliders(position) {
    const result = [];
    for (const vehicle of this.vehicles) {
      if (!vehicle.active || !vehicle.group.visible) continue;
      const distance = Math.hypot(vehicle.group.position.x - position.x, vehicle.group.position.z - position.z);
      if (distance > 30) continue;
      result.push({
        x: vehicle.group.position.x,
        z: vehicle.group.position.z,
        radius: Math.max(vehicle.halfWidth, vehicle.halfLength) + 0.25,
        type: 'vehicle',
        vehicle
      });
    }
    for (const person of this.people) {
      if (!person.holder || !person.holder.visible || person.index >= this.activePedestrians) continue;
      const distance = Math.hypot(person.x - position.x, person.z - position.z);
      if (distance > 30) continue;
      result.push({ x: person.x, z: person.z, radius: 0.45, type: 'person' });
    }
    return result;
  }

  getNearestVehicle(position, maxDistance = 5.5) {
    let nearest = null;
    let nearestDistance = maxDistance;
    for (const vehicle of this.vehicles) {
      if (vehicle.driven || !vehicle.active) continue;
      const distance = Math.hypot(vehicle.group.position.x - position.x, vehicle.group.position.z - position.z);
      if (distance < nearestDistance) {
        nearest = vehicle;
        nearestDistance = distance;
      }
    }
    return nearest ? { vehicle: nearest, distance: nearestDistance } : null;
  }

  getNearestMotorcycle(position, maxDistance = 5.5) {
    let nearest = null;
    let nearestDistance = maxDistance;
    for (const vehicle of this.motorcycles) {
      if (vehicle.driven || !vehicle.active) continue;
      const distance = Math.hypot(vehicle.group.position.x - position.x, vehicle.group.position.z - position.z);
      if (distance < nearestDistance) {
        nearest = vehicle;
        nearestDistance = distance;
      }
    }
    return nearest ? { vehicle: nearest, distance: nearestDistance } : null;
  }

  isNearRepairShop(position, maxDistance = 6) {
    const shop = { x: -32, z: 32 };
    return Math.hypot(shop.x - position.x, shop.z - position.z) <= maxDistance;
  }

  isNearGasStation(position, maxDistance = 6) {
    const station = { x: 32, z: -32 };
    return Math.hypot(station.x - position.x, station.z - position.z) <= maxDistance;
  }

  refuelVehicle(vehicle) {
    if (!vehicle) return false;
    vehicle.fuel = vehicle.maxFuel || 100;
    return true;
  }

  repairVehicle(vehicle) {
    if (!vehicle) return false;
    vehicle.health = vehicle.maxHealth || 100;
    return true;
  }

  getNearestPerson(position, maxDistance = 3.8) {
    let nearest = null;
    let nearestDistance = maxDistance;
    for (const person of this.people) {
      if (!person.holder || !person.holder.visible) continue;
      const distance = Math.hypot(person.holder.position.x - position.x, person.holder.position.z - position.z);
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
      nearest.person.interactionUntil = this.elapsed + 2.2;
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
    if (!vehicle || vehicle.driven || !vehicle.active) return false;
    vehicle.driven = true;
    vehicle.parked = false;
    vehicle.driveSpeed = 0;
    vehicle.heading = vehicle.group.rotation.y;
    return true;
  }

  exitVehicle(vehicle) {
    if (!vehicle) return;
    vehicle.driven = false;
    vehicle.parked = true;
    vehicle.driveSpeed = 0;
    vehicle.speed = 0;
    vehicle.steerAngle = 0;
  }

  driveVehicle(vehicle, delta, keys, player) {
    if (!vehicle || !vehicle.driven) return;
    const hasFuel = (vehicle.fuel ?? 100) > 0.01;
    const forward = hasFuel ? Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) : 0;
    const steer = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const braking = keys.has('Space');
    const speed = vehicle.driveSpeed;
    const isMotorcycle = Boolean(vehicle.isMotorcycle);

    if (braking) {
      // Hand/foot brake: progressive deceleration from ~9 m/s² at walking pace to ~18 m/s² at top speed.
      const brakeForce = (isMotorcycle ? 11 : 9) + Math.abs(speed) * (isMotorcycle ? 0.4 : 0.3);
      vehicle.driveSpeed -= Math.sign(speed) * Math.min(Math.abs(speed), brakeForce * delta);
    } else if (forward > 0) {
      const boost = speed < 0
        ? (isMotorcycle ? 17 : 14)
        : (isMotorcycle ? 9.5 : 7.4) * (1 - Math.min(Math.abs(speed) / (isMotorcycle ? 45 : 31), isMotorcycle ? 0.85 : 0.9));
      vehicle.driveSpeed += boost * delta;
    } else if (forward < 0) {
      if (speed > 0.4) {
        vehicle.driveSpeed = Math.max(0, vehicle.driveSpeed - ((isMotorcycle ? 8 : 7) + speed * (isMotorcycle ? 0.4 : 0.35)) * delta);
      } else {
        vehicle.driveSpeed -= (isMotorcycle ? 5.5 : 4.4) * delta;
      }
    } else {
      const drag = Math.abs(speed) > 0.05 ? (isMotorcycle ? 0.3 : 0.4) + Math.abs(speed) * (isMotorcycle ? 0.06 : 0.045) : 0;
      vehicle.driveSpeed -= Math.sign(speed) * Math.min(Math.abs(speed), drag * delta);
    }
    vehicle.driveSpeed = THREE.MathUtils.clamp(vehicle.driveSpeed, isMotorcycle ? -9 : -7.5, isMotorcycle ? 42 : 29);
    vehicle.fuel = Math.max(0, (vehicle.fuel ?? 100) - Math.abs(vehicle.driveSpeed) * delta * 0.012);

    const maxSteer = (isMotorcycle ? 0.72 : 0.58) / (1 + Math.abs(vehicle.driveSpeed) * (isMotorcycle ? 0.1 : 0.16));
        const targetSteer = steer * maxSteer;
    if (isMotorcycle && (!vehicle.wheelBase || vehicle.wheelBase < 1.2)) vehicle.wheelBase = 1.3;

    vehicle.steerAngle = THREE.MathUtils.damp(vehicle.steerAngle, targetSteer, 8, delta);
    if (vehicle.steeringWheel) {
      vehicle.steeringWheel.rotation.z = THREE.MathUtils.clamp(vehicle.steerAngle * 1.35, -0.82, 0.82);
    }
    if (Math.abs(vehicle.driveSpeed) > 0.05) {
      // Positive steering input must rotate left from the driver viewpoint in the +Z-forward vehicle coordinate frame.
      vehicle.heading -= Math.tan(vehicle.steerAngle) / vehicle.wheelBase * vehicle.driveSpeed * delta;
    }
    vehicle.group.rotation.y = vehicle.heading;

    const dirX = Math.sin(vehicle.heading);
    const dirZ = Math.cos(vehicle.heading);
    const startX = vehicle.group.position.x;
    const startZ = vehicle.group.position.z;
    const nextX = startX + dirX * vehicle.driveSpeed * delta;
    const nextZ = startZ + dirZ * vehicle.driveSpeed * delta;
    const cos = Math.cos(vehicle.heading);
    const sin = Math.sin(vehicle.heading);
    const offsets = [
      [0, 0],
      [vehicle.halfWidth * 0.85, vehicle.halfLength * 0.9],
      [-vehicle.halfWidth * 0.85, vehicle.halfLength * 0.9],
      [vehicle.halfWidth * 0.85, -vehicle.halfLength * 0.9],
      [-vehicle.halfWidth * 0.85, -vehicle.halfLength * 0.9]
    ];
    let blocked = false;
    let blockedByYieldingPedestrian = false;
    const travelX = nextX - startX;
    const travelZ = nextZ - startZ;
    const sweepSteps = Math.max(1, Math.ceil(Math.hypot(travelX, travelZ) / 0.3));
    for (let step = 1; step <= sweepSteps && !blocked; step++) {
      const progress = step / sweepSteps;
      const sampleX = startX + travelX * progress;
      const sampleZ = startZ + travelZ * progress;
      for (const [ox, oz] of offsets) {
        const wx = sampleX + ox * cos + oz * sin;
        const wz = sampleZ - ox * sin + oz * cos;
        const nearby = querySpatialGrid(this.staticGrid, wx, wz, 0.7);
        for (const box of nearby) {
          if (circleIntersectsAABB(wx, wz, 0.35, box)) { blocked = true; break; }
        }
        if (blocked) break;
      }
      if (blocked) break;
      for (const other of this.vehicles) {
        if (other === vehicle || !other.active || !other.group.visible) continue;
        const dx = other.group.position.x - sampleX;
        const dz = other.group.position.z - sampleZ;
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        if (Math.abs(lx) < vehicle.halfWidth + other.halfWidth + 0.08 && Math.abs(lz) < (vehicle.halfLength + other.halfLength) * 0.9 + 0.08) {
          blocked = true;
          break;
        }
      }
      if (blocked) break;
      for (const person of this.people) {
        if (!person.holder || !person.holder.visible || person.index >= this.activePedestrians) continue;
        const dx = person.x - sampleX;
        const dz = person.z - sampleZ;
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        if (Math.abs(lx) < vehicle.halfWidth + 0.45 && Math.abs(lz) < vehicle.halfLength + 0.45) {
          blocked = true;
          blockedByYieldingPedestrian = true;
          // A person always gets the right of way. The vehicle stops and the
          // pedestrian turns back along the sidewalk instead of being struck.
          const awayDir = person.dir * -1;
          person.dir = awayDir;
          person.turning = 0.7;
          person.turnFrom = person.yaw;
          person.turnTo = person.axis === 'z'
            ? (awayDir > 0 ? 0 : Math.PI)
            : (awayDir > 0 ? Math.PI / 2 : -Math.PI / 2);
          person.avoidTimer = 0;
          person.state = 'RecalculatingPath';
          person.walkAction.timeScale = 0.2;
          break;
        }
      }
    }
    if (!blocked) {
      vehicle.group.position.x = THREE.MathUtils.clamp(nextX, -204, 204);
      vehicle.group.position.z = THREE.MathUtils.clamp(nextZ, -204, 204);
    } else {
      vehicle.driveSpeed *= 0.15;
      if (Math.abs(vehicle.driveSpeed) < 0.05) vehicle.driveSpeed = 0;
      // Apply impact damage once at meaningful speed. The speed loss above then prevents
      // a car held against a wall from taking damage again on every rendered frame.
      const impactDamage = collisionDamageForSpeed(speed, blockedByYieldingPedestrian);
      if (impactDamage > 0) vehicle.health = Math.max(0, (vehicle.health ?? 100) - impactDamage);
    }

    vehicle.wheelSpin -= vehicle.driveSpeed * delta / vehicle.wheelRadius;
    updateWheelMatrices(vehicle);
    this.cabinRoll = THREE.MathUtils.damp(this.cabinRoll, -vehicle.steerAngle * Math.min(Math.abs(vehicle.driveSpeed) / 14, 1) * 0.22, 5, delta);
    const accel = (vehicle.driveSpeed - speed) / Math.max(delta, 0.001);
    this.cabinPitch = THREE.MathUtils.damp(this.cabinPitch, THREE.MathUtils.clamp(-accel * 0.006, -0.035, 0.035), 4, delta);
    player.position.set(vehicle.group.position.x, 0, vehicle.group.position.z);
  }

  signalState(axis) {
    return signalStateAt(this.elapsed, axis);
  }

  updateSignals() {
    const states = { z: this.signalState('z'), x: this.signalState('x') };
    if (this.lastSignalStates && this.lastSignalStates.z === states.z && this.lastSignalStates.x === states.x) return;
    this.lastSignalStates = states;
    let i = 0;
    const color = new THREE.Color();
    for (const signal of this.signalBulbs) {
      const state = states[signal.axis];
      const litIndex = state === 'green' ? 2 : state === 'yellow' ? 1 : 0;
      for (let b = 0; b < 3; b++) {
        if (b === litIndex) color.copy(b === 0 ? this.signalRedLit : b === 1 ? this.signalYellowLit : this.signalGreenLit);
        else color.copy(b === 0 ? this.signalRed : b === 1 ? this.signalYellow : this.signalGreen);
        this.signalBulbMesh.setColorAt(i, color);
        i++;
      }
    }
    this.signalBulbMesh.instanceColor.needsUpdate = true;
  }

  // Animation level of detail: full rate near the player, every third frame (with the accumulated
  // time step, so speed is unchanged) from 35 to 95 m, none beyond.
  tickMixer(person, delta, distance) {
    if (distance >= 95) return;
    if (distance < 35) {
      person.mixer.update(delta + (person.lodAccum || 0));
      person.lodAccum = 0;
      this.mixerUpdates++;
      return;
    }
    person.lodAccum = (person.lodAccum || 0) + delta;
    person.lodTick = ((person.lodTick || 0) + 1) % 3;
    if (person.lodTick === (person.index % 3)) {
      person.mixer.update(person.lodAccum);
      person.lodAccum = 0;
      this.mixerUpdates++;
    }
  }

  // Pedestrian meshes have frustumCulled=false (skinned bounds are unreliable), so every person within
  // range used to be drawn even behind the camera. Test their position against the view frustum instead.
  cullPedestrians(camera) {
    if (!this._frustum) {
      this._frustum = new THREE.Frustum();
      this._cullMatrix = new THREE.Matrix4();
      this._cullSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
    }
    camera.updateMatrixWorld();
    this._cullMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._cullMatrix);
    let hidden = 0, farCount = 0;
    for (const person of this.people) {
      const holder = person.holder;
      if (!holder || !holder.visible || !person.model) continue;
      this._cullSphere.center.set(holder.position.x, 1, holder.position.z);
      // Hide only the rendered model: holder.visible keeps meaning "within simulation/render range".
      person.model.visible = this._frustum.intersectsSphere(this._cullSphere);
      if (!person.model.visible) hidden++;
      else if (person.lodPairs && person.lodPairs.length) {
        const far = Math.hypot(holder.position.x - camera.position.x, holder.position.z - camera.position.z) > 32;
        for (const pair of person.lodPairs) { pair.high.visible = !far; pair.low.visible = far; }
        if (far) farCount++;
      }
    }
    this.lastCulledPedestrians = hidden;
    this.lastFarPedestrians = farCount;
    this.updateContactShadows();
  }

  // Soft contact shadows under cars and pedestrians: one instanced quad mesh (a single draw call)
  // so nothing looks like it floats, also at quality levels where real shadows are off.
  updateContactShadows() {
    const MAX = 220;
    if (!this._blobs) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
      gradient.addColorStop(0, 'rgba(0,0,0,0.62)');
      gradient.addColorStop(0.55, 'rgba(0,0,0,0.3)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 64, 64);
      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
      const geometry = new THREE.PlaneGeometry(1, 1);
      geometry.rotateX(-Math.PI / 2);
      this._blobs = new THREE.InstancedMesh(geometry, material, MAX);
      this._blobs.name = 'contact-shadows';
      this._blobs.frustumCulled = false;
      this._blobs.renderOrder = 1;
      this._blobMatrix = new THREE.Matrix4();
      this._blobQuat = new THREE.Quaternion();
      this._blobPos = new THREE.Vector3();
      this._blobScale = new THREE.Vector3();
      this._blobAxis = new THREE.Vector3(0, 1, 0);
      this.scene.add(this._blobs);
    }
    let n = 0;
    const put = (x, y, z, yaw, w, d) => {
      if (n >= MAX) return;
      this._blobQuat.setFromAxisAngle(this._blobAxis, yaw);
      this._blobPos.set(x, y, z);
      this._blobScale.set(w, 1, d);
      this._blobMatrix.compose(this._blobPos, this._blobQuat, this._blobScale);
      this._blobs.setMatrixAt(n++, this._blobMatrix);
    };
    for (const vehicle of this.vehicles) {
      if (!vehicle.active || !vehicle.group.visible) continue;
      const g = vehicle.group;
      put(g.position.x, g.position.y + 0.035, g.position.z, g.rotation.y, 2.7, 5.4);
    }
    for (const person of this.people) {
      if (!person.holder || !person.holder.visible || (person.model && !person.model.visible)) continue;
      put(person.holder.position.x, person.holder.position.y + 0.025, person.holder.position.z, 0, 1.0, 1.0);
    }
    this._blobs.count = n;
    this._blobs.instanceMatrix.needsUpdate = true;
  }

  update(delta, elapsed, playerPosition, playerInVehicle = false) {
    this.elapsed = elapsed;
    this.updateSignals();

    // Traffic simulation: lanes, red lights, spacing.
    const activeTraffic = this.trafficVehicles.slice(0, Math.max(0, this.activeTraffic));
    // Ignore inactive and player-driven vehicles so stale traffic cannot brake active cars.
    const laneGroups = groupVehiclesByLane(activeTraffic);

    const bounds = 168;
    for (const vehicle of this.vehicles) {
      const active = vehicle.active && !vehicle.driven && !vehicle.parked && activeTraffic.includes(vehicle);
      vehicle.group.visible = active || vehicle.driven || vehicle.parked || vehicle === this.bus && vehicle.active && !vehicle.parked;
      if (!vehicle.driven && playerPosition) {
        // Cars beyond fog-dominated range are skipped in rendering (they keep simulating).
        const cullX = vehicle.group.position.x - playerPosition.x;
        const cullZ = vehicle.group.position.z - playerPosition.z;
        const cullRange = vehicle.parked ? 125 : 175;
        if (cullX * cullX + cullZ * cullZ > cullRange * cullRange) vehicle.group.visible = false;
      }
      if (!vehicle.active) {
        vehicle.group.visible = false;
        continue;
      }
      if (vehicle.driven || vehicle.parked) continue;
      if (!active) continue;

      let targetSpeed = vehicle.baseSpeed;
      const aheadVector = vehicle.axis === 'z' ? vehicle.group.position.z : vehicle.group.position.x;
      vehicle.yieldingToPlayer = false;
      vehicle.yieldingToPedestrian = false;

      // A person standing in a traffic lane has right of way. Cars brake early
      // and remain stopped until the crossing is clear.
      const playerAhead = vehicle.axis === 'z'
        ? (playerPosition.z - aheadVector) * vehicle.dir
        : (playerPosition.x - aheadVector) * vehicle.dir;
      const playerLaneOffset = vehicle.axis === 'z'
        ? Math.abs(playerPosition.x - vehicle.lane)
        : Math.abs(playerPosition.z - vehicle.lane);
      if (!playerInVehicle && playerLaneOffset < 4.8 && playerAhead > 0.5 && playerAhead < 27) {
        const stoppingBuffer = 5.5;
        const safeApproachSpeed = Math.sqrt(Math.max(0, 2 * 4.5 * (playerAhead - stoppingBuffer)));
        targetSpeed = Math.min(targetSpeed, safeApproachSpeed);
        vehicle.yieldingToPlayer = true;
      }

      // Pedestrians also receive priority when they step into the carriageway.
      if (!vehicle.yieldingToPlayer) {
        for (const person of this.people) {
          if (!person.holder || !person.holder.visible || person.index >= this.activePedestrians) continue;
          const personAhead = vehicle.axis === 'z'
            ? (person.z - aheadVector) * vehicle.dir
            : (person.x - aheadVector) * vehicle.dir;
          const laneOffset = vehicle.axis === 'z'
            ? Math.abs(person.x - vehicle.lane)
            : Math.abs(person.z - vehicle.lane);
          if (personAhead > -1 && personAhead < 16 && laneOffset < 2.5) {
            const stoppingBuffer = 4.5;
            const safeApproachSpeed = Math.sqrt(Math.max(0, 2 * 4.5 * (personAhead - stoppingBuffer)));
            targetSpeed = Math.min(targetSpeed, safeApproachSpeed);
            vehicle.yieldingToPedestrian = true;
            break;
          }
        }
      }

      // Red light / yellow dilemma check, plus "do not block the box" while cross traffic clears.
      let stopDecision = null;
      if (vehicle.axis === 'z' || vehicle.axis === 'x') {
        stopDecision = redLightDecision({ ahead: aheadVector, axis: vehicle.axis, dir: vehicle.dir, elapsed, speed: vehicle.speed });
        if (!stopDecision) {
          const nextIntersection = nextIntersectionAlong(aheadVector, vehicle.dir);
          if (Math.abs(nextIntersection) <= 140) {
            const stopLine = nextIntersection - vehicle.dir * STOP_LINE_CLEARANCE;
            const distanceToStop = (stopLine - aheadVector) * vehicle.dir;
            if (distanceToStop >= -1.2 && distanceToStop < 6 && junctionBlocked(vehicle, activeTraffic, nextIntersection)) {
              stopDecision = {
                intersection: nextIntersection, stopLine, distanceToStop, mustStop: true,
                targetSpeed: Math.max(0, (distanceToStop - 0.7) * 2.2)
              };
            }
          }
        }
        if (stopDecision) targetSpeed = Math.min(targetSpeed, stopDecision.targetSpeed);
      }
      // Spacing to car ahead in the same lane.
      const group = laneGroups.get(vehicle.axis + ':' + vehicle.lane + ':' + vehicle.dir);
      if (group) {
        let gap = Infinity;
        for (const other of group) {
          if (other === vehicle) continue;
          const otherPosition = other.axis === 'z' ? other.group.position.z : other.group.position.x;
          const difference = (otherPosition - aheadVector) * vehicle.dir;
          if (difference > 0 && difference < gap) gap = difference;
        }
        if (gap < 9) targetSpeed = Math.min(targetSpeed, Math.max(0, (gap - 5.5) * 2.4));
      }
      const yielding = vehicle.yieldingToPlayer || vehicle.yieldingToPedestrian || Boolean(stopDecision);
      vehicle.speed = vehicle.speed < targetSpeed
        ? THREE.MathUtils.damp(vehicle.speed, targetSpeed, 0.9, delta)
        : THREE.MathUtils.damp(vehicle.speed, targetSpeed, yielding ? 5.5 : 2.4, delta);
      if (targetSpeed === 0 && vehicle.speed < (yielding ? 0.2 : 0.12)) vehicle.speed = 0;

      const prevPos = vehicle.pos;
      let nextPos = prevPos + vehicle.dir * vehicle.speed * delta;
      // Never creep across the stop line on red: clamp the position at the line and stop there.
      if (stopDecision && stopDecision.mustStop) {
        const beforeLine = (stopDecision.stopLine - prevPos) * vehicle.dir >= -0.001;
        const pastLine = (stopDecision.stopLine - nextPos) * vehicle.dir < 0;
        if (beforeLine && pastLine) {
          nextPos = stopDecision.stopLine;
          vehicle.speed = 0;
        }
      }
      vehicle.pos = nextPos;
      if (vehicle.pos > bounds) vehicle.pos -= bounds * 2;
      if (vehicle.pos < -bounds) vehicle.pos += bounds * 2;
      if (vehicle.axis === 'z') vehicle.group.position.z = vehicle.pos;
      else vehicle.group.position.x = vehicle.pos;
      vehicle.wheelSpin -= vehicle.dir * vehicle.speed * delta / vehicle.wheelRadius;
      updateWheelMatrices(vehicle);
    }

    // Headlights.
    const night = this.night;
    for (const vehicle of this.vehicles) {
      if (!vehicle.active || !vehicle.group.visible) continue;
      const flash = vehicle.headlightFlashUntil > elapsed;
      const headIntensity = flash ? 3.6 : night ? 2.8 : 0.32;
      // Brake lights: bright while the car is slowing down noticeably.
      const braking = vehicle.speed < (vehicle.prevSpeed ?? vehicle.speed) - 0.02;
      vehicle.prevSpeed = vehicle.speed;
      const tailIntensity = braking ? 3.4 : night ? 1.95 : 0.5;
      vehicle.headlightMaterial.emissiveIntensity = headIntensity;
      vehicle.tailMaterial.emissiveIntensity = tailIntensity;
    }

    // Pedestrians.
    for (const person of this.people) {
      if (!person.holder || !person.model) continue;
      const active = person.index < this.activePedestrians;
      const interaction = person.interactionUntil > elapsed;
      if (!active) {
        person.state = 'Idle';
        person.holder.visible = false;
        continue;
      }
      if (person.kind === 'idle') {
        person.state = interaction ? 'Waiting' : 'Idle';
        person.holder.position.set(person.baseX, 0.055, person.baseZ);
        const distance = Math.hypot(playerPosition.x - person.baseX, playerPosition.z - person.baseZ);
        person.holder.visible = distance < 100;
        person.holder.rotation.y = interaction
          ? Math.atan2(playerPosition.x - person.baseX, playerPosition.z - person.baseZ)
          : person.yaw;
        // Blend the idle pose back in smoothly instead of snapping weights.
        person.walkBlend = (person.walkBlend ?? 0) + (0 - (person.walkBlend ?? 0)) * Math.min(1, delta * 4.5);
        person.walkAction.setEffectiveWeight(person.walkBlend);
        person.idleAction.setEffectiveWeight(1 - person.walkBlend);
        this.tickMixer(person, delta, distance);
        continue;
      }

      let gaitTarget = 1;
      if (interaction) {
        person.state = 'Waiting';
        gaitTarget = 0.2;
      } else {
        if (person.turning > 0) {
          person.state = 'RecalculatingPath';
          person.turning = Math.max(0, person.turning - delta);
          const progress = 1 - person.turning / 0.7;
          // Ease-in-out turn so the walker does not pivot at constant angular speed.
          const eased = progress * progress * (3 - 2 * progress);
          person.yaw = person.turnFrom + (person.turnTo - person.turnFrom) * eased;
          gaitTarget = 0.4;
          if (person.turning <= 0) {
            person.pos = person.dir > 0 ? person.from : person.to;
            if (person.axis === 'z') { person.x = person.coord; person.z = person.pos; }
            else { person.x = person.pos; person.z = person.coord; }
            person.state = 'Walking';
          }
        } else {
          const movementX = person.axis === 'z' ? 0 : person.dir;
          const movementZ = person.axis === 'z' ? person.dir : 0;
          const nextX = person.x + movementX * person.speed * delta;
          const nextZ = person.z + movementZ * person.speed * delta;

          // Vehicle avoidance: stop if a car is close ahead.
          let vehicleAhead = false;
          for (const vehicle of this.vehicles) {
            if (!vehicle.active || !vehicle.group.visible) continue;
            const vx = vehicle.group.position.x - person.x;
            const vz = vehicle.group.position.z - person.z;
            const forwardDot = vx * movementX + vz * movementZ;
            if (forwardDot > 0 && forwardDot < 7 && Math.hypot(vx, vz) < 4.2) {
              vehicleAhead = true;
              break;
            }
          }

          let blocked = vehicleAhead;
          if (!blocked) {
            // Static world obstacles.
            const nearby = querySpatialGrid(this.staticGrid, nextX, nextZ, 0.6);
            for (const box of nearby) {
              if (circleIntersectsAABB(nextX, nextZ, 0.42, box)) { blocked = true; break; }
            }
          }
          if (!blocked) {
            // Other pedestrians.
            for (const other of this.people) {
              if (other === person || !other.holder || !other.holder.visible) continue;
              if (other.index >= this.activePedestrians) continue;
              if (Math.hypot(other.x - nextX, other.z - nextZ) < 0.72) { blocked = true; break; }
            }
          }

          if (vehicleAhead) {
            person.state = 'AvoidingVehicle';
            person.avoidTimer += delta;
            gaitTarget = 0.15;
            if (person.avoidTimer > 2.0) {
              person.dir *= -1;
              person.turning = 0.7;
              person.turnFrom = person.yaw;
              const nextTarget = person.axis === 'z'
                ? (person.dir > 0 ? 0 : Math.PI)
                : (person.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
              person.turnTo = nextTarget;
              person.avoidTimer = 0;
              person.state = 'RecalculatingPath';
            }
          } else if (blocked) {
            person.state = 'AvoidingObstacle';
            person.avoidTimer += delta;
            gaitTarget = 0.2;
            if (person.avoidTimer > 0.45) {
              person.dir *= -1;
              person.turning = 0.7;
              person.turnFrom = person.yaw;
              const nextTarget = person.axis === 'z'
                ? (person.dir > 0 ? 0 : Math.PI)
                : (person.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
              person.turnTo = nextTarget;
              person.avoidTimer = 0;
              person.state = 'RecalculatingPath';
            }
          } else {
            person.state = 'Walking';
            person.avoidTimer = 0;
            person.pos += person.dir * person.speed * delta;
            const limit = person.dir > 0 ? person.to : person.from;
            if ((person.dir > 0 && person.pos >= limit) || (person.dir < 0 && person.pos <= limit)) {
              person.pos = limit;
              person.dir *= -1;
              person.turning = 0.7;
              person.turnFrom = person.yaw;
              const nextTarget = person.axis === 'z'
                ? (person.dir > 0 ? 0 : Math.PI)
                : (person.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
              person.turnTo = nextTarget;
              person.state = 'RecalculatingPath';
            }
            const dx = person.axis === 'z' ? 0 : person.dir;
            const dz = person.axis === 'z' ? person.dir : 0;
            person.yaw = Math.atan2(dx, dz);
            gaitTarget = Math.max(0.75, Math.min(1.35, person.speed / 1.0));
            if (person.axis === 'z') {
              person.x = person.coord;
              person.z = person.pos;
            } else {
              person.x = person.pos;
              person.z = person.coord;
            }
          }
        }
      }

      person.holder.position.set(person.x, 0.055, person.z);
      const distance = Math.hypot(playerPosition.x - person.x, playerPosition.z - person.z);
      person.holder.visible = distance < 105;
      person.holder.rotation.y = interaction
        ? Math.atan2(playerPosition.x - person.x, playerPosition.z - person.z)
        : person.yaw;
      // Smoothly cross-fade walk/idle poses and ease the gait speed changes.
      const blendTarget = interaction ? 0 : 1;
      person.walkBlend = (person.walkBlend ?? 1) + (blendTarget - (person.walkBlend ?? 1)) * Math.min(1, delta * 4.5);
      person.gaitScale = (person.gaitScale ?? 1) + (gaitTarget - (person.gaitScale ?? 1)) * Math.min(1, delta * 3.5);
      person.walkAction.setEffectiveWeight(person.walkBlend);
      person.idleAction.setEffectiveWeight(1 - person.walkBlend);
      person.walkAction.timeScale = person.gaitScale;
      this.tickMixer(person, delta, distance);
    }
  }

  setDensity(trafficFactor, pedestrianFactor) {
    trafficFactor = normalizeDensityFactor(trafficFactor);
    pedestrianFactor = normalizeDensityFactor(pedestrianFactor);
    this.activeTraffic = Math.max(4, Math.min(this.trafficVehicles.length, Math.round(this.trafficVehicles.length * trafficFactor)));
    this.activePedestrians = Math.max(6, Math.min(this.people.length, Math.round(this.people.length * pedestrianFactor)));
    const activeSet = new Set(this.trafficVehicles.slice(0, this.activeTraffic));
    for (const vehicle of this.vehicles) {
      vehicle.active = activeAfterDensity(
        vehicle,
        this.trafficVehicles.includes(vehicle),
        activeSet.has(vehicle),
        trafficFactor
      );
    }
  }

  setNight(enabled) {
    this.night = enabled;
  }

  getTrafficProximity(position) {
    let nearest = 1e9;
    let moving = 0;
    for (const vehicle of this.trafficVehicles) {
      if (!vehicle.active || !vehicle.group.visible || vehicle.speed < 0.2) continue;
      moving++;
      const distance = Math.hypot(vehicle.group.position.x - position.x, vehicle.group.position.z - position.z);
      if (distance < nearest) nearest = distance;
    }
    return { nearest: Math.min(nearest, 80), moving };
  }
}
