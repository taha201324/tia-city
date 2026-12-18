import * as THREE from 'three';

const CITY_SIZE = 420;
const ROAD_LINES = [-140, -70, 0, 70, 140];
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);

function makeTexture(kind, variant = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext('2d');

  if (kind === 'asphalt') {
    context.fillStyle = '#303438';
    context.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 42000; i++) {
      const shade = 26 + Math.random() * 62;
      context.fillStyle = 'rgba(' + shade + ',' + shade + ',' + shade + ',' + (0.12 + Math.random() * 0.22) + ')';
      const size = Math.random() * 2.5 + 0.25;
      context.fillRect(Math.random() * 1024, Math.random() * 1024, size, size);
    }
    context.strokeStyle = 'rgba(10,14,18,.4)';
    context.lineWidth = 2.5;
    for (let i = 0; i < 28; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 1024;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + Math.random() * 52 - 26, y + Math.random() * 75);
      context.stroke();
    }
    context.strokeStyle = 'rgba(130,132,132,.12)';
    context.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 1024;
      context.beginPath();
      context.arc(x, y, 4 + Math.random() * 16, 0, Math.PI * 2);
      context.stroke();
    }
  } else if (kind === 'concrete') {
    context.fillStyle = '#9b9b94';
    context.fillRect(0, 0, 1024, 1024);
    context.strokeStyle = 'rgba(42,46,48,.2)';
    context.lineWidth = 2;
    for (let x = 0; x <= 1024; x += 128) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, 1024);
      context.stroke();
    }
    for (let y = 0; y <= 1024; y += 128) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(1024, y);
      context.stroke();
    }
    for (let i = 0; i < 23000; i++) {
      const shade = 92 + Math.random() * 105;
      context.fillStyle = 'rgba(' + shade + ',' + shade + ',' + shade + ',.13)';
      const size = Math.random() * 2.5 + 0.4;
      context.fillRect(Math.random() * 1024, Math.random() * 1024, size, size);
    }
    context.fillStyle = 'rgba(66,67,62,.07)';
    for (let i = 0; i < 28; i++) {
      const x = Math.random() * 1024;
      const width = 8 + Math.random() * 30;
      context.fillRect(x, 0, width, 1024);
    }
  } else if (kind === 'grass') {
    context.fillStyle = '#536b49';
    context.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 34000; i++) {
      const green = 55 + Math.random() * 75;
      context.fillStyle = 'rgba(' + (green * 0.68) + ',' + green + ',' + (green * 0.58) + ',.3)';
      context.fillRect(Math.random() * 1024, Math.random() * 1024, 1 + Math.random() * 2, 2 + Math.random() * 5);
    }
  } else if (kind === 'facade') {
    const bases = ['#9a7561', '#9da2a0', '#b6ad9e', '#807d78'];
    context.fillStyle = bases[variant % bases.length];
    context.fillRect(0, 0, 1024, 1024);
    if (variant === 0) {
      const brickColors = ['#9b7866', '#a4826d', '#876857', '#b18b75', '#8e6e5f'];
      for (let row = 0; row < 32; row++) {
        const offset = row % 2 ? 0 : -48;
        for (let col = -1; col < 12; col++) {
          const x = col * 104 + offset;
          const y = row * 32;
          context.fillStyle = brickColors[(row * 3 + col * 7 + 45) % brickColors.length];
          context.fillRect(x + 2, y + 2, 100, 28);
          context.strokeStyle = 'rgba(46,37,31,.38)';
          context.lineWidth = 2;
          context.strokeRect(x + 2, y + 2, 100, 28);
        }
      }
    } else if (variant === 1) {
      context.fillStyle = '#aeb5b6';
      context.fillRect(0, 0, 1024, 1024);
      context.strokeStyle = 'rgba(45,55,60,.32)';
      context.lineWidth = 5;
      for (let x = 0; x <= 1024; x += 128) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, 1024);
        context.stroke();
      }
      for (let y = 0; y <= 1024; y += 96) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(1024, y);
        context.stroke();
      }
    } else if (variant === 2) {
      context.fillStyle = '#c2b8a8';
      context.fillRect(0, 0, 1024, 1024);
      context.strokeStyle = 'rgba(82,73,62,.24)';
      context.lineWidth = 3;
      for (let y = 0; y < 1024; y += 160) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(1024, y);
        context.stroke();
      }
      for (let i = 0; i < 110; i++) {
        const x = Math.random() * 1024;
        const y = Math.random() * 1024;
        const radius = 4 + Math.random() * 25;
        context.fillStyle = 'rgba(65,57,49,.05)';
        context.beginPath();
        context.ellipse(x, y, radius, radius * 2, 0, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      context.fillStyle = '#777c80';
      context.fillRect(0, 0, 1024, 1024);
      for (let row = 0; row < 24; row++) {
        for (let col = 0; col < 8; col++) {
          const x = col * 132 + (row % 2) * 18;
          const y = row * 44;
          context.fillStyle = ['#85898a', '#73787a', '#96999a', '#818584'][(row + col) % 4];
          context.fillRect(x + 2, y + 2, 128, 40);
          context.strokeStyle = 'rgba(33,38,40,.28)';
          context.lineWidth = 2;
          context.strokeRect(x + 2, y + 2, 128, 40);
        }
      }
    }
    for (let i = 0; i < 22000; i++) {
      const shade = 80 + Math.random() * 150;
      context.fillStyle = 'rgba(' + shade + ',' + shade + ',' + shade + ',.1)';
      context.fillRect(Math.random() * 1024, Math.random() * 1024, 1.4, 1.4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  return texture;
}

function makeNormalMap(texture, strength = 3.5) {
  const source = texture.image;
  const sourceContext = source.getContext('2d');
  const sourceData = sourceContext.getImageData(0, 0, source.width, source.height).data;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d');
  const output = context.createImageData(canvas.width, canvas.height);
  const width = canvas.width;
  const height = canvas.height;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const left = ((y * width + Math.max(0, x - 1)) * 4);
      const right = ((y * width + Math.min(width - 1, x + 1)) * 4);
      const up = ((Math.max(0, y - 1) * width + x) * 4);
      const down = ((Math.min(height - 1, y + 1) * width + x) * 4);
      const l = sourceData[left] * 0.299 + sourceData[left + 1] * 0.587 + sourceData[left + 2] * 0.114;
      const r = sourceData[right] * 0.299 + sourceData[right + 1] * 0.587 + sourceData[right + 2] * 0.114;
      const u = sourceData[up] * 0.299 + sourceData[up + 1] * 0.587 + sourceData[up + 2] * 0.114;
      const d = sourceData[down] * 0.299 + sourceData[down + 1] * 0.587 + sourceData[down + 2] * 0.114;
      const nx = (l - r) * strength / 255;
      const ny = (u - d) * strength / 255;
      const length = Math.sqrt(nx * nx + ny * ny + 1);
      const index = (y * width + x) * 4;
      output.data[index] = (nx / length * 0.5 + 0.5) * 255;
      output.data[index + 1] = (ny / length * 0.5 + 0.5) * 255;
      output.data[index + 2] = (1 / length * 0.5 + 0.5) * 255;
      output.data[index + 3] = 255;
    }
  }

  context.putImageData(output, 0, 0);
  const normal = new THREE.CanvasTexture(canvas);
  normal.wrapS = texture.wrapS;
  normal.wrapT = texture.wrapT;
  normal.repeat.copy(texture.repeat);
  normal.anisotropy = 8;
  normal.generateMipmaps = true;
  return normal;
}

