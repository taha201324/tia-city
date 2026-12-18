import * as THREE from 'three';

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const materials = {
  road: new THREE.MeshStandardMaterial({ color: 0x30363c, roughness: 0.94 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0x9a9b96, roughness: 0.95 }),
  curb: new THREE.MeshStandardMaterial({ color: 0xc3c1b8, roughness: 0.9 }),
  line: new THREE.MeshStandardMaterial({ color: 0xe7e1ca, roughness: 0.8 }),
  grass: new THREE.MeshStandardMaterial({ color: 0x617b53, roughness: 1 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x66503b }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x47724d, roughness: 0.9 })
};

function addBox(scene, material, x, y, z, sx, sy, sz, colliders = null, rotation = 0) {
  const mesh = new THREE.Mesh(boxGeometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.rotation.y = rotation;
  mesh.castShadow = sy > 1;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (colliders) colliders.push({ minX: x - sx / 2, maxX: x + sx / 2, minZ: z - sz / 2, maxZ: z + sz / 2 });
  return mesh;
}

function makeBuilding(scene, x, z, width, depth, height, index, colliders) {
  const palettes = [0xc5b8a4, 0xb5b8bd, 0xd2c7b5, 0x9eaab0, 0xc8b4a1, 0xaaa49d, 0xd1d0c8];
  const base = new THREE.Color(palettes[index % palettes.length]);
  const bodyMat = new THREE.MeshStandardMaterial({ color: base, roughness: 0.88 });
  addBox(scene, bodyMat, x, height / 2, z, width, height, depth, colliders);
  const floorCount = Math.max(2, Math.floor(height / 3.2));
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x344c5a, roughness: 0.28, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe3ded3, roughness: 0.8 });
  for (let floor = 0; floor < floorCount; floor++) {
    const y = 1.35 + floor * (height - 1.8) / floorCount;
    const columns = Math.max(2, Math.floor(width / 2.15));
    for (let col = 0; col < columns; col++) {
      const wx = x - width / 2 + (col + 0.5) * width / columns;
      addBox(scene, windowMat, wx, y, z + depth / 2 + 0.012, width / columns * 0.58, 1.05, 0.035);
      addBox(scene, trimMat, wx, y - 0.58, z + depth / 2 + 0.035, width / columns * 0.64, 0.09, 0.07);
    }
  }
  for (let floor = 0; floor < floorCount; floor++) {
    const y = 1.35 + floor * (height - 1.8) / floorCount;
    const rows = Math.max(2, Math.floor(depth / 2.2));
    for (let side of [-1, 1]) {
      for (let col = 0; col < rows; col++) {
        const wz = z - depth / 2 + (col + 0.5) * depth / rows;
        addBox(scene, windowMat, x + side * (width / 2 + 0.012), y, wz, 0.035, 1.05, depth / rows * 0.58);
      }
    }
    for (let side of [-1, 1]) {
      for (let col = 0; col < columns; col++) {
        const wx = x - width / 2 + (col + 0.5) * width / columns;
        addBox(scene, windowMat, wx, y, z - side * (depth / 2 + 0.012), width / columns * 0.58, 1.05, 0.035);
      }
    }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.35, depth * 0.8), trimMat);
  roof.position.set(x, height + 0.15, z);
  roof.castShadow = true;
  scene.add(roof);
  if (height > 13) {
    const signMat = new THREE.MeshStandardMaterial({ color: [0x7657a8, 0x356d7a, 0x9b593f][index % 3], emissive: [0x291644, 0x102e32, 0x32170e][index % 3], emissiveIntensity: 0.35 });
    addBox(scene, signMat, x, 3.1, z + depth / 2 + 0.08, width * 0.55, 0.65, 0.16);
  }
}

function makeTree(scene, x, z, scale = 1) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * scale, 0.19 * scale, 2.3 * scale, 7), materials.trunk);
  trunk.position.set(x, 1.15 * scale, z);
  trunk.castShadow = true;
  scene.add(trunk);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.05 * scale, 9, 7), materials.leaf);
  crown.position.set(x, 2.65 * scale, z);
  crown.castShadow = true;
  scene.add(crown);
}

function makeBusStop(scene, x, z, rotation = 0) {
  const frame = new THREE.MeshStandardMaterial({ color: 0x344a55, metalness: 0.55, roughness: 0.42 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x7fa8b4, transparent: true, opacity: 0.28, roughness: 0.18 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x394c5a, roughness: 0.62 });
  const group = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 1.55), roof);
  top.position.y = 2.65;
  group.add(top);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.1), frame);
    post.position.set(side * 1.78, 1.35, -0.65);
    group.add(post);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.1, 1.2), glass);
    panel.position.set(side * 1.78, 1.3, 0.1);
    group.add(panel);
  }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.48), new THREE.MeshStandardMaterial({ color: 0x80664e }));
  bench.position.set(0, 0.58, 0.2);
  group.add(bench);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.0, 0.12), frame);
  sign.position.set(-2.15, 2.0, -0.55);
  group.add(sign);
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.035), new THREE.MeshStandardMaterial({ color: 0x7b6cff, emissive: 0x24164f }));
  marker.position.set(-2.15, 2.05, -0.47);
  group.add(marker);
  group.position.set(x, 0.2, z);
  group.rotation.y = rotation;
  scene.add(group);
}