const roadTexture = makeTexture('asphalt');
roadTexture.repeat.set(3.2, 72);
const roadNormal = makeNormalMap(roadTexture, 2.4);
const concreteTexture = makeTexture('concrete');
concreteTexture.repeat.set(2.4, 48);
const concreteNormal = makeNormalMap(concreteTexture, 2.0);
const grassTexture = makeTexture('grass');
grassTexture.repeat.set(8, 8);
const grassNormal = makeNormalMap(grassTexture, 1.2);
const facadeMaps = [0, 1, 2, 3].map(index => {
  const map = makeTexture('facade', index);
  map.repeat.set(1, 1);
  return { map, normal: makeNormalMap(map, 1.8) };
});

const materials = {
  road: new THREE.MeshStandardMaterial({ color: 0xffffff, map: roadTexture, normalMap: roadNormal, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.91, metalness: 0.035 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0xffffff, map: concreteTexture, normalMap: concreteNormal, normalScale: new THREE.Vector2(0.38, 0.38), roughness: 0.9 }),
  curb: new THREE.MeshStandardMaterial({ color: 0xb9b7ae, roughness: 0.88 }),
  grass: new THREE.MeshStandardMaterial({ color: 0xffffff, map: grassTexture, normalMap: grassNormal, normalScale: new THREE.Vector2(0.22, 0.22), roughness: 1 }),
  foliage: new THREE.MeshStandardMaterial({ color: 0x4c7550, roughness: 0.93 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x604832, roughness: 1 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x506875, roughness: 0.13, metalness: 0.42, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.45 }),
  glassLit: new THREE.MeshPhysicalMaterial({ color: 0x9ca99e, roughness: 0.2, metalness: 0.16, emissive: 0xffdca2, emissiveIntensity: 0.02, clearcoat: 0.85 }),
  trim: new THREE.MeshStandardMaterial({ color: 0xd4d0c5, roughness: 0.76 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x303b42, roughness: 0.42, metalness: 0.72 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xffe6ad, emissive: 0xffc66b, emissiveIntensity: 0.15, roughness: 0.4 }),
  water: new THREE.MeshPhysicalMaterial({ color: 0x598da0, roughness: 0.09, metalness: 0.26, clearcoat: 1, transparent: true, opacity: 0.84, envMapIntensity: 1.1 })
};

const facadeColors = [0xc6b9a7, 0xb8bec0, 0xd0c8b7, 0xaab3b4, 0xc6b19e, 0x9f9b94, 0xd0cec5, 0xb7aa9c];
const signNames = ['MARKET', 'CAFE', 'BAKERY', 'STUDIO', 'OFFICE', 'BOOKS'];
const signMaterials = signNames.map((name, index) => {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  const tones = ['#344d59', '#695844', '#785b50', '#405a62', '#4b5969', '#5b654d'];
  ctx.fillStyle = tones[index];
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = '#eee8d8';
  ctx.font = '700 58px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 256, 57);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.72, metalness: 0.08 });
});

function addBox(parent, material, x, y, z, sx, sy, sz, rotation = 0, castShadow = false) {
  const mesh = new THREE.Mesh(boxGeometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.rotation.y = rotation;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function matrixFor(position, scale, rotation = 0) {
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotation, 0));
  return new THREE.Matrix4().compose(
    new THREE.Vector3(position[0], position[1], position[2]),
    quaternion,
    new THREE.Vector3(scale[0], scale[1], scale[2])
  );
}

function addInstances(parent, geometry, material, items, castShadow = false) {
  if (!items.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  for (let i = 0; i < items.length; i++) mesh.setMatrixAt(i, matrixFor(items[i].p, items[i].s, items[i].r || 0));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

function addGroundPlane(scene, geometry, material, x, y, z, rotation = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = rotation;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function makeBuilding(scene, x, z, width, depth, height, index, colliders) {
  const color = facadeColors[index % facadeColors.length];
  const facade = facadeMaps[index % facadeMaps.length];
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color,
    map: facade.map,
    normalMap: facade.normal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.84,
    metalness: index % 4 === 1 ? 0.12 : 0.025
  });
  const detail = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), bodyMaterial);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  detail.add(body);

  const floors = Math.max(2, Math.floor((height - 2.5) / 3.15));
  const frontColumns = Math.max(2, Math.floor(width / 2.5));
  const sideColumns = Math.max(2, Math.floor(depth / 2.5));
  const windowItems = [];
  const litItems = [];
  const sillItems = [];

  for (let floor = 0; floor < floors; floor++) {
    const y = 2.25 + floor * 3.12;
    for (let col = 0; col < frontColumns; col++) {
      const px = -width / 2 + (col + 0.5) * width / frontColumns;
      for (const side of [-1, 1]) {
        const p = [px, y, side * (depth / 2 + 0.055)];
        const item = { p, s: [width / frontColumns * 0.56, 1.5, 0.075] };
        ((floor + col + index) % 6 === 0 ? litItems : windowItems).push(item);
        sillItems.push({ p: [px, y - 0.82, side * (depth / 2 + 0.085)], s: [width / frontColumns * 0.68, 0.09, 0.13] });
      }
    }
    for (let col = 0; col < sideColumns; col++) {
      const pz = -depth / 2 + (col + 0.5) * depth / sideColumns;
      for (const side of [-1, 1]) {
        const item = { p: [side * (width / 2 + 0.055), y, pz], s: [0.075, 1.5, depth / sideColumns * 0.56], r: 0 };
        ((floor + col + index + 2) % 7 === 0 ? litItems : windowItems).push(item);
        sillItems.push({ p: [side * (width / 2 + 0.085), y - 0.82, pz], s: [0.13, 0.09, depth / sideColumns * 0.68] });
      }
    }
  }

  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.glass, windowItems, false);
  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.glassLit, litItems, false);
  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.trim, sillItems, false);

  const frameItems = [];
  const floorBands = [];
  const acUnits = [];
  const pilasters = [];
  for (let floor = 0; floor < floors; floor++) {
    const y = 2.25 + floor * 3.12;
    floorBands.push({ p: [0, y - 0.94, depth / 2 + 0.09], s: [width + 0.18, 0.08, 0.14] });
    floorBands.push({ p: [0, y - 0.94, -depth / 2 - 0.09], s: [width + 0.18, 0.08, 0.14] });
    floorBands.push({ p: [width / 2 + 0.09, y - 0.94, 0], s: [0.14, 0.08, depth + 0.18] });
    floorBands.push({ p: [-width / 2 - 0.09, y - 0.94, 0], s: [0.14, 0.08, depth + 0.18] });

    for (let col = 0; col < frontColumns; col++) {
      const px = -width / 2 + (col + 0.5) * width / frontColumns;
      const ww = width / frontColumns * 0.56;
      for (const side of [-1, 1]) {
        const faceZ = side * (depth / 2 + 0.105);
        frameItems.push({ p: [px - ww / 2, y, faceZ], s: [0.055, 1.55, 0.09] });
        frameItems.push({ p: [px + ww / 2, y, faceZ], s: [0.055, 1.55, 0.09] });
        frameItems.push({ p: [px, y + 0.78, faceZ], s: [ww + 0.06, 0.055, 0.09] });
        if ((floor + col + index) % 4 === 0) {
          acUnits.push({ p: [px + ww * 0.3, y - 1.02, side * (depth / 2 + 0.22)], s: [0.58, 0.34, 0.28] });
        }
      }
    }

    for (let col = 0; col < sideColumns; col++) {
      const pz = -depth / 2 + (col + 0.5) * depth / sideColumns;
      const ww = depth / sideColumns * 0.56;
      for (const side of [-1, 1]) {
        const faceX = side * (width / 2 + 0.105);
        frameItems.push({ p: [faceX, y, pz - ww / 2], s: [0.09, 1.55, 0.055] });
        frameItems.push({ p: [faceX, y, pz + ww / 2], s: [0.09, 1.55, 0.055] });
        frameItems.push({ p: [faceX, y + 0.78, pz], s: [0.09, 0.055, ww + 0.06] });
      }
    }
  }

  for (const side of [-1, 1]) {
    pilasters.push({ p: [side * (width / 2 - 0.12), height / 2, depth / 2 + 0.12], s: [0.2, height, 0.2] });
    pilasters.push({ p: [side * (width / 2 - 0.12), height / 2, -depth / 2 - 0.12], s: [0.2, height, 0.2] });
    pilasters.push({ p: [side * (width / 2 + 0.12), height / 2, 0], s: [0.2, height, 0.2] });
  }

  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.metal, frameItems, false);
  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.trim, floorBands, false);
  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.trim, pilasters, false);
  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.metal, acUnits, false);

  const roofRim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.42, depth + 0.35), materials.trim);
  roofRim.position.y = height + 0.12;
  detail.add(roofRim);
  const roofUnitMaterial = materials.metal;
  const unitCount = height > 28 ? 3 : 1;
  for (let unit = 0; unit < unitCount; unit++) {
    addBox(detail, roofUnitMaterial, -width * 0.2 + unit * 1.25, height + 0.62, 0, 0.9, 0.55, 0.75, 0, false);
  }
  if (height > 22) {
    addBox(detail, materials.trim, width * 0.24, height + 0.7, depth * 0.24, 1.2, 0.6, 1.2, 0, false);
    addBox(detail, materials.metal, width * 0.24, height + 1.08, depth * 0.24, 0.82, 0.18, 0.82, 0, false);
    for (const side of [-1, 1]) {
      addBox(detail, materials.metal, side * width * 0.34, height + 0.9, -depth * 0.2, 0.1, 1.4, 0.1, 0, false);
    }
  }

  const entranceMaterial = new THREE.MeshStandardMaterial({ color: 0x273c48, roughness: 0.28, metalness: 0.18 });
  addBox(detail, entranceMaterial, 0, 1.2, depth / 2 + 0.055, 1.45, 2.25, 0.1, 0, false);
  const shop = index % 3 !== 1;
  if (shop) {
    addBox(detail, materials.trim, 0, 2.66, depth / 2 + 0.14, width * 0.73, 0.16, 0.42, 0, false);
    const shopGlass = new THREE.MeshPhysicalMaterial({ color: 0x8aa2aa, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.72, clearcoat: 1 });
    addBox(detail, shopGlass, -width * 0.23, 1.38, depth / 2 + 0.12, width * 0.24, 1.8, 0.09, 0, false);
    addBox(detail, shopGlass, width * 0.23, 1.38, depth / 2 + 0.12, width * 0.24, 1.8, 0.09, 0, false);
    addBox(detail, materials.metal, -width * 0.23, 1.38, depth / 2 + 0.18, 0.055, 1.88, 0.12, 0, false);
    addBox(detail, materials.metal, width * 0.23, 1.38, depth / 2 + 0.18, 0.055, 1.88, 0.12, 0, false);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 0.78, 0.13), signMaterials[index % signMaterials.length]);
    sign.position.set(0, 3.36, depth / 2 + 0.19);
    detail.add(sign);
    const awningMaterial = new THREE.MeshStandardMaterial({ color: [0x9b6b52, 0x617b83, 0x8a795b][index % 3], roughness: 0.78 });
    addBox(detail, awningMaterial, 0, 2.92, depth / 2 + 0.58, width * 0.83, 0.18, 0.88, 0, false);
  }

  const balconyItems = [];
  const railItems = [];
  if (height > 14) {
    for (let floor = 1; floor < floors; floor += 2) {
      const y = 2.15 + floor * 3.12;
      for (let col = 0; col < frontColumns; col += 2) {
        const px = -width / 2 + (col + 0.5) * width / frontColumns;
        balconyItems.push({ p: [px, y - 0.76, depth / 2 + 0.42], s: [width / frontColumns * 0.9, 0.12, 0.75] });
        railItems.push({ p: [px, y - 0.35, depth / 2 + 0.76], s: [width / frontColumns * 0.9, 0.08, 0.07] });
      }
    }
  }
  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.trim, balconyItems, false);
  addInstances(detail, new THREE.BoxGeometry(1, 1, 1), materials.metal, railItems, false);

  const farDetail = new THREE.Group();
  const farBody = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), bodyMaterial);
  farBody.position.y = height / 2;
  farDetail.add(farBody);

  const lod = new THREE.LOD();
  lod.addLevel(detail, 0);
  lod.addLevel(farDetail, 92);
  lod.position.set(x, 0, z);
  scene.add(lod);

  colliders.push({
    minX: x - width / 2 - 0.28,
    maxX: x + width / 2 + 0.28,
    minZ: z - depth / 2 - 0.28,
    maxZ: z + depth / 2 + 0.28
  });
}