function makeBench(scene, x, z, rotation = 0) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x89694e, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x303b43, metalness: 0.55 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.55), wood);
  seat.position.y = 0.62;
  group.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 0.12), wood);
  back.position.set(0, 1.0, -0.22);
  group.add(back);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.5), metal);
    leg.position.set(side * 0.82, 0.31, 0);
    group.add(leg);
  }
  group.position.set(x, 0.2, z);
  group.rotation.y = rotation;
  scene.add(group);
}

function makeTrashBin(scene, x, z) {
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.85, 10), new THREE.MeshStandardMaterial({ color: 0x435b58, roughness: 0.82 }));
  bin.position.set(x, 0.62, z);
  bin.castShadow = true;
  scene.add(bin);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 10), new THREE.MeshStandardMaterial({ color: 0x263a39, metalness: 0.25 }));
  lid.position.set(x, 1.1, z);
  scene.add(lid);
}

function makeStreetLamp(scene, x, z) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x303b43, metalness: 0.65, roughness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 5.1, 8), poleMat);
  pole.position.set(x, 2.55, z);
  pole.castShadow = true;
  scene.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.08), poleMat);
  arm.position.set(x + 0.48, 4.95, z);
  scene.add(arm);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0xffe6a3, emissive: 0xffbd55, emissiveIntensity: 0.25 }));
  bulb.position.set(x + 1, 4.86, z);
  scene.add(bulb);
}

export function buildCity(scene) {
  const colliders = [];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), materials.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  scene.add(ground);
  addBox(scene, materials.road, 0, 0, 0, 18, 0.12, 250);
  addBox(scene, materials.road, 0, 0, 0, 250, 0.12, 18);
  addBox(scene, materials.sidewalk, -11.2, 0.08, 0, 4.4, 0.22, 250);
  addBox(scene, materials.sidewalk, 11.2, 0.08, 0, 4.4, 0.22, 250);
  addBox(scene, materials.sidewalk, 0, 0.08, -11.2, 250, 0.22, 4.4);
  addBox(scene, materials.sidewalk, 0, 0.08, 11.2, 250, 0.22, 4.4);
  const stripeMat = materials.line;
  for (let z = -115; z <= 115; z += 8) {
    addBox(scene, stripeMat, -0.16, 0.075, z, 0.13, 0.018, 4.2);
    addBox(scene, stripeMat, 0.16, 0.075, z, 0.13, 0.018, 4.2);
  }
  for (let x = -115; x <= 115; x += 8) addBox(scene, stripeMat, x, 0.075, -0.16, 4.2, 0.018, 0.13);
  for (let z = -108; z <= 108; z += 36) {
    for (const side of [-1, 1]) {
      const bx = side * 24;
      const width = 10 + (Math.floor((z + 108) / 36) % 2) * 2;
      const depth = 14;
      const height = 11 + ((Math.floor((z + 108) / 36) * 7 + (side + 1) * 3) % 5) * 3.1;
      makeBuilding(scene, bx, z, width, depth, height, Math.abs(Math.floor(z / 36) + side * 3), colliders);
      makeTree(scene, side * 14.2, z - 10, 0.9);
      makeStreetLamp(scene, side * 13.1, z + 4);
      addBox(scene, materials.curb, side * 13.45, 0.18, z + 17, 0.22, 0.3, 0.3);
    }
  }
  for (let x = -108; x <= 108; x += 36) {
    for (const side of [-1, 1]) {
      makeBuilding(scene, x, side * 24, 14, 10, 12 + (Math.abs(x / 36) % 3) * 4, Math.abs(Math.floor(x / 36)) + 2, colliders);
      makeTree(scene, x - 10, side * 14.2, 0.85);
      makeStreetLamp(scene, x + 4, side * 13.1);
    }
  }
  makeBusStop(scene, 13.0, -31, Math.PI / 2);
  makeBusStop(scene, -13.0, 46, -Math.PI / 2);
  makeBench(scene, 13.0, 28, Math.PI / 2);
  makeBench(scene, -13.0, -58, -Math.PI / 2);
  makeTrashBin(scene, 13.0, -24);
  makeTrashBin(scene, -13.0, 53);
  const crosswalkMat = new THREE.MeshStandardMaterial({ color: 0xe5e5dd, roughness: 0.9 });
  for (let i = -4; i <= 4; i++) {
    addBox(scene, crosswalkMat, i * 1.5, 0.08, 10.1, 0.85, 0.025, 3.2);
    addBox(scene, crosswalkMat, 10.1, 0.08, i * 1.5, 3.2, 0.025, 0.85);
  }
  const wetMeshes = [];
  for (const child of scene.children) if (child.material === materials.road) wetMeshes.push(child);
  return {
    colliders,
    setWet(enabled) {
      materials.road.roughness = enabled ? 0.24 : 0.94;
      materials.road.color.setHex(enabled ? 0x202c38 : 0x30363c);
    },
    setNight(enabled) {
      for (const child of scene.children) {
        if (child.material && child.material.emissive) child.material.emissiveIntensity = enabled ? 0.9 : 0.25;
      }
    }
  };
}