function makePark(scene, x, z, props) {
  const park = new THREE.Group();
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(47, 47), materials.grass);
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = 0.055;
  grass.receiveShadow = true;
  park.add(grass);

  const pathMat = materials.sidewalk;
  addGroundPlane(park, new THREE.PlaneGeometry(3.2, 43), pathMat, 0, 0.075, 0);
  addGroundPlane(park, new THREE.PlaneGeometry(43, 3.2), pathMat, 0, 0.076, 0);

  const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.65, 24), materials.trim);
  fountainBase.position.y = 0.38;
  fountainBase.castShadow = true;
  park.add(fountainBase);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.13, 24), materials.water);
  water.position.y = 0.73;
  park.add(water);
  const centerFountain = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 1.35, 12), materials.trim);
  centerFountain.position.y = 1.12;
  park.add(centerFountain);

  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2 + Math.PI / 4;
    const px = Math.cos(angle) * 15.5;
    const pz = Math.sin(angle) * 15.5;
    const bench = new THREE.Group();
    addBox(bench, new THREE.MeshStandardMaterial({ color: 0x80634b, roughness: 0.86 }), 0, 0.64, 0, 2.1, 0.13, 0.52);
    addBox(bench, new THREE.MeshStandardMaterial({ color: 0x80634b, roughness: 0.86 }), 0, 1.0, -0.22, 2.1, 0.6, 0.12);
    addBox(bench, materials.metal, -0.78, 0.32, 0, 0.13, 0.62, 0.46);
    addBox(bench, materials.metal, 0.78, 0.32, 0, 0.13, 0.62, 0.46);
    bench.position.set(px, 0.06, pz);
    bench.rotation.y = angle + Math.PI / 2;
    park.add(bench);
  }

  for (let tx = -18; tx <= 18; tx += 12) {
    for (let tz = -18; tz <= 18; tz += 12) {
      if (Math.abs(tx) < 7 || Math.abs(tz) < 7) continue;
      props.trees.push({ p: [x + tx, 1.2, z + tz], s: [0.18, 2.4, 0.18] });
      props.crowns.push({ p: [x + tx, 3.0, z + tz], s: [1.25, 1.45, 1.2] });
      props.crowns.push({ p: [x + tx + 0.55, 2.65, z + tz - 0.28], s: [0.78, 0.92, 0.78] });
    }
  }

  park.position.set(x, 0, z);
  scene.add(park);
}

export function buildCity(scene) {
  const colliders = [];
  const props = { trees: [], crowns: [], lamps: [], lampArms: [], bulbs: [], bollards: [] };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(CITY_SIZE, CITY_SIZE), materials.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  scene.add(ground);

  for (const line of ROAD_LINES) {
    const verticalRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, CITY_SIZE), materials.road);
    verticalRoad.rotation.x = -Math.PI / 2;
    verticalRoad.position.set(line, 0.015, 0);
    verticalRoad.receiveShadow = true;
    scene.add(verticalRoad);

    const horizontalRoad = new THREE.Mesh(new THREE.PlaneGeometry(CITY_SIZE, 14), materials.road);
    horizontalRoad.rotation.x = -Math.PI / 2;
    horizontalRoad.position.set(0, 0.016, line);
    horizontalRoad.receiveShadow = true;
    scene.add(horizontalRoad);

    for (const side of [-1, 1]) {
      const verticalWalk = new THREE.Mesh(new THREE.PlaneGeometry(3.4, CITY_SIZE), materials.sidewalk);
      verticalWalk.rotation.x = -Math.PI / 2;
      verticalWalk.position.set(line + side * 8.7, 0.035, 0);
      verticalWalk.receiveShadow = true;
      scene.add(verticalWalk);

      const horizontalWalk = new THREE.Mesh(new THREE.PlaneGeometry(CITY_SIZE, 3.4), materials.sidewalk);
      horizontalWalk.rotation.x = -Math.PI / 2;
      horizontalWalk.position.set(0, 0.036, line + side * 8.7);
      horizontalWalk.receiveShadow = true;
      scene.add(horizontalWalk);

      const verticalCurb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, CITY_SIZE), materials.curb);
      verticalCurb.position.set(line + side * 7.05, 0.12, 0);
      verticalCurb.receiveShadow = true;
      scene.add(verticalCurb);

      const horizontalCurb = new THREE.Mesh(new THREE.BoxGeometry(CITY_SIZE, 0.24, 0.22), materials.curb);
      horizontalCurb.position.set(0, 0.12, line + side * 7.05);
      horizontalCurb.receiveShadow = true;
      scene.add(horizontalCurb);
    }
  }

  const whiteMarkings = [];
  const yellowMarkings = [];
  const crosswalkMarkings = [];
  for (const line of ROAD_LINES) {
    for (let along = -198; along <= 198; along += 18) {
      if (ROAD_LINES.some(other => Math.abs(along - other) < 14)) continue;
      for (const offset of [-3.35, 3.35]) {
        whiteMarkings.push({ p: [line + offset, 0.035, along], s: [0.12, 0.025, 6.4] });
        whiteMarkings.push({ p: [along, 0.036, line + offset], s: [6.4, 0.025, 0.12] });
      }
      yellowMarkings.push({ p: [line - 0.16, 0.038, along], s: [0.1, 0.025, 6.1] });
      yellowMarkings.push({ p: [line + 0.16, 0.038, along], s: [0.1, 0.025, 6.1] });
      yellowMarkings.push({ p: [along, 0.039, line - 0.16], s: [6.1, 0.025, 0.1] });
      yellowMarkings.push({ p: [along, 0.039, line + 0.16], s: [6.1, 0.025, 0.1] });
    }
  }

  for (const x of ROAD_LINES) {
    for (const z of ROAD_LINES) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 10; i++) {
          const offset = -6.1 + i * 1.35;
          crosswalkMarkings.push({ p: [x + offset, 0.05, z + side * 9.8], s: [0.78, 0.03, 0.72] });
          crosswalkMarkings.push({ p: [x + side * 9.8, 0.051, z + offset], s: [0.72, 0.03, 0.78] });
        }
      }
    }
  }

  const whiteMaterial = new THREE.MeshStandardMaterial({ color: 0xe9e6d9, roughness: 0.9 });
  const yellowMaterial = new THREE.MeshStandardMaterial({ color: 0xc8ad62, roughness: 0.9 });
  addInstances(scene, boxGeometry, whiteMaterial, whiteMarkings);
  addInstances(scene, boxGeometry, yellowMaterial, yellowMarkings);
  addInstances(scene, boxGeometry, whiteMaterial, crosswalkMarkings);

  const cells = [-105, -35, 35, 105];
  let buildingIndex = 0;
  for (const cx of cells) {
    for (const cz of cells) {
      if (cx === 35 && cz === 35) {
        makePark(scene, cx, cz, props);
        continue;
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const width = 12.5 + ((buildingIndex * 7) % 4) * 0.85;
          const depth = 12.5 + ((buildingIndex * 5) % 4) * 0.75;
          const heightOptions = [12, 16, 20, 25, 31, 38, 45, 28, 14, 22];
          const height = heightOptions[(buildingIndex * 3 + Math.abs(cx / 35) + Math.abs(cz / 35)) % heightOptions.length];
          const bx = cx + sx * 15.1;
          const bz = cz + sz * 15.1;
          makeBuilding(scene, bx, bz, width, depth, height, buildingIndex, colliders);
          buildingIndex++;
        }
      }
    }
  }

  for (const line of ROAD_LINES) {
    for (const side of [-1, 1]) {
      for (let along = -182; along <= 182; along += 52) {
        if (ROAD_LINES.some(other => Math.abs(along - other) < 17)) continue;
        const x = line + side * 10.1;
        const z = line + side * 10.1;
        props.lamps.push({ p: [x, 2.65, along], s: [0.13, 5.3, 0.13] });
        props.lampArms.push({ p: [x + (side < 0 ? 0.42 : -0.42), 5.05, along], s: [1.0, 0.085, 0.085] });
        props.bulbs.push({ p: [x + (side < 0 ? 0.82 : -0.82), 4.98, along], s: [0.36, 0.13, 0.24] });

        props.lamps.push({ p: [along, 2.65, line + side * 10.1], s: [0.13, 5.3, 0.13] });
        props.lampArms.push({ p: [along, 5.05, line + side * 10.1 + (side < 0 ? 0.42 : -0.42)], s: [0.085, 0.085, 1.0] });
        props.bulbs.push({ p: [along, 4.98, line + side * 10.1 + (side < 0 ? 0.82 : -0.82)], s: [0.24, 0.13, 0.36] });

        const treeX = line + side * 13.2;
        const treeZ = along + 12;
        props.trees.push({ p: [treeX, 1.3, treeZ], s: [0.22, 2.6, 0.22] });
        props.crowns.push({ p: [treeX, 3.2, treeZ], s: [1.35, 1.6, 1.3] });
        props.crowns.push({ p: [treeX + 0.45, 2.9, treeZ + 0.25], s: [0.85, 1.0, 0.82] });
      }
    }
  }

  addInstances(scene, new THREE.CylinderGeometry(0.055, 0.085, 1, 8), materials.metal, props.lamps, true);
  addInstances(scene, boxGeometry, materials.metal, props.lampArms, true);
  const bulbs = addInstances(scene, boxGeometry, materials.lamp, props.bulbs, false);
  addInstances(scene, new THREE.CylinderGeometry(0.12, 0.16, 1, 8), materials.trunk, props.trees, true);
  addInstances(scene, new THREE.SphereGeometry(1, 9, 7), materials.foliage, props.crowns, true);

  const bollardMaterial = new THREE.MeshStandardMaterial({ color: 0x777e7d, metalness: 0.45, roughness: 0.55 });
  const bins = [];
  const binLids = [];
  for (const position of [[-13, -24], [13, 58], [-83, 28], [83, -96], [153, 82], [-153, -82]]) {
    bins.push({ p: [position[0], 0.57, position[1]], s: [0.62, 0.9, 0.62] });
    binLids.push({ p: [position[0], 1.05, position[1]], s: [0.7, 0.12, 0.7] });
  }
  addInstances(scene, new THREE.CylinderGeometry(0.42, 0.48, 1, 10), new THREE.MeshStandardMaterial({ color: 0x475f5a, roughness: 0.82 }), bins, true);
  addInstances(scene, new THREE.CylinderGeometry(0.49, 0.49, 1, 10), bollardMaterial, binLids, false);

  const busStopPositions = [[13, -31, Math.PI / 2], [-13, 46, -Math.PI / 2], [83, 104, Math.PI / 2], [-83, -104, -Math.PI / 2]];
  for (const [x, z, rotation] of busStopPositions) {
    const stop = new THREE.Group();
    const frame = materials.metal;
    const glass = new THREE.MeshStandardMaterial({ color: 0x7fa8b4, transparent: true, opacity: 0.28, roughness: 0.18 });
    addBox(stop, frame, -1.72, 1.45, -0.62, 0.1, 2.7, 0.1);
    addBox(stop, frame, 1.72, 1.45, -0.62, 0.1, 2.7, 0.1);
    addBox(stop, glass, -1.72, 1.42, 0.05, 0.05, 2.2, 1.2);
    addBox(stop, glass, 1.72, 1.42, 0.05, 0.05, 2.2, 1.2);
    addBox(stop, frame, 0, 2.82, -0.1, 3.7, 0.16, 1.6);
    addBox(stop, new THREE.MeshStandardMaterial({ color: 0x80634b }), 0, 0.68, 0.25, 2.5, 0.14, 0.5);
    stop.position.set(x, 0.05, z);
    stop.rotation.y = rotation;
    scene.add(stop);
  }

  const parkingLines = [];
  for (let slot = 0; slot < 8; slot++) {
    const x = -104 + slot * 3.2;
    parkingLines.push({ p: [x, 0.052, -72], s: [0.1, 0.02, 5.4] });
    parkingLines.push({ p: [x, 0.052, -83], s: [0.1, 0.02, 5.4] });
  }
  addInstances(scene, boxGeometry, whiteMaterial, parkingLines);

  return {
    colliders,
    setWet(enabled) {
      materials.road.roughness = enabled ? 0.28 : 0.96;
      materials.road.color.setHex(enabled ? 0x9ba9b2 : 0xffffff);
      materials.sidewalk.roughness = enabled ? 0.72 : 0.94;
    },
    setNight(enabled) {
      materials.glassLit.emissiveIntensity = enabled ? 0.82 : 0.02;
      materials.lamp.emissiveIntensity = enabled ? 1.45 : 0.15;
    },
    setQuality(level) {
      const shadows = level > 0;
      for (const child of scene.children) {
        if (child.isInstancedMesh && child !== bulbs) child.castShadow = level > 1;
      }
      return shadows;
    }
  };
}
