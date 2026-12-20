import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TOWER_X = 105;
const TOWER_Z = 105;
const HALF = 23;
const FLOOR_HEIGHT = 7;
const MAX_FLOOR = 10;

const FLOOR_DATA = [
  {
    id: 'math', title: 'ریاضی', icon: '∑', accent: 0x8b6cff,
    labs: [
      { id: 'math-function', title: 'رسم تابع', section: 'function-plotter', kind: 'function', desc: 'نمودار تابع را با تغییر ضریب و نوع تابع رسم کن.' },
      { id: 'math-geometry', title: 'هندسه تعاملی', section: 'geometry', kind: 'geometry', desc: 'چندضلعی بساز و زاویه، محیط و مساحت آن را ببین.' },
      { id: 'math-sieve', title: 'غربال اعداد اول', section: 'sieve', kind: 'sieve', desc: 'اعداد اول را تا یک محدوده پیدا کن.' },
      { id: 'math-sequence', title: 'دنباله‌ها', section: 'sequences', kind: 'sequence', desc: 'الگوی دنباله‌های حسابی، هندسی و فیبوناچی را کشف کن.' }
    ]
  },
  {
    id: 'physics', title: 'فیزیک', icon: '⚛', accent: 0x5aa9ff,
    labs: [
      { id: 'physics-gravity', title: 'گرانش', section: 'gravity', kind: 'gravity', desc: 'سقوط آزاد را با جرم و ارتفاع مختلف آزمایش کن.' },
      { id: 'physics-projectile', title: 'حرکت پرتابه', section: 'projectile', kind: 'projectile', desc: 'زاویه و سرعت پرتاب را تغییر بده و مسیر را ببین.' },
      { id: 'physics-circuit', title: 'مدار الکتریکی', section: 'circuit-builder', kind: 'circuit', desc: 'یک مدار ساده بساز و جریان را اندازه بگیر.' },
      { id: 'physics-optics', title: 'عدسی و شکست نور', section: 'lenses-refraction', kind: 'optics', desc: 'زاویه نور و ضریب شکست را تغییر بده.' }
    ]
  },
  {
    id: 'biology', title: 'زیست‌شناسی', icon: '🧬', accent: 0x57d68b,
    labs: [
      { id: 'biology-neuron', title: 'سلول عصبی', section: 'neuron-3d', kind: 'cell', desc: 'بخش‌های نورون را انتخاب کن و کار آن را ببین.' },
      { id: 'biology-brain', title: 'مغز سه‌بعدی', section: 'brain-3d', kind: 'body', desc: 'بخش‌های مغز و وظیفه هر بخش را بررسی کن.' },
      { id: 'biology-skeleton', title: 'اسکلت بدن', section: 'skeleton-bone', kind: 'body', desc: 'استخوان‌ها و مفاصل مهم بدن را ببین.' },
      { id: 'biology-reflex', title: 'بازتاب عصبی', section: 'reflex-spinal-cord', kind: 'genetics', desc: 'مسیر بازتاب را با یک آزمایش ساده دنبال کن.' }
    ]
  },
  {
    id: 'chemistry', title: 'شیمی', icon: '⚗', accent: 0xff9f5a,
    labs: [
      { id: 'chemistry-atom', title: 'ساخت اتم', section: 'atom-builder', kind: 'atom', desc: 'پروتون، نوترون و الکترون را تغییر بده.' },
      { id: 'chemistry-periodic', title: 'جدول تناوبی', section: 'periodic-table', kind: 'periodic', desc: 'عنصرها را انتخاب کن و ویژگی آن‌ها را ببین.' },
      { id: 'chemistry-acid', title: 'اسید و باز', section: 'acid-base-ph', kind: 'acid', desc: 'pH را تغییر بده و رنگ شناساگر را ببین.' },
      { id: 'chemistry-molecule', title: 'مولکول‌ها', section: 'covalent-bond', kind: 'molecule', desc: 'ساختار مولکول‌های ساده را بررسی کن.' }
    ]
  },
  {
    id: 'earth', title: 'زمین‌شناسی', icon: '🌍', accent: 0xc9a15a,
    labs: [
      { id: 'earth-layers', title: 'لایه‌های زمین', section: 'earth-basics', kind: 'earth', desc: 'لایه‌های درون زمین را از پوسته تا هسته ببین.' },
      { id: 'earth-rock', title: 'چرخه سنگ', section: 'rock-cycle', kind: 'rock', desc: 'سنگ آذرین، رسوبی و دگرگونی را مقایسه کن.' },
      { id: 'earth-mineral', title: 'شناسایی کانی', section: 'mineral-identification', kind: 'mineral', desc: 'سختی، رنگ و رگه کانی‌ها را بررسی کن.' },
      { id: 'earth-quake', title: 'انرژی زمین‌لرزه', section: 'earthquake-energy', kind: 'quake', desc: 'بزرگ‌نمای زمین‌لرزه را تغییر بده.' }
    ]
  },
  {
    id: 'space', title: 'فضا و نجوم', icon: '✦', accent: 0x8fc7ff,
    labs: [
      { id: 'space-solar', title: 'منظومه شمسی', section: 'solar-system', kind: 'solar', desc: 'حرکت سیارات را با سرعت دلخواه ببین.' },
      { id: 'space-orbit', title: 'مدار بیضوی', section: 'orbit-ellipse', kind: 'orbit', desc: 'خروج از مرکز مدار را تغییر بده.' },
      { id: 'space-planets', title: 'اندازه سیارات', section: 'planet-sizes', kind: 'planet', desc: 'اندازه و فاصله سیارات را مقایسه کن.' },
      { id: 'space-light', title: 'زمان نور', section: 'light-time', kind: 'light', desc: 'زمان رسیدن نور از اجرام دور را حساب کن.' }
    ]
  },
  {
    id: 'tech', title: 'فناوری و مهندسی', icon: '⚙', accent: 0x7ed6c2,
    labs: [
      { id: 'tech-logic', title: 'گیت‌های منطقی', section: 'circuit-builder', kind: 'logic', desc: 'ورودی‌ها را تغییر بده و خروجی گیت را ببین.' },
      { id: 'tech-robot', title: 'بازوی ربات', section: 'robotics', kind: 'robot', desc: 'زاویه مفاصل بازوی ربات را کنترل کن.' },
      { id: 'tech-engineering', title: 'محاسبه مهندسی', section: 'engineering-calculator', kind: 'engineering', desc: 'بار و دهانه تیر را تغییر بده و خمش را ببین.' },
      { id: 'tech-sorting', title: 'الگوریتم مرتب‌سازی', section: 'sorting', kind: 'sorting', desc: 'مرتب‌سازی حبابی را مرحله‌به‌مرحله اجرا کن.' }
    ]
  },
  {
    id: 'data', title: 'علم داده', icon: '▤', accent: 0x62b7ff,
    labs: [
      { id: 'data-bar', title: 'نمودار میله‌ای', section: 'bar-chart', kind: 'bar', desc: 'داده‌ها را انتخاب کن و نمودار را مقایسه کن.' },
      { id: 'data-scatter', title: 'نمودار پراکندگی', section: 'scatter-plot', kind: 'scatter', desc: 'نقطه اضافه کن و پراکندگی را ببین.' },
      { id: 'data-regression', title: 'رگرسیون', section: 'regression', kind: 'regression', desc: 'خط برازش را روی داده‌ها ببین.' },
      { id: 'data-correlation', title: 'همبستگی', section: 'correlation', kind: 'correlation', desc: 'شدت رابطه دو متغیر را تغییر بده.' }
    ]
  },
  {
    id: 'ai', title: 'هوش مصنوعی', icon: '◈', accent: 0xc084ff,
    labs: [
      { id: 'ai-perceptron', title: 'پرسپترون', section: 'perceptron', kind: 'perceptron', desc: 'مرز تصمیم پرسپترون را آموزش بده.' },
      { id: 'ai-classification', title: 'دسته‌بندی داده', section: 'classification-metrics', kind: 'classification', desc: 'ماتریس درهم‌ریختگی را بررسی کن.' },
      { id: 'ai-kmeans', title: 'خوشه‌بندی', section: 'kmeans', kind: 'kmeans', desc: 'نقاط را به خوشه‌ها تقسیم کن.' },
      { id: 'ai-genetic', title: 'الگوریتم ژنتیک', section: 'genetic-algorithm', kind: 'genetic', desc: 'نسل‌ها را جلو ببر و بهترین پاسخ را ببین.' }
    ]
  },
  {
    id: 'library', title: 'دانش‌نامه علمی', icon: '▥', accent: 0xd6c48a,
    labs: [
      { id: 'library-scientists', title: 'دانشمندان', section: 'scientists', kind: 'scientists', desc: 'دانشمندان مهم و کشف آن‌ها را ببین.' },
      { id: 'library-timeline', title: 'خط زمان علم', section: 'timeline', kind: 'timeline', desc: 'رویدادهای مهم علمی را در زمان مرور کن.' },
      { id: 'library-formulas', title: 'فرمول‌ها', section: 'formulas', kind: 'formulas', desc: 'فرمول‌های پایه علمی را جست‌وجو کن.' },
      { id: 'library-glossary', title: 'واژه‌نامه', section: 'glossary', kind: 'glossary', desc: 'واژه‌های علمی را جست‌وجو کن.' }
    ]
  }
];

const LABS = FLOOR_DATA.flatMap((floor, floorIndex) => floor.labs.map(lab => ({ ...lab, floor: floorIndex + 1 })));

function makeTextTexture(text, options = {}) {
  const width = options.width || 640;
  const height = options.height || 180;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, height);
  context.fillStyle = options.background || '#100a28';
  context.fillRect(0, 0, width, height);
  if (options.border) {
    context.strokeStyle = options.border;
    context.lineWidth = 8;
    context.strokeRect(6, 6, width - 12, height - 12);
  }
  context.fillStyle = options.color || '#ffffff';
  context.font = options.font || `900 ${Math.round(height * 0.42)}px Vazirmatn, Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, width / 2, height / 2 + 2);
  if (options.subtitle) {
    context.fillStyle = options.subtitleColor || '#bca9ff';
    context.font = `600 ${Math.round(height * 0.16)}px Vazirmatn, Arial, sans-serif`;
    context.fillText(options.subtitle, width / 2, height * 0.8);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeBannerTexture(title, subtitle, accent = '#8b6cff') {
  const width = 1536;
  const height = 448;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#0c0a22');
  gradient.addColorStop(0.55, '#1b1450');
  gradient.addColorStop(1, '#3a2394');
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(190,170,255,0.28)';
  context.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    context.save();
    context.translate(width * 0.82, height * 0.5);
    context.rotate(i * Math.PI / 4);
    context.beginPath();
    context.ellipse(0, 0, 300, 96, 0, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }
  context.fillStyle = 'rgba(214,200,255,0.9)';
  context.beginPath();
  context.arc(width * 0.82, height * 0.5, 22, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#ffffff';
  context.font = `900 ${Math.round(height * 0.3)}px Vazirmatn, Arial, sans-serif`;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.fillText(title, 72, height * 0.42);
  context.fillStyle = '#c9b8ff';
  context.font = `600 ${Math.round(height * 0.11)}px Vazirmatn, Arial, sans-serif`;
  context.fillText(subtitle, 76, height * 0.74);
  context.fillStyle = accent;
  context.fillRect(72, height * 0.58, 220, 6);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function box(w, h, d, material, x, y, z, parent, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  if (options.ry) mesh.rotation.y = options.ry;
  mesh.castShadow = Boolean(options.castShadow);
  mesh.receiveShadow = options.receiveShadow !== false;
  parent.add(mesh);
  return mesh;
}

function cylinder(radius, height, material, x, y, z, parent, segments = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCollider(list, worldX, worldZ, width, depth, pad = 0.06) {
  list.push({
    minX: worldX - width / 2 - pad,
    maxX: worldX + width / 2 + pad,
    minZ: worldZ - depth / 2 - pad,
    maxZ: worldZ + depth / 2 + pad
  });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function addStairOpeningSlab(group, material, y) {
  if (y < 0) {
    // The public floor is continuous, so the lobby and corridors have no open shaft.
    box(44, 0.24, 44, material, 0, y, 0, group);
    return;
  }
  // Only the enclosed stairwell has a vertical opening through the ceiling plate.
  // Its surrounding walls keep the opening inaccessible from the public floor.
  box(44, 0.24, 16, material, 0, y, -14, group);
  box(44, 0.24, 16, material, 0, y, 14, group);
  box(30, 0.24, 12, material, 7, y, 0, group);
  box(2, 0.24, 12, material, -21, y, 0, group);
}

function mergeStaticGroup(group, skip = new Set()) {
  const buckets = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh || skip.has(child) || child.userData?.keepSeparate) continue;
    if (!child.geometry?.attributes?.position) continue;
    if (child.material?.map) continue;
    if (child.material?.transparent && child.material?.type === 'MeshBasicMaterial') continue;
    child.updateMatrix();
    let geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geometry.applyMatrix4(child.matrix);
    const key = child.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { material: child.material, geometries: [] });
    buckets.get(key).geometries.push(geometry);
    group.remove(child);
  }
  for (const bucket of buckets.values()) {
    if (!bucket.geometries.length) continue;
    const merged = bucket.geometries.length === 1 ? bucket.geometries[0] : mergeGeometries(bucket.geometries, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.receiveShadow = true;
    group.add(mesh);
    if (bucket.geometries.length > 1) for (const geometry of bucket.geometries) geometry.dispose();
  }
}

function localWorldX(x) { return TOWER_X + x; }
function localWorldZ(z) { return TOWER_Z + z; }

export class TIALabTower {
  constructor(scene, cityColliders, options = {}) {
    this.scene = scene;
    this.cityColliders = cityColliders;
    this.onToast = options.onToast || (() => {});
    this.onInteriorChange = options.onInteriorChange || (() => {});
    this.group = new THREE.Group();
    this.group.name = 'TIA_LAB_TOWER';
    this.group.position.set(TOWER_X, 0, TOWER_Z);
    scene.add(this.group);

    this.exterior = new THREE.Group();
    this.exterior.name = 'tower-exterior';
    this.group.add(this.exterior);
    this.interior = new THREE.Group();
    this.interior.name = 'tower-interior';
    this.interior.visible = false;
    this.group.add(this.interior);

    this.floors = [
      { id: 'lobby', title: 'لابی اصلی', icon: '◉', accent: 0x8b6cff, labs: [] },
      ...FLOOR_DATA.map((floor, index) => ({ ...floor, labs: floor.labs.map(lab => ({ ...lab, floor: index + 1 })) }))
    ];
    this.labs = this.floors.flatMap(floor => floor.labs);
    this.floorColliders = Array.from({ length: MAX_FLOOR + 1 }, () => []);
    this.floorGroups = [];
    this.interactions = Array.from({ length: MAX_FLOOR + 1 }, () => []);
    this.elevatorDoorPanels = [];
    this.stairDoorPanels = [];
    this.stairTraversalArmed = true;
    this.stairTraversalActive = null;
    this.elevatorCar = null;
    this.elevatorRide = null;
    this.inside = false;
    this.activeFloor = 0;
    this.player = null;
    this.elevatorProgress = 0;
    this.beaconPulse = 0;
    this.night = false;
    this.ui = new TowerUI(this);

    this.materials = this.createMaterials();
    this.buildExterior();
    mergeStaticGroup(this.exterior, new Set([this.beacon]));
    this.buildInterior();
    this.buildElevatorCar();
    for (const group of this.floorGroups) mergeStaticGroup(group);
  }

  createMaterials() {
    return {
      facadeCore: new THREE.MeshStandardMaterial({ color: 0x222a52, roughness: 0.4, metalness: 0.45, side: THREE.DoubleSide, emissive: 0x2a2470, emissiveIntensity: 0 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x6d5bd0, roughness: 0.08, metalness: 0.18, transparent: true, opacity: 0.4, emissive: 0x5b4bb8, emissiveIntensity: 0, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, depthWrite: false }),
      glassDark: new THREE.MeshPhysicalMaterial({ color: 0x161b38, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
      metal: new THREE.MeshStandardMaterial({ color: 0x7d849c, roughness: 0.34, metalness: 0.72 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x151a2d, roughness: 0.45, metalness: 0.55 }),
      purple: new THREE.MeshStandardMaterial({ color: 0x8b6cff, roughness: 0.28, metalness: 0.4, emissive: 0x4a2fb0, emissiveIntensity: 0.4 }),
      purpleBright: new THREE.MeshStandardMaterial({ color: 0xc4a8ff, roughness: 0.18, metalness: 0.25, emissive: 0x9a72ff, emissiveIntensity: 1.2 }),
      white: new THREE.MeshStandardMaterial({ color: 0xe9edff, roughness: 0.55, metalness: 0.08 }),
      floor: new THREE.MeshStandardMaterial({ color: 0x2f3652, roughness: 0.34, metalness: 0.3, envMapIntensity: 0.35 }),
      floorLobby: new THREE.MeshStandardMaterial({ color: 0x241b44, roughness: 0.16, metalness: 0.4, envMapIntensity: 0.3 }),
      lightPanel: new THREE.MeshStandardMaterial({ color: 0xf1ecff, roughness: 0.5, emissive: 0xd9ceff, emissiveIntensity: 1.1 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x2f7a46, roughness: 0.8 }),
      pot: new THREE.MeshStandardMaterial({ color: 0xe3e0f2, roughness: 0.35, metalness: 0.1 }),
      groutLine: new THREE.MeshStandardMaterial({ color: 0x0d0b1f, roughness: 0.6, metalness: 0.2 }),
      wall: new THREE.MeshStandardMaterial({ color: 0x3f4769, roughness: 0.72, metalness: 0.08 }),
      wallInner: new THREE.MeshStandardMaterial({ color: 0x454e73, roughness: 0.74, metalness: 0.06, side: THREE.DoubleSide }),
      wallDark: new THREE.MeshStandardMaterial({ color: 0x242a44, roughness: 0.8, metalness: 0.06 }),
      glassRoom: new THREE.MeshPhysicalMaterial({ color: 0x8b7de0, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }),
      screen: new THREE.MeshStandardMaterial({ color: 0x141b2c, emissive: 0x2e6dff, emissiveIntensity: 0.8, roughness: 0.28 }),
      green: new THREE.MeshStandardMaterial({ color: 0x58d38a, emissive: 0x1b8d4c, emissiveIntensity: 0.7 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xffb05c, emissive: 0x9b4e0c, emissiveIntensity: 0.6 }),
      red: new THREE.MeshStandardMaterial({ color: 0xff6b7d, emissive: 0x8d1e35, emissiveIntensity: 0.6 })
    };
  }

  addBox(w, h, d, material, x, y, z, parent = this.exterior, options = {}) {
    return box(w, h, d, material, x, y, z, parent, options);
  }

  addTextPlane(text, width, height, x, y, z, parent, options = {}) {
    const texture = makeTextTexture(text, options);
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    plane.position.set(x, y, z);
    if (options.ry) plane.rotation.y = options.ry;
    parent.add(plane);
    return plane;
  }

  buildExterior() {
    const m = this.materials;
    const exterior = this.exterior;

    // Paved collar around the tower. It stays inside the city block (the tower sits on the
    // block at 105,105) so nothing spills over the sidewalk or the road, and every prop
    // below stands on this slab instead of floating above it.
    const COLLAR = 2.6;
    const collarMid = HALF - 0.8 + COLLAR / 2; // slab spans 22.2 .. 24.8 from the centre
    this.addBox(2 * (HALF - 0.8 + COLLAR), 0.18, COLLAR, m.floorLobby, 0, 0.09, collarMid);
    this.addBox(2 * (HALF - 0.8 + COLLAR), 0.18, COLLAR, m.floorLobby, 0, 0.09, -collarMid);
    this.addBox(COLLAR, 0.18, 2 * (HALF - 0.8), m.floorLobby, -collarMid, 0.09, 0);
    this.addBox(COLLAR, 0.18, 2 * (HALF - 0.8), m.floorLobby, collarMid, 0.09, 0);
    // Flush light inlay marking the entrance path (no raised walkway across the street).
    this.addBox(0.3, 0.04, COLLAR, m.purpleBright, -3.9, 0.2, collarMid);
    this.addBox(0.3, 0.04, COLLAR, m.purpleBright, 3.9, 0.2, collarMid);

    // Entrance planters and benches, standing on the collar.
    for (const side of [-1, 1]) {
      const px = side * 11.5;
      this.addBox(2.2, 0.55, 2.0, m.darkMetal, px, 0.45, collarMid);
      this.addBox(1.8, 0.16, 1.6, m.green, px, 0.8, collarMid);
      addCollider(this.cityColliders, localWorldX(px), localWorldZ(collarMid), 2.2, 2.0);
      const bx = side * 16.5;
      this.addBox(3.2, 0.14, 0.7, m.white, bx, 0.5, collarMid);
      this.addBox(3.2, 0.5, 0.12, m.white, bx, 0.82, collarMid + 0.3);
      this.addBox(0.2, 0.42, 0.6, m.darkMetal, bx - 1.2, 0.27, collarMid);
      this.addBox(0.2, 0.42, 0.6, m.darkMetal, bx + 1.2, 0.27, collarMid);
      addCollider(this.cityColliders, localWorldX(bx), localWorldZ(collarMid), 3.4, 0.9);
    }

    // Tower core and glass curtain wall.
    this.addBox(44, 1.2, 44, m.darkMetal, 0, 78.8, 0);
    // Opaque perimeter backing hides neighboring city geometry behind the glass.
    // The front keeps a narrow ground-level opening aligned with the lobby entrance.
    this.addBox(0.55, 78.7, 43.5, m.facadeCore, -21.75, 39.45, 0);
    this.addBox(0.55, 78.7, 43.5, m.facadeCore, 21.75, 39.45, 0);
    this.addBox(43.5, 78.7, 0.55, m.facadeCore, 0, 39.45, -21.75);
    this.addBox(18.15, 78.7, 0.55, m.facadeCore, -12.675, 39.45, 21.75);
    this.addBox(18.15, 78.7, 0.55, m.facadeCore, 12.675, 39.45, 21.75);
    this.addBox(7.2, 71.3, 0.55, m.facadeCore, 0, 43.15, 21.75);
    const bays = [-21, -17.5, -14, -10.5, -7, -3.5, 0, 3.5, 7, 10.5, 14, 17.5, 21];
    const piers = [-21, -10.5, 10.5, 21];
    for (let floor = 0; floor <= MAX_FLOOR; floor++) {
      const y = floor === 0 ? 3.7 : floor * FLOOR_HEIGHT + 3.5;
      const h = floor === 0 ? 7.2 : 6.2;
      for (const side of [-1, 1]) {
        this.addBox(42, h, 0.22, m.glass, 0, y, side * 22);
        this.addBox(0.22, h, 42, m.glass, side * 22, y, 0);
        // Spandrel band at every floor line gives the facade a clear horizontal rhythm.
        this.addBox(44.4, 0.8, 0.6, m.darkMetal, 0, floor * FLOOR_HEIGHT, side * 22);
        this.addBox(0.6, 0.8, 44.4, m.darkMetal, side * 22, floor * FLOOR_HEIGHT, 0);
        // Fine mullions divide the glass into regular bays; the entrance bay stays clear.
        for (const x of bays) {
          if (piers.includes(x)) continue;
          if (!(side === 1 && floor === 0 && Math.abs(x) < 4)) this.addBox(0.1, h, 0.2, m.darkMetal, x, y, side * 22.06);
          this.addBox(0.2, h, 0.1, m.darkMetal, side * 22.06, y, x);
        }
        // Slim purple piers: few, evenly spaced, no longer running through the doorway.
        for (const x of piers) {
          this.addBox(0.5, h, 0.5, m.purple, x, y, side * 22.12);
          this.addBox(0.5, h, 0.5, m.purple, side * 22.12, y, x);
        }
      }
    }

    // Lobby entrance: dark portal, deep canopy that projects over the collar, and a solid sign board.
    this.addBox(0.65, 7.4, 0.5, m.darkMetal, -3.25, 4.7, 22.3);
    this.addBox(0.65, 7.4, 0.5, m.darkMetal, 3.25, 4.7, 22.3);
    this.addBox(7.2, 0.5, 0.5, m.darkMetal, 0, 8.15, 22.3);
    this.addBox(2.2, 6.4, 0.12, m.glassDark, -1.2, 4.25, 22.6);
    this.addBox(2.2, 6.4, 0.12, m.glassDark, 1.2, 4.25, 22.6);
    this.addBox(10, 0.5, 4.2, m.darkMetal, 0, 8.7, 24.2);
    this.addBox(9.4, 0.08, 3.6, m.purpleBright, 0, 8.42, 24.2);
    this.addBox(20.8, 5.6, 0.36, m.darkMetal, 0, 13.4, 22.5);
    this.addTextPlane('TIA LAB', 20, 5.2, 0, 13.4, 22.73, exterior, {
      background: '#120b29', border: '#8b6cff', color: '#ffffff', subtitle: 'SCIENCE · TECHNOLOGY · DISCOVERY', subtitleColor: '#bba5ff', width: 960, height: 250
    });
    this.addBox(14.4, 4.6, 0.36, m.darkMetal, 0, 10.8, -22.5);
    this.addTextPlane('TIA LAB', 13.6, 4.2, 0, 10.8, -22.73, exterior, {
      background: '#120b29', border: '#8b6cff', color: '#ffffff', subtitle: 'پژوهشگاه علم و فناوری', subtitleColor: '#bba5ff', ry: Math.PI
    });

    // Crown, observation deck and spire.
    this.addBox(38, 1.2, 38, m.darkMetal, 0, 80.2, 0);
    this.addBox(30, 5.8, 30, m.glass, 0, 83.5, 0);
    this.addBox(26, 5.8, 26, m.glassDark, 0, 89.3, 0);
    this.addBox(18, 4.2, 18, m.purple, 0, 94.3, 0);
    this.addBox(12, 4.2, 12, m.glass, 0, 98.4, 0);
    cylinder(1.1, 22, m.metal, 0, 111.5, 0, exterior, 16);
    cylinder(0.5, 28, m.purpleBright, 0, 122.5, 0, exterior, 12);
    this.beacon = new THREE.Mesh(new THREE.SphereGeometry(1.3, 18, 12), m.purpleBright);
    this.beacon.position.set(0, 137.5, 0);
    exterior.add(this.beacon);

    // Exterior collision: four walls, front wall has the entrance gap.
    addCollider(this.cityColliders, localWorldX(0), localWorldZ(-HALF), 46, 0.8);
    addCollider(this.cityColliders, localWorldX(-HALF), localWorldZ(0), 0.8, 46);
    addCollider(this.cityColliders, localWorldX(HALF), localWorldZ(0), 0.8, 46);
    addCollider(this.cityColliders, localWorldX(-13.3), localWorldZ(HALF), 19.4, 0.8);
    addCollider(this.cityColliders, localWorldX(13.3), localWorldZ(HALF), 19.4, 0.8);
  }

  buildInterior() {
    for (let floor = 0; floor <= MAX_FLOOR; floor++) {
      const group = new THREE.Group();
      group.name = 'tower-floor-' + floor;
      group.position.y = floor * FLOOR_HEIGHT;
      group.visible = false;
      this.interior.add(group);
      this.floorGroups.push(group);
      if (floor === 0) this.buildLobby(group);
      else this.buildScienceFloor(group, floor);
      this.buildCoreAccess(group, floor);
    }
    this.interior.visible = false;
  }

  addFloorShell(group, floor) {
    const m = this.materials;
    const colliders = this.floorColliders[floor];
    // The lobby slab sits 4 cm higher: the city block paving beneath the tower is 3 cm tall and
    // otherwise hides the lobby floor.
    const lift = floor === 0 ? 0.045 : 0;
    addStairOpeningSlab(group, floor === 0 ? m.floorLobby : m.floor, -0.12 + lift);
    addStairOpeningSlab(group, m.wallDark, 6.5);
    // Ceiling light strips.
    for (const z of [-16, -8, 0, 8, 16]) {
      box(0.35, 0.08, 20, m.purpleBright, -3.2, 6.32, z, group);
      box(0.35, 0.08, 20, m.purpleBright, 3.2, 6.32, z, group);
    }
    // Inner wall and ceiling planes keep the room enclosed from every angle.
    const innerHeight = floor === 0 ? 12 : 8.0;
    const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(43, innerHeight), m.wallInner);
    backPlane.position.set(0, innerHeight / 2, -21.55);
    group.add(backPlane);
    if (floor !== 0) {
      const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(43, 8.0), m.wallInner);
      frontPlane.position.set(0, 4.0, 21.55);
      frontPlane.rotation.y = Math.PI;
      group.add(frontPlane);
    }
    const leftPlane = new THREE.Mesh(new THREE.PlaneGeometry(43, innerHeight), m.wallInner);
    leftPlane.position.set(-21.55, innerHeight / 2, 0);
    leftPlane.rotation.y = Math.PI / 2;
    group.add(leftPlane);
    const rightPlane = new THREE.Mesh(new THREE.PlaneGeometry(43, innerHeight), m.wallInner);
    rightPlane.position.set(21.55, innerHeight / 2, 0);
    rightPlane.rotation.y = -Math.PI / 2;
    group.add(rightPlane);
    // The stairwell remains open through the ceiling slab.
    const light = new THREE.PointLight(0xc6b5ff, 11, 50, 1.25);
    light.position.set(0, 5.4, 0);
    group.add(light);
    const frontLight = new THREE.PointLight(0x9b7dff, 7, 36, 1.35);
    frontLight.position.set(0, 5.4, 16);
    group.add(frontLight);
    // Outer walls with a front gap only on the lobby floor.
    const wallHeight = floor === 0 ? 12 : 8.2;
    const wallCenter = wallHeight / 2;
    box(0.7, wallHeight, 44, m.wall, -22, wallCenter, 0, group);
    box(0.7, wallHeight, 44, m.wall, 22, wallCenter, 0, group);
    box(44, wallHeight, 0.7, m.wall, 0, wallCenter, -22, group);
    addCollider(colliders, localWorldX(-22), localWorldZ(0), 0.7, 44);
    addCollider(colliders, localWorldX(22), localWorldZ(0), 0.7, 44);
    addCollider(colliders, localWorldX(0), localWorldZ(-22), 44, 0.7);
    if (floor === 0) {
      box(19, wallHeight, 0.7, m.wall, -12.5, wallCenter, 22, group);
      box(19, wallHeight, 0.7, m.wall, 12.5, wallCenter, 22, group);
      addCollider(colliders, localWorldX(-12.5), localWorldZ(22), 19, 0.7);
      addCollider(colliders, localWorldX(12.5), localWorldZ(22), 19, 0.7);
    } else {
      box(44, wallHeight, 0.7, m.wall, 0, wallCenter, 22, group);
      addCollider(colliders, localWorldX(0), localWorldZ(22), 44, 0.7);
    }
    // Floor tile joints: thin dark lines laid on the slab give polished-tile scale and reflections.
    for (let k = -10; k <= 10; k++) {
      const t = k * 2.1;
      box(0.05, 0.02, 43, m.groutLine, t, 0.011 + lift, 0, group, { receiveShadow: false });
      box(43, 0.02, 0.05, m.groutLine, 0, 0.012 + lift, t, group, { receiveShadow: false });
    }
    // Purple skirting.
    box(43, 0.12, 0.12, m.purple, 0, 0.18, -21.6, group);
    box(43, 0.12, 0.12, m.purple, 0, 0.18, 21.6, group);
  }

  buildCoreAccess(group, floor) {
    const m = this.materials;

    // Elevator landing doors, animated independently from the merged static geometry.
    box(0.16, 3.3, 0.24, m.purpleBright, -4.55, 1.65, -19.85, group);
    box(0.16, 3.3, 0.24, m.purpleBright, -0.25, 1.65, -19.85, group);
    box(4.3, 0.18, 0.24, m.darkMetal, -2.4, 3.15, -19.85, group);
    const leftDoor = box(2.0, 3.0, 0.12, m.glassDark, -3.4, 1.55, -19.85, group);
    const rightDoor = box(2.0, 3.0, 0.12, m.glassDark, -1.4, 1.55, -19.85, group);
    leftDoor.userData.keepSeparate = true;
    rightDoor.userData.keepSeparate = true;
    this.elevatorDoorPanels[floor] = { left: leftDoor, right: rightDoor, closedLeft: -3.4, closedRight: -1.4 };
    this.addTextPlane('آسانسور', 2.4, 0.62, -2.4, 3.65, -19.7, group, {
      background: '#120b29', border: '#8b6cff', color: '#ffffff', width: 420, height: 100, font: '800 38px Vazirmatn, Arial'
    });

    // Dedicated enclosed stairwell in the west service bay. The only public
    // opening is one opaque door; the two flights remain completely inside.
    const stairWall = m.wallDark;
    const stairX = -14;
    const stairDoorX = -8.25;
    box(11.5, 0.22, 12.0, m.floor, stairX, -0.02, 0, group);

    // West wall is solid. The east wall has one 3.2m doorway into the public floor.
    box(0.42, 7.0, 12.0, stairWall, -19.75, 3.5, 0, group);
    box(0.42, 7.0, 4.1, stairWall, stairDoorX, 3.5, -3.75, group);
    box(0.42, 7.0, 4.1, stairWall, stairDoorX, 3.5, 3.75, group);
    box(11.5, 7.0, 0.42, stairWall, stairX, 3.5, -5.8, group);
    box(11.5, 7.0, 0.42, stairWall, stairX, 3.5, 5.8, group);
    addCollider(this.floorColliders[floor], localWorldX(-19.75), localWorldZ(0), 0.42, 12.0);
    addCollider(this.floorColliders[floor], localWorldX(stairDoorX), localWorldZ(-3.75), 0.42, 4.1);
    addCollider(this.floorColliders[floor], localWorldX(stairDoorX), localWorldZ(3.75), 0.42, 4.1);
    addCollider(this.floorColliders[floor], localWorldX(stairX), localWorldZ(-5.8), 11.5, 0.42);
    addCollider(this.floorColliders[floor], localWorldX(stairX), localWorldZ(5.8), 11.5, 0.42);

    // Opaque double sliding door. It opens automatically when approached, so the
    // stairs cannot be seen from the public lobby while the door is closed.
    box(0.22, 3.6, 0.22, m.purpleBright, stairDoorX, 1.8, -1.55, group);
    box(0.22, 3.6, 0.22, m.purpleBright, stairDoorX, 1.8, 1.55, group);
    box(0.22, 0.22, 3.2, m.darkMetal, stairDoorX, 3.55, 0, group);
    const stairLeftDoor = box(0.12, 3.25, 1.45, m.darkMetal, stairDoorX, 1.65, -0.72, group);
    const stairRightDoor = box(0.12, 3.25, 1.45, m.darkMetal, stairDoorX, 1.65, 0.72, group);
    stairLeftDoor.userData.keepSeparate = true;
    stairRightDoor.userData.keepSeparate = true;
    this.stairDoorPanels[floor] = [{
      left: stairLeftDoor, right: stairRightDoor,
      closedLeft: -0.72, closedRight: 0.72, x: stairDoorX, open: false
    }];

    // Two separate flights branch from the landing: right side goes up, left side
    // goes down. Both flights are confined to the stair room, never the main corridor.
    const upX = -12;
    const downX = -16;
    for (let i = 0; i < 14; i++) {
      const progress = i / 13;
      if (floor < MAX_FLOOR) {
        box(3.2, 0.2, 0.9, m.floor, upX, 0.25 + progress * 6.45, 4.25 - i * 0.65, group);
      }
      if (floor > 0) {
        box(3.2, 0.2, 0.9, m.floor, downX, -0.25 - progress * 6.45, -4.25 + i * 0.65, group);
      }
    }
    if (floor < MAX_FLOOR) {
      box(0.12, 0.85, 8.5, m.metal, upX - 1.72, 3.5, 0, group);
      box(0.12, 0.85, 8.5, m.metal, upX + 1.72, 3.5, 0, group);
      this.interactions[floor].push({ type: 'stairs', direction: 'up', x: localWorldX(-12), z: localWorldZ(4.25), radius: 2.4, label: 'راه‌پله بالا' });
    }
    if (floor > 0) {
      box(0.12, 0.85, 8.5, m.metal, downX - 1.72, -3.5, 0, group);
      box(0.12, 0.85, 8.5, m.metal, downX + 1.72, -3.5, 0, group);
      this.interactions[floor].push({ type: 'stairs', direction: 'down', x: localWorldX(-16), z: localWorldZ(-4.25), radius: 2.4, label: 'راه‌پله پایین' });
    }
    this.interactions[floor].push({ type: 'stairs', direction: 'both', x: localWorldX(stairDoorX), z: localWorldZ(0), radius: 2.8, label: 'درِ راه‌پله' });
    this.interactions[floor].push({ type: 'elevator', x: localWorldX(-2.4), z: localWorldZ(-16.5), radius: 2.7, label: 'آسانسور' });
  }

  buildElevatorCar() {
    const m = this.materials;
    const car = new THREE.Group();
    car.name = 'tia-lab-elevator-car';
    box(4.0, 0.18, 3.0, m.floorLobby, 0, 0.08, 0, car);
    box(0.14, 3.0, 3.0, m.darkMetal, -1.93, 1.58, 0, car);
    box(0.14, 3.0, 3.0, m.darkMetal, 1.93, 1.58, 0, car);
    box(4.0, 3.0, 0.14, m.darkMetal, 0, 1.58, -1.43, car);
    box(4.0, 0.14, 3.0, m.darkMetal, 0, 3.08, 0, car);
    box(0.42, 0.72, 0.08, m.purpleBright, 1.55, 1.55, -1.32, car);
    box(0.24, 0.08, 0.08, m.green, 1.55, 2.08, -1.25, car);
    car.position.set(-2.4, 0, -21.35);
    this.interior.add(car);
    this.elevatorCar = car;
  }

  setElevatorDoorState(floor, open) {
    const doors = this.elevatorDoorPanels[floor];
    if (!doors) return;
    const slide = open ? 1.05 : 0;
    doors.left.position.x = doors.closedLeft - slide;
    doors.right.position.x = doors.closedRight + slide;
  }

  get isElevatorMoving() {
    return Boolean(this.elevatorRide);
  }

  startElevatorRide(targetFloor) {
    if (!this.inside || this.elevatorRide) return false;
    const target = clamp(Math.round(targetFloor), 0, MAX_FLOOR);
    if (target === this.activeFloor) {
      this.setElevatorDoorState(target, true);
      return true;
    }
    this.setElevatorDoorState(this.activeFloor, false);
    this.setElevatorDoorState(target, false);
    this.elevatorRide = {
      from: this.activeFloor, to: target, elapsed: 0,
      duration: Math.max(1.25, Math.abs(target - this.activeFloor) * 0.42)
    };
    return true;
  }

  updateStairTraversal(player) {
    if (!this.inside || this.elevatorRide || !player) return;
    const x = player.position.x - TOWER_X;
    const z = player.position.z - TOWER_Z;
    const insideStairRoom = x > -19.2 && x < -8.8 && z > -4.9 && z < 4.9;

    // Leaving through the only doorway re-arms the next trip.
    if (!insideStairRoom) {
      if (x > -8.4) {
        this.stairTraversalArmed = true;
        this.stairTraversalActive = null;
      }
      return;
    }
    if (!this.stairTraversalArmed) return;

    // The player must reach the bottom landing before climbing, or the upper landing
    // before descending. Walking through the room itself never changes elevation.
    if (!this.stairTraversalActive) {
      if (this.activeFloor < MAX_FLOOR && x > -13.7 && x < -10.3 && z > 3.7) {
        this.stairTraversalActive = 'up';
        player.setBaseY(this.activeFloor * FLOOR_HEIGHT);
      } else if (this.activeFloor > 0 && x > -17.7 && x < -14.3 && z < -3.7) {
        this.stairTraversalActive = 'down';
        player.setBaseY(this.activeFloor * FLOOR_HEIGHT);
      } else {
        return;
      }
    }

    if (this.stairTraversalActive === 'up' && this.activeFloor < MAX_FLOOR) {
      const progress = clamp((4.25 - z) / 8.5, 0, 1);
      player.setBaseY(this.activeFloor * FLOOR_HEIGHT + progress * FLOOR_HEIGHT);
      if (progress >= 0.985) {
        const nextFloor = this.activeFloor + 1;
        this.setFloor(nextFloor, { reposition: false, announce: false });
        player.position.set(TOWER_X - 12, nextFloor * FLOOR_HEIGHT, TOWER_Z - 4.55);
        this.stairTraversalActive = null;
        this.stairTraversalArmed = false;
        this.onToast(`از راه‌پله به طبقه ${nextFloor} رسیدی؛ از درِ پاگرد وارد محیط اصلی شو.`);
      }
    } else if (this.stairTraversalActive === 'down' && this.activeFloor > 0) {
      const progress = clamp((z + 4.25) / 8.5, 0, 1);
      player.setBaseY(this.activeFloor * FLOOR_HEIGHT - progress * FLOOR_HEIGHT);
      if (progress >= 0.985) {
        const nextFloor = this.activeFloor - 1;
        this.setFloor(nextFloor, { reposition: false, announce: false });
        player.position.set(TOWER_X - 16, nextFloor * FLOOR_HEIGHT, TOWER_Z + 4.55);
        this.stairTraversalActive = null;
        this.stairTraversalArmed = false;
        this.onToast(nextFloor === 0 ? 'از راه‌پله به لابی اصلی برگشتی.' : `از راه‌پله به طبقه ${nextFloor} رسیدی.`);
      }
    }
  }

  buildLobby(group) {
    const m = this.materials;
    this.addFloorShell(group, 0);
    // Vertical lobby light columns. They belong to the lobby, so they are only visible from
    // inside instead of showing through the facade glass.
    for (const side of [-1, 1]) {
      for (const z of [-18, -6, 6, 18]) {
        box(0.28, 6.3, 0.28, m.purpleBright, side * 18.5, 3.15, z, group);
      }
    }
    // Central holographic TIA LAB mark.
    this.hologram = new THREE.Group();
    this.hologram.position.set(0, 0, 6);
    group.add(this.hologram);
    cylinder(3.6, 0.32, m.darkMetal, 0, 0.2, 0, this.hologram, 32);
    cylinder(3.3, 0.12, m.purpleBright, 0, 0.42, 0, this.hologram, 32);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.12, 12, 48), m.purpleBright);
    ring.position.y = 3.2;
    ring.rotation.x = Math.PI / 2;
    this.hologram.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 10, 36), m.purple);
    ring2.position.y = 4.1;
    ring2.rotation.x = Math.PI / 2;
    this.hologram.add(ring2);
    this.addTextPlane('TIA LAB', 8, 2.4, 0, 5.2, 0, this.hologram, {
      background: '#00000000', color: '#d8c8ff', width: 640, height: 192, font: '900 78px Arial', subtitle: 'پژوهشگاه علم و فناوری', subtitleColor: '#bca9ff'
    });
    addCollider(this.floorColliders[0], localWorldX(0), localWorldZ(6), 4.4, 4.4);

    // Reception desk.
    box(7.2, 1.15, 1.8, m.darkMetal, 0, 0.62, 12.5, group);
    box(7.4, 0.14, 2.0, m.purpleBright, 0, 1.24, 12.5, group);
    this.addTextPlane('TIA LAB RECEPTION', 5.2, 1.0, 0, 1.55, 13.25, group, {
      background: '#120b29', border: '#8b6cff', color: '#ffffff', width: 640, height: 120, font: '800 40px Arial'
    });
    addCollider(this.floorColliders[0], localWorldX(0), localWorldZ(12.5), 7.6, 2.0);
    this.interactions[0].push({ type: 'info', x: localWorldX(0), z: localWorldZ(12.5), radius: 3.6, label: 'پذیرش', info: 'welcome' });

    // Information kiosks with the project story.
    const kiosks = [
      { x: 14, z: 11.5, title: 'بنیان‌گذار', info: 'founder' },
      { x: 14, z: 4, title: 'تاریخچه', info: 'history' },
      { x: 14, z: -5, title: 'چشم‌انداز', info: 'vision' },
      { x: 14, z: -14, title: 'امکانات', info: 'facilities' }
    ];
    for (const kiosk of kiosks) {
      box(3.2, 1.15, 1.2, m.darkMetal, kiosk.x, 0.64, kiosk.z, group);
      box(2.8, 0.9, 0.08, m.screen, kiosk.x, 1.55, kiosk.z - 0.62, group);
      this.addTextPlane(kiosk.title, 2.8, 0.7, kiosk.x, 2.15, kiosk.z - 0.66, group, {
        background: '#120b29', border: '#8b6cff', color: '#ffffff', width: 460, height: 110, font: '800 40px Arial'
      });
      addCollider(this.floorColliders[0], localWorldX(kiosk.x), localWorldZ(kiosk.z), 3.3, 1.3);
      this.interactions[0].push({ type: 'info', x: localWorldX(kiosk.x), z: localWorldZ(kiosk.z), radius: 2.8, label: kiosk.title, info: kiosk.info });
    }

    // Compact floor directory beside the stair core. The full floor name stays in the HUD.
    this.addTextPlane('راهنمای طبقات', 3.8, 0.9, 6.0, 2.8, -20.85, group, {
      background: '#120b29', border: '#8b6cff', color: '#ffffff', width: 520, height: 120, font: '800 38px Vazirmatn, Arial'
    });
    this.interactions[0].push({
      type: 'info', x: localWorldX(6), z: localWorldZ(-18.8),
      radius: 2.5, label: 'راهنمای طبقات', info: 'facilities'
    });

    // Lounge seating and planters.
    for (const side of [-1, 1]) {
      box(4.2, 0.5, 1.3, m.purple, side * 14, 0.65, 15, group);
      box(4.2, 0.9, 0.2, m.darkMetal, side * 14, 1.2, 15.55, group);
      box(3.4, 0.5, 1.0, m.purple, side * 14, 0.65, 18, group);
      addCollider(this.floorColliders[0], localWorldX(side * 14), localWorldZ(15), 4.4, 1.5);
      // Keep the west service bay clear for the enclosed stairwell.
      if (side > 0) {
        box(2.6, 0.8, 2.6, m.darkMetal, 18, 1.4, 3, group);
        box(2.2, 0.2, 2.2, m.green, 18, 1.88, 3, group);
        addCollider(this.floorColliders[0], localWorldX(18), localWorldZ(3), 2.7, 2.7);
      }
    }

    // Floor guide board.
    this.addTextPlane('TIA LAB  ·  LOBBY', 11, 2.0, 0, 6.0, 20.9, group, {
      background: '#0d0820', border: '#8b6cff', color: '#ffffff', subtitle: 'خوش آمدی؛ ده طبقه علم و کشف', subtitleColor: '#bfaaff', ry: Math.PI
    });

    this.buildLobbyDecor(group);
  }

  buildLobbyDecor(group) {
    const m = this.materials;
    // Recessed ceiling light panels outside the existing strips.
    for (const x of [-16, -10, 10, 16]) {
      for (const z of [-14, -7, 0, 7, 14]) box(2.4, 0.05, 2.4, m.lightPanel, x, 6.32, z, group, { receiveShadow: false });
    }
    // Vertical light slits on the east wall.
    for (let z = -18; z <= 18; z += 4.5) box(0.12, 4.6, 0.3, m.purpleBright, 21.3, 3.4, z, group, { receiveShadow: false });
    // Wall plinth band on the east and west walls.
    box(0.2, 0.5, 42, m.darkMetal, 21.35, 0.3, 0, group);
    box(0.2, 0.5, 42, m.darkMetal, -21.35, 0.3, 0, group);
    // Large media banner on the east wall, facing into the lobby.
    const bannerTexture = makeBannerTexture('TIA LAB', 'SCIENCE · TECHNOLOGY · DISCOVERY');
    const bannerMaterial = new THREE.MeshBasicMaterial({ map: bannerTexture, toneMapped: false });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.08), bannerMaterial);
    banner.position.set(21.2, 3.5, 0);
    banner.rotation.y = -Math.PI / 2;
    group.add(banner);
    box(0.16, 4.4, 14.4, m.darkMetal, 21.28, 3.5, 0, group);
    // Inlaid ring around the hologram plinth.
    const ringInlay = new THREE.Mesh(new THREE.RingGeometry(4.3, 4.55, 64), m.purpleBright);
    ringInlay.rotation.x = -Math.PI / 2;
    ringInlay.position.set(0, 0.075, 6);
    group.add(ringInlay);
    // Reception desk with a glowing front, and lounge seating on both sides of the hologram.
    box(9, 1.15, 1.4, m.darkMetal, 0, 0.58, 16.2, group);
    box(9.2, 0.1, 1.6, m.white, 0, 1.2, 16.2, group);
    box(8.4, 0.18, 0.06, m.purpleBright, 0, 0.55, 15.48, group, { receiveShadow: false });
    addCollider(this.floorColliders[0], localWorldX(0), localWorldZ(16.2), 9.2, 1.6);
    for (const side of [-1, 1]) {
      for (const z of [-2, 2]) {
        const sx = side * 11;
        box(2.6, 0.45, 1.0, m.pot, sx, 0.25, z * 3 + 6, group);
        box(2.6, 0.55, 0.22, m.pot, sx, 0.75, z * 3 + 6 + (z > 0 ? 0.5 : -0.5), group);
        addCollider(this.floorColliders[0], localWorldX(sx), localWorldZ(z * 3 + 6), 2.7, 1.2);
      }
      // Wall sconces on the west/east walls.
      for (let z = -15; z <= 15; z += 6) box(0.1, 0.9, 0.5, m.lightPanel, side * 21.3, 4.9, z, group, { receiveShadow: false });
    }
    // Light strips inlaid in the lobby floor leading from the entrance to the hologram.
    for (const sx of [-1.6, 1.6]) box(0.12, 0.02, 16, m.purpleBright, sx, 0.07, 14.5, group, { receiveShadow: false });
    // Potted plants in the front corners and beside the reception.
    const plants = [[-19.6, 19.4], [19.6, 19.4], [-6.4, 14.2], [6.4, 14.2]];
    for (const [px, pz] of plants) {
      cylinder(0.55, 0.9, m.pot, px, 0.45, pz, group, 18);
      cylinder(0.45, 0.1, m.darkMetal, px, 0.93, pz, group, 18);
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.256;
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 - i * 0.04, 1), m.leaf);
        leaf.position.set(px + Math.cos(angle) * 0.28, 1.5 + i * 0.32, pz + Math.sin(angle) * 0.28);
        leaf.scale.set(1, 1.25, 1);
        group.add(leaf);
      }
      addCollider(this.floorColliders[0], localWorldX(px), localWorldZ(pz), 1.1, 1.1);
    }
  }

  buildScienceFloor(group, floor) {
    const m = this.materials;
    const data = this.floors[floor];
    this.addFloorShell(group, floor);
    const colliders = this.floorColliders[floor];
    const accent = new THREE.MeshStandardMaterial({ color: data.accent, roughness: 0.3, metalness: 0.3, emissive: data.accent, emissiveIntensity: 0.25 });

    // Corridor walls with two door gaps on each side.
    for (const side of [-1, 1]) {
      const x = side * 5.2;
      const wallSegments = side < 0
        ? [[-20.5, -11.8], [-8.2, -1.7], [1.7, 8.2], [11.8, 20.5]]
        : [[-20.5, -11.8], [-8.2, 8.2], [11.8, 20.5]];
      for (const [from, to] of wallSegments) {
        box(0.42, 6.2, to - from, m.wall, x, 3.1, (from + to) / 2, group);
        addCollider(colliders, localWorldX(x), localWorldZ((from + to) / 2), 0.42, to - from);
      }
      // Room partition wall. The west side stops at the stairwell's solid back
      // wall so the partition cannot cut through the dedicated stair room.
      if (side < 0) {
        box(2.0, 6.2, 0.42, m.wall, -21, 3.1, 0, group);
        addCollider(colliders, localWorldX(-21), localWorldZ(0), 2.0, 0.42);
      } else {
        box(18, 6.2, 0.42, m.wall, 13, 3.1, 0, group);
        addCollider(colliders, localWorldX(13), localWorldZ(0), 18, 0.42);
      }
    }

    // Corridor ceiling lights and an accent floor stripe in the floor colour.
    for (let z = -17; z <= 17; z += 6) box(1.6, 0.05, 0.7, m.lightPanel, 0, 6.15, z, group, { receiveShadow: false });
    box(0.18, 0.02, 40, accent, 0, 0.03, 0, group, { receiveShadow: false });
    for (const side of [-1, 1]) for (const z of [-10, 10]) box(6, 0.05, 2.6, m.lightPanel, side * 13, 6.15, z, group, { receiveShadow: false });

    // Floor title strip.
    this.addTextPlane(`${data.icon}  ${data.id.toUpperCase()}`, 13, 2.0, 0, 5.4, 20.7, group, {
      background: '#0d0820', border: '#' + data.accent.toString(16).padStart(6, '0'), color: '#ffffff', subtitle: `FLOOR ${floor} · TIA LAB`, subtitleColor: '#c9bcff', ry: Math.PI
    });

    // Four laboratories.
    data.labs.forEach((lab, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const front = index >= 2;
      const x = side * 13;
      const z = front ? 10 : -10;
      this.buildLabRoom(group, floor, lab, x, z, accent, side, front);
    });
  }

  buildLabRoom(group, floor, lab, x, z, accent, side, front) {
    const m = this.materials;
    const colliders = this.floorColliders[floor];
    // Glass inner wall along the corridor, with a central door gap.
    box(0.08, 4.8, 2.1, m.glassRoom, side * 9.6, 2.6, z - 2.55, group);
    box(0.08, 4.8, 2.1, m.glassRoom, side * 9.6, 2.6, z + 2.55, group);
    // Door frame and threshold.
    box(0.2, 4.9, 0.2, accent, side * 9.6, 2.55, z - 1.5, group);
    box(0.2, 4.9, 0.2, accent, side * 9.6, 2.55, z + 1.5, group);
    box(0.2, 0.2, 3.0, m.purpleBright, side * 9.6, 0.1, z, group);

    // Sign on the corridor wall, facing the player.
    this.addTextPlane(lab.section.replace(/-/g, ' ').toUpperCase(), 4.4, 0.95, side * 3.78, 4.45, z, group, {
      background: '#0d0820', border: '#' + accent.color.getHexString(), color: '#ffffff', width: 620, height: 130, font: '800 40px Arial', ry: side > 0 ? -Math.PI / 2 : Math.PI / 2
    });

    // Laboratory bench, screen and equipment.
    const tableX = x + side * 1.8;
    box(4.8, 0.22, 1.7, m.white, tableX, 1.0, z, group);
    box(4.8, 0.12, 0.18, accent, tableX, 1.12, z - 0.8, group);
    for (const ox of [-2.0, 2.0]) box(0.12, 0.95, 1.5, m.darkMetal, tableX + ox, 0.5, z, group);
    box(3.4, 1.8, 0.12, m.screen, tableX, 2.1, z - 3.0, group);
    this.addTextPlane(lab.section.replace(/-/g, ' ').toUpperCase(), 3.0, 1.1, tableX, 2.1, z - 2.92, group, {
      background: '#101a34', border: '#' + accent.color.getHexString(), color: '#ffffff', width: 500, height: 150, font: '800 34px Arial'
    });
    box(1.1, 0.7, 0.9, m.darkMetal, tableX - 1.5, 1.45, z + 0.1, group);
    box(0.8, 0.45, 0.6, m.green, tableX + 1.4, 1.35, z + 0.1, group);
    // Student stools.
    for (const ox of [-1.2, 1.2]) {
      cylinder(0.38, 0.55, m.darkMetal, tableX + ox, 0.3, z + 2.1, group, 14);
      cylinder(0.55, 0.12, accent, tableX + ox, 0.66, z + 2.1, group, 16);
    }
    addCollider(colliders, localWorldX(tableX), localWorldZ(z), 5.0, 2.0);
    // Wall shelves and props.
    box(5.2, 0.16, 0.8, m.darkMetal, x + side * 6.3, 2.8, z - 3.8, group);
    box(5.2, 0.16, 0.8, m.darkMetal, x + side * 6.3, 3.5, z - 3.8, group);
    for (let i = 0; i < 4; i++) {
      box(0.45, 0.45, 0.5, i % 2 ? m.purple : m.white, x + side * (4.5 + i * 1.0), 3.0, z - 3.75, group);
    }
    this.interactions[floor].push({
      type: 'lab', x: localWorldX(tableX), z: localWorldZ(z + 2.0), radius: 3.5, label: lab.title, lab
    });
  }

  getFloorColliders(floor) {
    return this.floorColliders[clamp(floor, 0, MAX_FLOOR)] || [];
  }

  setFloor(floor, options = {}) {
    const target = clamp(Math.round(floor), 0, MAX_FLOOR);
    this.activeFloor = target;
    for (let i = 0; i < this.floorGroups.length; i++) this.floorGroups[i].visible = this.inside && i === target;
    if (this.elevatorCar && !this.elevatorRide) this.elevatorCar.position.y = target * FLOOR_HEIGHT;
    if (this.player) {
      this.player.setBaseY(target * FLOOR_HEIGHT);
      this.player.setStaticColliders(this.getFloorColliders(target));
      if (options.reposition !== false) {
        this.player.position.set(localWorldX(-2.4), target * FLOOR_HEIGHT, localWorldZ(-13.5));
        this.player.velocity.set(0, 0, 0);
      }
    }
    if (options.announce !== false) this.onToast(target === 0 ? 'لابی اصلی TIA LAB' : `${this.floors[target].title} · طبقه ${target}`);
    return target;
  }

  enter(player = this.player) {
    if (this.inside || !player) return false;
    this.player = player;
    this.inside = true;
    this.interior.visible = true;
    this.onInteriorChange(true);
    this.setFloor(0, { announce: false });
    player.position.set(localWorldX(0), 0, localWorldZ(15));
    player.velocity.set(0, 0, 0);
    player.yaw = 0;
    player.setBaseY(0);
    player.setStaticColliders(this.getFloorColliders(0));
    this.onToast('وارد TIA LAB شدی. برای آسانسور یا آزمایشگاه E را بزن.');
    return true;
  }

  exit(player = this.player) {
    if (!this.inside || !player) return false;
    this.inside = false;
    this.interior.visible = false;
    this.onInteriorChange(false);
    this.activeFloor = 0;
    player.position.set(localWorldX(0), 0, localWorldZ(30));
    player.velocity.set(0, 0, 0);
    player.setBaseY(0);
    player.setStaticColliders(this.cityColliders);
    player.yaw = 0;
    this.onToast('از TIA LAB خارج شدی');
    return true;
  }

  isNearEntrance(position) {
    return Math.hypot(position.x - localWorldX(0), position.z - localWorldZ(28)) < 16;
  }

  nearestInteraction(position) {
    if (!this.inside) return null;
    const list = this.interactions[this.activeFloor] || [];
    let best = null;
    let bestDistance = Infinity;
    for (const item of list) {
      const distance = Math.hypot(position.x - item.x, position.z - item.z);
      if (distance < item.radius && distance < bestDistance) {
        bestDistance = distance;
        best = item;
      }
    }
    return best;
  }

  interact(player = this.player) {
    if (!player) return { message: 'بازیکن آماده نیست' };
    if (!this.inside) {
      if (this.isNearEntrance(player.position)) {
        this.enter(player);
        return { message: 'ورود به TIA LAB', entered: true };
      }
      return { message: 'برای ورود به TIA LAB از در اصلی وارد شو' };
    }
    if (this.isNearEntrance(player.position) && player.position.z > localWorldZ(21)) {
      this.exit(player);
      return { message: 'خروج از TIA LAB', exited: true };
    }
    const item = this.nearestInteraction(player.position);
    if (!item) return { message: 'به آسانسور، پله یا یک آزمایشگاه نزدیک شو' };
    if (item.type === 'elevator') {
      this.ui.openElevator();
      return { message: 'آسانسور TIA LAB' };
    }
    if (item.type === 'stairs') {
      return { message: 'درِ راه‌پله جداگانه است؛ از ورودی وارد شو و تا پاگرد طبقه بعدی بالا برو.' };
    }
    if (item.type === 'info') {
      this.ui.openInfo(item.info, item.label);
      return { message: item.label };
    }
    if (item.type === 'lab') {
      this.ui.openLab(item.lab);
      return { message: item.lab.title };
    }
    return { message: item.label };
  }

  update(delta, player, night, elapsed) {
    this.player = player || this.player;
    this.night = Boolean(night);
    this.beaconPulse += delta;
    // Lit offices at night: the glass and the core behind it glow softly after dark.
    this.materials.glass.emissiveIntensity = this.night ? 0.06 : 0;
    this.materials.facadeCore.emissiveIntensity = this.night ? 0.08 : 0;
    if (this.beacon) {
      const pulse = 1.2 + Math.sin(this.beaconPulse * 2.2) * 0.35;
      this.beacon.scale.setScalar(pulse);
      this.beacon.material.emissiveIntensity = this.night ? 2.1 : 0.9;
    }
    if (this.hologram) {
      this.hologram.rotation.y += delta * 0.22;
      this.hologram.children.forEach((child, index) => {
        if (child.type === 'Mesh' && index > 2) child.rotation.z += delta * (index % 2 ? 0.35 : -0.28);
      });
    }
    if (!player) return;
    if (this.elevatorRide) {
      const ride = this.elevatorRide;
      ride.elapsed += delta;
      const t = clamp(ride.elapsed / ride.duration, 0, 1);
      const eased = t * t * (3 - 2 * t);
      const y = THREE.MathUtils.lerp(ride.from, ride.to, eased) * FLOOR_HEIGHT;
      if (this.elevatorCar) this.elevatorCar.position.y = y;
      player.position.set(TOWER_X - 2.4, y, TOWER_Z - 21.35);
      player.setBaseY(y);
      if (t >= 1) {
        const target = ride.to;
        this.elevatorRide = null;
        this.setFloor(target, { reposition: false, announce: false });
        this.setElevatorDoorState(target, true);
        this.onToast(target === 0 ? 'آسانسور به لابی رسید' : `آسانسور به طبقه ${target} رسید`);
      }
      return;
    }
    if (!this.inside) {
      if (player.baseY > 0.1) player.setBaseY(0);
      const nearDoor = Math.abs(player.position.x - localWorldX(0)) < 3.2
        && player.position.z < localWorldZ(21.6)
        && player.position.z > localWorldZ(-21.6);
      if (nearDoor) this.enter(player);
    } else {
      if (player.position.z > localWorldZ(23.5) && Math.abs(player.position.x - localWorldX(0)) < 4.2) {
        this.exit(player);
      }
    }
    this.updateStairTraversal(player);
    // Open the stairwell doors as the player approaches either landing.
    const localX = player.position.x - TOWER_X;
    const localZ = player.position.z - TOWER_Z;
    const nearStairDoor = Math.abs(localZ) < 2.2 && (Math.abs(localX + 8.25) < 2.2 || Math.abs(localX + 19.75) < 2.2);
    const doors = this.stairDoorPanels[this.activeFloor] || [];
    for (const door of doors) {
      const open = nearStairDoor && Math.abs(localX - door.x) < 2.2;
      const slide = open ? 1.6 : 0;
      door.left.position.z = door.closedLeft - slide;
      door.right.position.z = door.closedRight + slide;
      door.open = open;
    }
    // Elevator floor indicator follows the moving cabin.
    this.elevatorProgress = THREE.MathUtils.damp(this.elevatorProgress, this.activeFloor, 5, delta);
  }
}

class TowerUI {
  constructor(tower) {
    this.tower = tower;
    this.isOpen = false;
    this.panel = document.querySelector('#towerPanel');
    this.title = document.querySelector('#towerPanelTitle');
    this.subtitle = document.querySelector('#towerPanelSubtitle');
    this.content = document.querySelector('#towerPanelContent');
    this.closeButton = document.querySelector('#towerPanelClose');
    if (this.closeButton) this.closeButton.addEventListener('click', () => this.close());
    this.panel?.addEventListener('click', event => {
      if (event.target === this.panel) this.close();
    });
    document.addEventListener('keydown', event => {
      if (event.code === 'Escape' && this.isOpen) {
        event.preventDefault();
        event.stopPropagation();
        this.close();
      }
    }, true);
  }

  get modalOpen() { return this.isOpen; }

  open() {
    if (!this.panel) return;
    this.isOpen = true;
    this.panel.classList.remove('hidden');
    this.tower.onToast('');
    if (document.pointerLockElement) document.exitPointerLock();
    this.tower.onModalOpen?.();
  }

  close() {
    if (!this.panel) return;
    this.isOpen = false;
    this.panel.classList.add('hidden');
    this.content.innerHTML = '';
    this.tower.onModalClose?.();
  }

  setHeader(title, subtitle) {
    if (this.title) this.title.textContent = title;
    if (this.subtitle) this.subtitle.textContent = subtitle || '';
  }

  openElevator() {
    this.open();
    this.setHeader('آسانسور TIA LAB', 'طبقه مقصد را انتخاب کن');
    const buttons = [];
    for (let floor = 0; floor <= MAX_FLOOR; floor++) {
      const data = floor === 0 ? { title: 'لابی اصلی', icon: '◉' } : this.tower.floors[floor];
      buttons.push(`<button data-floor="${floor}" class="${floor === this.tower.activeFloor ? 'active' : ''}"><b>${data.icon || floor}</b><span>${data.title}</span><small>${floor === 0 ? 'همکف' : 'طبقه ' + floor}</small></button>`);
    }
    this.content.innerHTML = `<div class="tower-elevator-grid">${buttons.join('')}</div><p class="tower-note">کابین بین طبقات حرکت می‌کند و در طبقه مقصد درها باز می‌شوند.</p>`;
    this.content.querySelectorAll('[data-floor]').forEach(button => {
      button.addEventListener('click', () => {
        this.tower.startElevatorRide(Number(button.dataset.floor));
        this.close();
      });
    });
  }

  openInfo(info, label) {
    this.open();
    const articles = {
      welcome: ['TIA LAB', 'برج علمی TIA LAB در قلب TIA CITY قرار دارد. ده طبقه تعاملی، چهل آزمایشگاه و یک لابی بزرگ برای کشف علم و فناوری.'],
      founder: ['سازنده و بنیان‌گذار', 'TIA LAB بخشی از جهان TIA CITY است و با هدف ساختن یک آزمایشگاه عمومی، فارسی و قابل دسترس برای همه ساخته شده است.'],
      history: ['تاریخچه', 'این برج از دل آزمایشگاه تیا شکل گرفت؛ مجموعه‌ای از شبیه‌سازهای ریاضی، فیزیک، شیمی، زیست، زمین، فضا، داده و هوش مصنوعی.'],
      vision: ['چشم‌انداز', 'هدف، تبدیل علم به یک تجربه شهری است: هر طبقه یک موضوع، هر اتاق یک آزمایش و هر آزمایش یک کشف تازه.'],
      facilities: ['امکانات علمی', 'چهل آزمایشگاه موضوعی، آسانسور، پله‌ها، نقشه ساختمان، سالن پذیرش، تجهیزات سه‌بعدی و ایستگاه‌های تعاملی.']
    };
    const article = articles[info] || [label, 'اطلاعات این بخش در دسترس است.'];
    this.setHeader(article[0], label);
    this.content.innerHTML = `<div class="tower-article"><p>${article[1]}</p><div class="tower-stat-row"><div><b>۱۰</b><span>طبقه علمی</span></div><div><b>۴۰</b><span>آزمایشگاه</span></div><div><b>۱۰</b><span>موضوع</span></div></div></div>`;
  }

  openLab(lab) {
    if (!lab) return;
    this.open();
    this.setHeader(lab.title, `طبقه ${this.tower.floors[lab.floor].title} · ${lab.section}`);
    this.content.innerHTML = `<p class="tower-lead">${lab.desc}</p><div class="tower-experiment" id="towerExperiment"></div>`;
    const host = this.content.querySelector('#towerExperiment');
    renderExperiment(lab, host, this);
  }
}

function svgCanvas(host, width = 620, height = 260) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.className = 'tower-canvas';
  host.appendChild(canvas);
  return canvas;
}

function drawGrid(context, width, height) {
  context.clearRect(0, 0, width, height);
  context.direction = 'rtl';
  context.textAlign = 'left';
  context.fillStyle = '#0d1020';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = '#2b3352';
  context.lineWidth = 1;
  for (let x = 0; x <= width; x += width / 10) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  for (let y = 0; y <= height; y += height / 6) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }
}

function addRange(host, label, min, max, value, step, onInput) {
  const wrap = document.createElement('label');
  wrap.className = 'tower-control';
  wrap.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}"><b>${value}</b>`;
  const input = wrap.querySelector('input');
  const output = wrap.querySelector('b');
  input.addEventListener('input', () => {
    output.textContent = input.value;
    onInput(Number(input.value));
  });
  host.appendChild(wrap);
  return input;
}

function addSelect(host, label, options, onChange) {
  const wrap = document.createElement('label');
  wrap.className = 'tower-control';
  wrap.innerHTML = `<span>${label}</span><select>${options.map(option => `<option value="${option.value}">${option.label}</option>`).join('')}</select>`;
  wrap.querySelector('select').addEventListener('change', event => onChange(event.target.value));
  host.appendChild(wrap);
}

function addButtons(host, labels, onClick) {
  const row = document.createElement('div');
  row.className = 'tower-button-row';
  labels.forEach(label => {
    const button = document.createElement('button');
    button.textContent = label;
    button.addEventListener('click', () => onClick(label, button));
    row.appendChild(button);
  });
  host.appendChild(row);
  return row;
}

function renderExperiment(lab, host, ui) {
  const kind = lab.kind;
  if (kind === 'function') {
    let fn = 'sin';
    let a = 1;
    const canvas = svgCanvas(host);
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      context.strokeStyle = '#9b7dff';
      context.lineWidth = 3;
      context.beginPath();
      for (let i = 0; i <= 240; i++) {
        const t = (i / 240) * 8 - 4;
        const value = fn === 'sin' ? Math.sin(t * a) : fn === 'quad' ? a * t * t : fn === 'cubic' ? a * t * t * t : a * t;
        const x = (t + 4) / 8 * width;
        const y = height / 2 - value * 38;
        if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
      }
      context.stroke();
      context.fillStyle = '#d8c8ff';
      context.font = '700 17px Vazirmatn, Arial';
      context.fillText(`f(x) = ${fn === 'sin' ? `sin(${a}x)` : fn === 'quad' ? `${a}x²` : fn === 'cubic' ? `${a}x³` : `${a}x`}`, 16, 26);
    };
    addSelect(host, 'تابع', [{ value: 'sin', label: 'سینوس' }, { value: 'quad', label: 'درجه دوم' }, { value: 'cubic', label: 'درجه سوم' }, { value: 'linear', label: 'خطی' }], value => { fn = value; draw(); });
    addRange(host, 'ضریب a', -2, 2, 1, 0.1, value => { a = value; draw(); });
    draw();
    return;
  }
  if (kind === 'geometry') {
    const canvas = svgCanvas(host);
    let sides = 6;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      context.strokeStyle = '#8b6cff';
      context.fillStyle = '#8b6cff33';
      context.lineWidth = 3;
      context.beginPath();
      for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
        const x = width / 2 + Math.cos(angle) * 86;
        const y = height / 2 + Math.sin(angle) * 86;
        if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = '#e5dcff';
      context.font = '700 18px Vazirmatn, Arial';
      const angle = ((sides - 2) * 180 / sides).toFixed(1);
      context.fillText(`${sides} ضلع · هر زاویه ${angle}°`, 18, 28);
    };
    addRange(host, 'تعداد ضلع', 3, 12, sides, 1, value => { sides = value; draw(); });
    draw();
    return;
  }
  if (kind === 'sieve') {
    const canvas = svgCanvas(host);
    let limit = 60;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const primes = [];
      for (let n = 2; n <= limit; n++) {
        let prime = true;
        for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
        if (prime) primes.push(n);
      }
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      context.fillText(`اعداد اول تا ${limit}: ${primes.join('، ')}`, 18, 30);
      primes.forEach((prime, index) => {
        const x = 22 + (index % 12) * 48;
        const y = 72 + Math.floor(index / 12) * 38;
        context.fillStyle = '#8b6cff';
        context.beginPath();
        context.arc(x, y, 15, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#ffffff';
        context.font = '700 13px Arial';
        context.textAlign = 'center';
        context.fillText(String(prime), x, y + 5);
      });
      context.textAlign = 'left';
    };
    addRange(host, 'تا عدد', 10, 120, limit, 1, value => { limit = value; draw(); });
    draw();
    return;
  }
  if (kind === 'sequence') {
    const canvas = svgCanvas(host);
    let type = 'arithmetic';
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const values = [];
      if (type === 'fibonacci') {
        values.push(1, 1);
        while (values.length < 12) values.push(values[values.length - 1] + values[values.length - 2]);
      } else {
        for (let i = 0; i < 12; i++) values.push(type === 'arithmetic' ? 2 + i * 3 : 2 * Math.pow(2, i));
      }
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      context.fillText(values.join('، '), 18, 30);
      const max = Math.max(...values);
      values.forEach((value, index) => {
        const x = 24 + index * 48;
        const bar = (value / max) * 170;
        context.fillStyle = '#8b6cff';
        context.fillRect(x, height - 30 - bar, 24, bar);
      });
    };
    addSelect(host, 'نوع دنباله', [{ value: 'arithmetic', label: 'حسابی' }, { value: 'geometric', label: 'هندسی' }, { value: 'fibonacci', label: 'فیبوناچی' }], value => { type = value; draw(); });
    draw();
    return;
  }
  if (kind === 'gravity') {
    const canvas = svgCanvas(host);
    let height = 20;
    let mass = 5;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const heightPx = canvas.height;
      drawGrid(context, width, heightPx);
      const t = Math.sqrt(2 * height / 9.8);
      const v = Math.sqrt(2 * 9.8 * height);
      const h = Math.min(190, height * 9);
      context.fillStyle = '#8b6cff';
      context.beginPath();
      context.arc(width / 2, heightPx - 25 - h, 16, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      context.fillText(`زمان سقوط: ${t.toFixed(2)} ثانیه`, 18, 28);
      context.fillText(`سرعت نهایی: ${v.toFixed(1)} m/s`, 18, 54);
      context.fillText(`جرم: ${mass} kg (در خلأ بی‌اثر است)`, 18, 80);
    };
    addRange(host, 'ارتفاع (متر)', 1, 50, height, 1, value => { height = value; draw(); });
    addRange(host, 'جرم (کیلوگرم)', 1, 20, mass, 1, value => { mass = value; draw(); });
    draw();
    return;
  }
  if (kind === 'projectile') {
    const canvas = svgCanvas(host);
    let angle = 45;
    let speed = 20;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const rad = angle * Math.PI / 180;
      const vx = speed * Math.cos(rad);
      const vy = speed * Math.sin(rad);
      const total = 2 * vy / 9.8;
      const range = vx * total;
      context.strokeStyle = '#9b7dff';
      context.lineWidth = 3;
      context.beginPath();
      for (let i = 0; i <= 100; i++) {
        const t = total * i / 100;
        const x = vx * t;
        const y = vy * t - 4.9 * t * t;
        const px = 24 + (x / Math.max(range, 1)) * (width - 48);
        const py = height - 30 - (y / Math.max(vy * vy / (2 * 9.8), 1)) * (height - 70);
        if (i === 0) context.moveTo(px, py); else context.lineTo(px, py);
      }
      context.stroke();
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      context.fillText(`برد: ${range.toFixed(1)} متر`, 18, 28);
    };
    addRange(host, 'زاویه پرتاب', 10, 80, angle, 1, value => { angle = value; draw(); });
    addRange(host, 'سرعت اولیه', 5, 40, speed, 1, value => { speed = value; draw(); });
    draw();
    return;
  }
  if (kind === 'circuit') {
    const canvas = svgCanvas(host);
    let voltage = 9;
    let resistance = 10;
    let closed = true;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      context.strokeStyle = closed ? '#8b6cff' : '#555b77';
      context.lineWidth = 4;
      context.strokeRect(90, 70, width - 180, height - 140);
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      const current = closed ? voltage / resistance : 0;
      context.fillText(`ولتاژ: ${voltage} V`, 100, 45);
      context.fillText(`مقاومت: ${resistance} Ω`, 100, height - 30);
      context.fillText(`جریان: ${current.toFixed(2)} A`, width - 260, 45);
      context.fillStyle = closed ? '#57d68b' : '#ff6b7d';
      context.beginPath();
      context.arc(width / 2, 70, 9, 0, Math.PI * 2);
      context.fill();
    };
    addRange(host, 'ولتاژ', 1, 24, voltage, 1, value => { voltage = value; draw(); });
    addRange(host, 'مقاومت', 2, 40, resistance, 1, value => { resistance = value; draw(); });
    addButtons(host, ['باز و بسته کردن مدار'], () => { closed = !closed; draw(); });
    draw();
    return;
  }
  if (kind === 'optics') {
    const canvas = svgCanvas(host);
    let angle = 35;
    let index = 1.5;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      context.fillStyle = '#8b6cff33';
      context.fillRect(width / 2, 0, width / 2, height);
      context.strokeStyle = '#9b7dff';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(60, 40);
      context.lineTo(width / 2, height / 2);
      context.stroke();
      const rad = angle * Math.PI / 180;
      const refracted = Math.asin(Math.sin(rad) / index);
      context.strokeStyle = '#57d68b';
      context.beginPath();
      context.moveTo(width / 2, height / 2);
      context.lineTo(width / 2 + Math.sin(refracted) * 220, height / 2 + Math.cos(refracted) * 220);
      context.stroke();
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      context.fillText(`زاویه فرود: ${angle}°`, 18, 28);
      context.fillText(`زاویه شکست: ${(refracted * 180 / Math.PI).toFixed(1)}°`, 18, 54);
    };
    addRange(host, 'زاویه فرود', 5, 80, angle, 1, value => { angle = value; draw(); });
    addRange(host, 'ضریب شکست', 1.0, 2.5, index, 0.05, value => { index = value; draw(); });
    draw();
    return;
  }
  if (kind === 'cell') {
    const canvas = svgCanvas(host);
    let organelle = 'هسته';
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      context.fillStyle = '#57d68b33';
      context.strokeStyle = '#57d68b';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(width / 2, height / 2, 190, 105, 0, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = '#8b6cff';
      context.beginPath();
      context.arc(width / 2, height / 2, 44, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d8c8ff';
      context.font = '700 18px Vazirmatn, Arial';
      context.fillText(`سلول عصبی · ${organelle}`, 20, 30);
      context.fillText('هسته، دندریت، آکسون و غلاف میلین بخش‌های اصلی نورون هستند.', 20, height - 24);
    };
    addButtons(host, ['هسته', 'دندریت', 'آکسون', 'غلاف میلین'], label => { organelle = label; draw(); });
    draw();
    return;
  }
  if (kind === 'body') {
    const canvas = svgCanvas(host);
    let part = 'مغز';
    const data = {
      'مغز': ['مرکز فرمان بدن', 'حافظه، حرکت، احساس و تصمیم'],
      'قلب': ['پمپ خون', 'گردش خون و رساندن اکسیژن'],
      'ریه': ['تبادل گاز', 'گرفتن اکسیژن و دفع دی‌اکسید کربن'],
      'اسکلت': ['پشتیبان بدن', 'حفاظت از اندام‌ها و حرکت']
    };
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      context.fillStyle = '#ff9f5a33';
      context.strokeStyle = '#ff9f5a';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(width / 2, height / 2 - 20, 46, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = '#d8c8ff';
      context.font = '700 18px Vazirmatn, Arial';
      context.fillText(`${part} · ${data[part][0]}`, 20, 30);
      context.fillText(data[part][1], 20, height - 24);
    };
    addButtons(host, ['مغز', 'قلب', 'ریه', 'اسکلت'], label => { part = label; draw(); });
    draw();
    return;
  }
  if (kind === 'genetics') {
    const canvas = svgCanvas(host);
    let mother = 'Aa';
    let father = 'Aa';
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const alleles = (parent) => [parent[0], parent[1]];
      const m = alleles(mother);
      const f = alleles(father);
      context.fillStyle = '#57d68b';
      context.font = '700 20px Vazirmatn, Arial';
      context.fillText('مربع پانت', width / 2 - 80, 40);
      context.font = '700 26px Arial';
      context.textAlign = 'center';
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          const x = width / 2 - 120 + c * 120;
          const y = 70 + r * 70;
          context.fillStyle = '#1b2038';
          context.fillRect(x, y, 100, 52);
          context.strokeStyle = '#8b6cff';
          context.strokeRect(x, y, 100, 52);
          context.fillStyle = '#e5dcff';
          context.fillText(f[r] + m[c], x + 50, y + 35);
        }
      }
      context.textAlign = 'left';
      context.fillStyle = '#d8c8ff';
      context.font = '600 15px Vazirmatn, Arial';
      context.fillText('Aa و Aa: ۲۵٪ غالب خالص، ۵۰٪ غالب ناخالص، ۲۵٪ مغلوب', 20, height - 24);
    };
    addSelect(host, 'ژنوتیپ مادر', [{ value: 'AA', label: 'AA' }, { value: 'Aa', label: 'Aa' }, { value: 'aa', label: 'aa' }], value => { mother = value; draw(); });
    addSelect(host, 'ژنوتیپ پدر', [{ value: 'AA', label: 'AA' }, { value: 'Aa', label: 'Aa' }, { value: 'aa', label: 'aa' }], value => { father = value; draw(); });
    draw();
    return;
  }
  if (kind === 'atom') {
    const canvas = svgCanvas(host);
    let protons = 6;
    let neutrons = 6;
    let electrons = 6;
    const symbols = ['H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne'];
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const cx = width / 2;
      const cy = height / 2;
      context.fillStyle = '#ff6b7d';
      context.beginPath();
      context.arc(cx, cy, 30, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#5aa9ff';
      context.lineWidth = 2;
      for (let i = 0; i < Math.min(electrons, 16); i++) {
        const angle = i / Math.min(electrons, 16) * Math.PI * 2;
        context.beginPath();
        context.arc(cx + Math.cos(angle) * 90, cy + Math.sin(angle) * 90, 7, 0, Math.PI * 2);
        context.stroke();
      }
      context.fillStyle = '#d8c8ff';
      context.font = '700 18px Vazirmatn, Arial';
      context.fillText(`عنصر: ${symbols[Math.min(protons - 1, 9)] || '?'}`, 20, 30);
      context.fillText(`p⁺ ${protons} · n⁰ ${neutrons} · e⁻ ${electrons}`, 20, 58);
    };
    addRange(host, 'پروتون', 1, 10, protons, 1, value => { protons = value; draw(); });
    addRange(host, 'نوترون', 1, 10, neutrons, 1, value => { neutrons = value; draw(); });
    addRange(host, 'الکترون', 1, 10, electrons, 1, value => { electrons = value; draw(); });
    draw();
    return;
  }
  if (kind === 'periodic') {
    const canvas = svgCanvas(host);
    let selected = 6;
    const elements = ['H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg'];
    const names = ['هیدروژن', 'هلیم', 'لیتیم', 'بریلیم', 'بور', 'کربن', 'نیتروژن', 'اکسیژن', 'فلوئور', 'نئون', 'سدیم', 'منیزیم'];
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      elements.forEach((element, index) => {
        const x = 18 + (index % 6) * 96;
        const y = 30 + Math.floor(index / 6) * 90;
        context.fillStyle = index === selected ? '#8b6cff' : '#1b2038';
        context.fillRect(x, y, 82, 72);
        context.strokeStyle = '#6f5bc4';
        context.strokeRect(x, y, 82, 72);
        context.fillStyle = '#ffffff';
        context.font = '700 22px Arial';
        context.textAlign = 'center';
        context.fillText(element, x + 41, y + 32);
        context.font = '600 10px Vazirmatn, Arial';
        context.fillText(names[index], x + 41, y + 56);
      });
      context.textAlign = 'left';
      context.fillStyle = '#d8c8ff';
      context.font = '700 17px Vazirmatn, Arial';
      context.fillText(`عنصر انتخاب‌شده: ${names[selected]} (${elements[selected]})`, 18, height - 18);
    };
    const row = document.createElement('div');
    row.className = 'tower-button-row';
    elements.forEach((element, index) => {
      const button = document.createElement('button');
      button.textContent = element;
      button.addEventListener('click', () => { selected = index; draw(); });
      row.appendChild(button);
    });
    host.appendChild(row);
    draw();
    return;
  }
  if (kind === 'acid') {
    const canvas = svgCanvas(host);
    let ph = 7;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const color = ph < 4 ? '#ff5d6c' : ph < 6 ? '#ffb05c' : ph < 8 ? '#57d68b' : ph < 10 ? '#5aa9ff' : '#a97bff';
      context.fillStyle = color;
      context.fillRect(90, 70, width - 180, height - 140);
      context.fillStyle = '#101320';
      context.font = '900 42px Arial';
      context.fillText(`pH ${ph.toFixed(1)}`, 100, height / 2 + 15);
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      context.fillText(ph < 7 ? 'اسیدی' : ph === 7 ? 'خنثی' : 'باز', 100, 46);
    };
    addRange(host, 'pH', 0, 14, ph, 0.1, value => { ph = value; draw(); });
    draw();
    return;
  }
  if (kind === 'molecule') {
    const canvas = svgCanvas(host);
    let molecule = 'H2O';
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const atoms = molecule === 'H2O' ? [['O', 0, 0, '#ff6b7d'], ['H', -45, 40, '#e5dcff'], ['H', 45, 40, '#e5dcff']] : molecule === 'CO2' ? [['C', 0, 0, '#ffb05c'], ['O', -70, 0, '#ff6b7d'], ['O', 70, 0, '#ff6b7d']] : [['C', 0, 0, '#ffb05c'], ['H', -42, -35, '#e5dcff'], ['H', 42, -35, '#e5dcff'], ['H', 0, 55, '#e5dcff'], ['H', 0, -55, '#e5dcff']];
      context.strokeStyle = '#8b7de0';
      context.lineWidth = 3;
      atoms.slice(1).forEach(atom => {
        context.beginPath();
        context.moveTo(cx + atoms[0][1], cy + atoms[0][2]);
        context.lineTo(cx + atom[1], cy + atom[2]);
        context.stroke();
      });
      atoms.forEach(atom => {
        context.fillStyle = atom[3];
        context.beginPath();
        context.arc(cx + atom[1], cy + atom[2], atom[0] === 'O' ? 27 : 20, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#101320';
        context.font = '900 15px Arial';
        context.textAlign = 'center';
        context.fillText(atom[0], cx + atom[1], cy + atom[2] + 5);
      });
      context.textAlign = 'left';
      context.fillStyle = '#d8c8ff';
      context.font = '700 18px Vazirmatn, Arial';
      context.fillText(`مولکول ${molecule}`, 20, 30);
    };
    addSelect(host, 'مولکول', [{ value: 'H2O', label: 'آب H₂O' }, { value: 'CO2', label: 'کربن دی‌اکسید CO₂' }, { value: 'CH4', label: 'متان CH₄' }], value => { molecule = value; draw(); });
    draw();
    return;
  }
  if (kind === 'earth') {
    const canvas = svgCanvas(host);
    let depth = 100;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const layers = [['پوسته', 70, '#6b8f5a'], ['گوشته', 120, '#c97a48'], ['هسته بیرونی', 100, '#e8a33d'], ['هسته درونی', 70, '#f4d06f']];
      let y = height - 30;
      layers.forEach(([name, h, color]) => {
        y -= h * 0.9;
        context.fillStyle = color;
        context.fillRect(120, y, width - 240, h * 0.9);
        context.fillStyle = '#101320';
        context.font = '700 15px Vazirmatn, Arial';
        context.fillText(name, 135, y + h * 0.45);
      });
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      context.fillText(`عمق بررسی: ${depth} کیلومتر`, 18, 28);
    };
    addRange(host, 'عمق', 10, 6370, depth, 10, value => { depth = value; draw(); });
    draw();
    return;
  }
  if (kind === 'rock') {
    const canvas = svgCanvas(host);
    let type = 'آذرین';
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const colors = { 'آذرین': '#8f6d5a', 'رسوبی': '#c9a15a', 'دگرگونی': '#7a8f9c' };
      context.fillStyle = colors[type];
      context.beginPath();
      context.ellipse(width / 2, height / 2, 150, 90, 0.2, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d8c8ff';
      context.font = '700 20px Vazirmatn, Arial';
      context.fillText(`سنگ ${type}`, 20, 32);
      context.font = '600 15px Vazirmatn, Arial';
      context.fillText('چرخه سنگ: ماگما → آذرین → رسوبی → دگرگونی → ماگما', 20, height - 24);
    };
    addButtons(host, ['آذرین', 'رسوبی', 'دگرگونی'], label => { type = label; draw(); });
    draw();
    return;
  }
  if (kind === 'mineral') {
    const canvas = svgCanvas(host);
    let mineral = 'کوارتز';
    const data = { 'کوارتز': [7, 'سفید', 'شیشه‌ای'], 'کلسیت': [3, 'سفید', 'صدفی'], 'الماس': [10, 'بی‌رنگ', 'الماسی'], 'هماتیت': [6, 'خاکستری', 'قرمز'] };
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      context.fillStyle = mineral === 'هماتیت' ? '#8d3b3b' : mineral === 'کوارتز' ? '#b9d8e8' : '#d8d2c0';
      context.beginPath();
      context.moveTo(width / 2, 50);
      context.lineTo(width / 2 + 80, height / 2);
      context.lineTo(width / 2, height - 40);
      context.lineTo(width / 2 - 75, height / 2);
      context.closePath();
      context.fill();
      context.fillStyle = '#d8c8ff';
      context.font = '700 18px Vazirmatn, Arial';
      context.fillText(`${mineral} · سختی ${data[mineral][0]}`, 20, 30);
      context.fillText(`رنگ: ${data[mineral][1]} · رگه: ${data[mineral][2]}`, 20, height - 24);
    };
    addButtons(host, ['کوارتز', 'کلسیت', 'الماس', 'هماتیت'], label => { mineral = label; draw(); });
    draw();
    return;
  }
  if (kind === 'quake') {
    const canvas = svgCanvas(host);
    let magnitude = 5;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const energy = Math.pow(10, 1.5 * magnitude + 4.8);
      context.strokeStyle = '#ff9f5a';
      context.lineWidth = 3;
      context.beginPath();
      for (let x = 0; x < width; x += 4) {
        const y = height / 2 + Math.sin(x * 0.1) * magnitude * 4;
        if (x === 0) context.moveTo(x, y); else context.lineTo(x, y);
      }
      context.stroke();
      context.fillStyle = '#d8c8ff';
      context.font = '700 17px Vazirmatn, Arial';
      context.fillText(`بزرگ‌نما ${magnitude.toFixed(1)}`, 20, 30);
      context.fillText(`انرژی تقریبی: ${energy.toExponential(2)} ژول`, 20, height - 24);
    };
    addRange(host, 'بزرگ‌نما', 1, 9, magnitude, 0.1, value => { magnitude = value; draw(); });
    draw();
    return;
  }
  if (kind === 'solar') {
    const canvas = svgCanvas(host);
    let speed = 1;
    const planets = [['عطارد', 38, '#c9b28c', 0.24], ['زهره', 55, '#d6a15a', 0.62], ['زمین', 74, '#5aa9ff', 1], ['مریخ', 94, '#d56b4b', 1.88], ['مشتری', 122, '#d6b28c', 11.8], ['زحل', 146, '#d6c48a', 29.4]];
    let t = 0;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const cx = width / 2;
      const cy = height / 2;
      context.fillStyle = '#ffd36b';
      context.beginPath();
      context.arc(cx, cy, 18, 0, Math.PI * 2);
      context.fill();
      planets.forEach(([name, distance, color, period]) => {
        context.strokeStyle = '#ffffff22';
        context.beginPath();
        context.arc(cx, cy, distance, 0, Math.PI * 2);
        context.stroke();
        const angle = (t * speed / period) % (Math.PI * 2);
        context.fillStyle = color;
        context.beginPath();
        context.arc(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, name === 'مشتری' ? 8 : 5, 0, Math.PI * 2);
        context.fill();
      });
      context.fillStyle = '#d8c8ff';
      context.font = '700 15px Vazirmatn, Arial';
      context.fillText('حرکت سیارات · سرعت را تغییر بده', 16, 26);
    };
    addRange(host, 'سرعت مداری', 0.1, 3, speed, 0.1, value => { speed = value; });
    draw();
    let raf = 0;
    const tick = () => {
      t += 0.012;
      draw();
      raf = requestAnimationFrame(tick);
    };
    tick();
    // Stop the animation when the panel closes.
    const observer = new MutationObserver(() => {
      if (!ui.isOpen) { cancelAnimationFrame(raf); observer.disconnect(); }
    });
    observer.observe(ui.panel, { attributes: true, attributeFilter: ['class'] });
    return;
  }
  if (kind === 'orbit') {
    const canvas = svgCanvas(host);
    let eccentricity = 0.4;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const cx = width / 2;
      const cy = height / 2;
      context.strokeStyle = '#8b6cff';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(cx, cy, 170, 170 * (1 - eccentricity), 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#ffd36b';
      context.beginPath();
      context.arc(cx, cy, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d8c8ff';
      context.font = '700 17px Vazirmatn, Arial';
      context.fillText(`خروج از مرکز: ${eccentricity.toFixed(2)}`, 18, 28);
    };
    addRange(host, 'خروج از مرکز', 0, 0.8, eccentricity, 0.02, value => { eccentricity = value; draw(); });
    draw();
    return;
  }
  if (kind === 'planet') {
    const canvas = svgCanvas(host);
    let selected = 'زمین';
    const data = { 'زمین': [12742, '۱ سال', '۱ ماه'], 'مریخ': [6779, '۱.۹ سال', '۲ قمر'], 'مشتری': [139820, '۱۱.۹ سال', '۹۵ قمر'], 'زحل': [116460, '۲۹.۴ سال', '۱۴۶ قمر'] };
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      context.fillStyle = selected === 'زمین' ? '#5aa9ff' : selected === 'مریخ' ? '#d56b4b' : selected === 'مشتری' ? '#d6b28c' : '#d6c48a';
      context.beginPath();
      context.arc(width / 2, height / 2, selected === 'مشتری' ? 90 : selected === 'زحل' ? 80 : 58, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d8c8ff';
      context.font = '700 18px Vazirmatn, Arial';
      context.fillText(`${selected} · قطر ${data[selected][0]} km`, 18, 30);
      context.fillText(`سال: ${data[selected][1]} · ${data[selected][2]}`, 18, height - 24);
    };
    addButtons(host, ['زمین', 'مریخ', 'مشتری', 'زحل'], label => { selected = label; draw(); });
    draw();
    return;
  }
  if (kind === 'light') {
    const canvas = svgCanvas(host);
    let distance = 1;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const seconds = distance * 499.0;
      context.fillStyle = '#ffd36b';
      context.beginPath();
      context.arc(70, height / 2, 16, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#8b6cff';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(90, height / 2);
      context.lineTo(width - 50, height / 2);
      context.stroke();
      context.fillStyle = '#d8c8ff';
      context.font = '700 17px Vazirmatn, Arial';
      context.fillText(`فاصله: ${distance} واحد نجومی`, 18, 30);
      context.fillText(`زمان نور: ${seconds.toFixed(1)} ثانیه (${(seconds / 60).toFixed(2)} دقیقه)`, 18, height - 24);
    };
    addRange(host, 'فاصله (AU)', 0.1, 10, distance, 0.1, value => { distance = value; draw(); });
    draw();
    return;
  }
  if (kind === 'logic') {
    const canvas = svgCanvas(host);
    let a = true;
    let b = false;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const and = a && b;
      const or = a || b;
      const xor = a !== b;
      context.fillStyle = '#d8c8ff';
      context.font = '700 20px Vazirmatn, Arial';
      context.fillText(`A = ${a ? '1' : '0'}   B = ${b ? '1' : '0'}`, 30, 46);
      context.fillStyle = and ? '#57d68b' : '#ff6b7d';
      context.fillText(`AND = ${and ? '1' : '0'}`, 30, 96);
      context.fillStyle = or ? '#57d68b' : '#ff6b7d';
      context.fillText(`OR = ${or ? '1' : '0'}`, 30, 146);
      context.fillStyle = xor ? '#57d68b' : '#ff6b7d';
      context.fillText(`XOR = ${xor ? '1' : '0'}`, 30, 196);
    };
    addButtons(host, ['تغییر A', 'تغییر B'], label => { if (label.includes('A')) a = !a; else b = !b; draw(); });
    draw();
    return;
  }
  if (kind === 'robot') {
    const canvas = svgCanvas(host);
    let angle = 45;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const baseX = width / 2 - 100;
      const baseY = height - 50;
      const joint1 = angle * Math.PI / 180;
      const joint2 = -angle * 1.3 * Math.PI / 180;
      const x1 = baseX + Math.cos(joint1) * 110;
      const y1 = baseY - Math.sin(joint1) * 110;
      const x2 = x1 + Math.cos(joint1 + joint2) * 90;
      const y2 = y1 - Math.sin(joint1 + joint2) * 90;
      context.strokeStyle = '#8b6cff';
      context.lineWidth = 12;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(baseX, baseY);
      context.lineTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
      context.fillStyle = '#57d68b';
      context.beginPath();
      context.arc(x2, y2, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d8c8ff';
      context.font = '700 17px Vazirmatn, Arial';
      context.fillText(`زاویه مفصل: ${angle}°`, 18, 28);
    };
    addRange(host, 'زاویه', 0, 90, angle, 1, value => { angle = value; draw(); });
    draw();
    return;
  }
  if (kind === 'engineering') {
    const canvas = svgCanvas(host);
    let span = 6;
    let load = 1000;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const deflection = (load * Math.pow(span, 3)) / (48 * 210e9 * 0.0001) * 1000;
      context.strokeStyle = '#8b6cff';
      context.lineWidth = 8;
      context.beginPath();
      context.moveTo(80, 80);
      context.lineTo(80, height - 50);
      context.moveTo(width - 80, 80);
      context.lineTo(width - 80, height - 50);
      context.stroke();
      context.strokeStyle = '#57d68b';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(80, 100);
      context.quadraticCurveTo(width / 2, 100 + Math.min(80, deflection), width - 80, 100);
      context.stroke();
      context.fillStyle = '#d8c8ff';
      context.font = '700 16px Vazirmatn, Arial';
      context.fillText(`دهانه: ${span} m · بار: ${load} N`, 18, 28);
      context.fillText(`خمش تقریبی: ${deflection.toFixed(2)} mm`, 18, height - 24);
    };
    addRange(host, 'دهانه (m)', 2, 12, span, 0.5, value => { span = value; draw(); });
    addRange(host, 'بار (N)', 100, 5000, load, 100, value => { load = value; draw(); });
    draw();
    return;
  }
  if (kind === 'sorting') {
    const canvas = svgCanvas(host);
    let values = [8, 3, 6, 1, 9, 2, 7, 4];
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const max = Math.max(...values);
      values.forEach((value, index) => {
        const x = 24 + index * 68;
        const bar = value / max * 170;
        context.fillStyle = '#8b6cff';
        context.fillRect(x, height - 30 - bar, 40, bar);
        context.fillStyle = '#ffffff';
        context.font = '700 15px Arial';
        context.textAlign = 'center';
        context.fillText(String(value), x + 20, height - 10);
      });
      context.textAlign = 'left';
    };
    addButtons(host, ['یک مرحله مرتب‌سازی', 'بازنشانی'], label => {
      if (label === 'بازنشانی') values = [8, 3, 6, 1, 9, 2, 7, 4];
      else {
        for (let i = 0; i < values.length - 1; i++) {
          if (values[i] > values[i + 1]) {
            [values[i], values[i + 1]] = [values[i + 1], values[i]];
            break;
          }
        }
      }
      draw();
    });
    draw();
    return;
  }
  if (kind === 'bar' || kind === 'scatter' || kind === 'regression' || kind === 'correlation') {
    const canvas = svgCanvas(host);
    let dataset = 'A';
    const dataA = [12, 18, 9, 24, 16, 28, 14];
    const dataB = [8, 22, 14, 19, 25, 11, 30];
    let points = Array.from({ length: 14 }, (_, i) => ({ x: i + 1, y: 2.2 * i + 4 + (Math.random() - 0.5) * 9 }));
    let r = 0.6;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      const values = dataset === 'A' ? dataA : dataB;
      if (kind === 'bar') {
        const max = Math.max(...values);
        values.forEach((value, index) => {
          const x = 30 + index * 78;
          const bar = value / max * 170;
          context.fillStyle = '#8b6cff';
          context.fillRect(x, height - 30 - bar, 48, bar);
          context.fillStyle = '#d8c8ff';
          context.font = '700 12px Vazirmatn, Arial';
          context.fillText(String(value), x + 12, height - 12);
        });
      } else {
        const maxY = Math.max(...points.map(p => p.y));
        points.forEach(point => {
          const x = 30 + point.x / 15 * (width - 60);
          const y = height - 30 - point.y / maxY * (height - 60);
          context.fillStyle = '#8b6cff';
          context.beginPath();
          context.arc(x, y, 5, 0, Math.PI * 2);
          context.fill();
        });
        if (kind === 'regression') {
          context.strokeStyle = '#57d68b';
          context.lineWidth = 3;
          context.beginPath();
          context.moveTo(30, height - 30);
          context.lineTo(width - 30, height - 30 - maxY * (height - 60));
          context.stroke();
        }
        if (kind === 'correlation') {
          context.fillStyle = '#d8c8ff';
          context.font = '700 18px Vazirmatn, Arial';
          context.fillText(`ضریب همبستگی r = ${r.toFixed(2)}`, 20, 30);
        }
      }
    };
    if (kind === 'bar') {
      addSelect(host, 'مجموعه داده', [{ value: 'A', label: 'داده A' }, { value: 'B', label: 'داده B' }], value => { dataset = value; draw(); });
    }
    if (kind === 'scatter') {
      addButtons(host, ['افزودن نقطه'], () => {
        points.push({ x: points.length + 1, y: 3 + Math.random() * 22 });
        draw();
      });
    }
    if (kind === 'correlation') {
      addRange(host, 'ضریب r', -1, 1, r, 0.05, value => { r = value; draw(); });
    }
    draw();
    return;
  }
  if (kind === 'perceptron' || kind === 'classification' || kind === 'kmeans' || kind === 'genetic') {
    const canvas = svgCanvas(host);
    let step = 0;
    const draw = () => {
      const context = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      drawGrid(context, width, height);
      if (kind === 'perceptron') {
        const points = Array.from({ length: 18 }, (_, i) => ({ x: 20 + (i * 53) % (width - 40), y: 35 + (i * 37) % (height - 70), ok: i % 2 === 0 }));
        context.strokeStyle = '#57d68b';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(30, height - 40 - step * 4);
        context.lineTo(width - 30, 40 + step * 4);
        context.stroke();
        points.forEach(point => {
          context.fillStyle = point.ok ? '#57d68b' : '#ff6b7d';
          context.beginPath();
          context.arc(point.x, point.y, 7, 0, Math.PI * 2);
          context.fill();
        });
      } else if (kind === 'classification') {
        const values = [[8, 2], [1, 7], [9, 1], [2, 8]];
        values.forEach(([tp, fn], i) => {
          const x = 70 + (i % 2) * 160;
          const y = 70 + Math.floor(i / 2) * 90;
          context.fillStyle = '#1b2038';
          context.fillRect(x, y, 130, 65);
          context.strokeStyle = '#8b6cff';
          context.strokeRect(x, y, 130, 65);
          context.fillStyle = '#d8c8ff';
          context.font = '700 18px Arial';
          context.fillText(String(tp), x + 55, y + 35);
        });
        context.fillStyle = '#d8c8ff';
        context.font = '700 16px Vazirmatn, Arial';
        context.fillText('ماتریس درهم‌ریختگی: True/False', 20, 30);
      } else if (kind === 'kmeans') {
        const clusters = [[120, 100], [400, 110], [260, 190]];
        const colors = ['#8b6cff', '#57d68b', '#ff9f5a'];
        for (let i = 0; i < 32; i++) {
          const cluster = i % 3;
          const angle = i * 1.7;
          const radius = 18 + (i % 5) * 8;
          const x = clusters[cluster][0] + Math.cos(angle) * radius;
          const y = clusters[cluster][1] + Math.sin(angle) * radius;
          context.fillStyle = colors[cluster];
          context.beginPath();
          context.arc(x, y, 5, 0, Math.PI * 2);
          context.fill();
        }
        context.fillStyle = '#d8c8ff';
        context.font = '700 16px Vazirmatn, Arial';
        context.fillText('خوشه‌بندی K-Means با ۳ خوشه', 20, 30);
      } else {
        context.fillStyle = '#d8c8ff';
        context.font = '700 18px Vazirmatn, Arial';
        context.fillText(`نسل ${step} · بهترین برازش: ${(0.4 + step * 0.08).toFixed(2)}`, 20, 36);
        context.fillStyle = '#8b6cff';
        context.fillRect(30, height - 50, Math.min(width - 60, 60 + step * 28), 20);
      }
    };
    addButtons(host, ['یک مرحله آموزش'], () => { step = Math.min(12, step + 1); draw(); });
    draw();
    return;
  }
  if (kind === 'scientists' || kind === 'timeline' || kind === 'formulas' || kind === 'glossary') {
    const wrap = document.createElement('div');
    wrap.className = 'tower-article';
    const items = kind === 'scientists'
      ? [['خیام', 'ریاضیات و تقویم'], ['ابن‌سینا', 'پزشکی و فلسفه'], ['نیوتن', 'گرانش و حرکت'], ['اینشتین', 'نسبیت'], ['مریم میرزاخانی', 'هندسه و ریاضیات']]
      : kind === 'timeline'
        ? [['۱۵۰۰', 'انقلاب علمی'], ['۱۹۰۵', 'نسبیت خاص'], ['۱۹۵۳', 'ساختار DNA'], ['۱۹۶۹', 'فرود ماه'], ['۲۰۲۶', 'TIA LAB در TIA CITY']]
        : kind === 'formulas'
          ? [['F = ma', 'قانون دوم نیوتن'], ['E = mc²', 'هم‌ارزی جرم و انرژی'], ['V = IR', 'قانون اهم'], ['pH = -log[H⁺]', 'اسید و باز'], ['A = πr²', 'مساحت دایره']]
          : [['اتم', 'کوچک‌ترین واحد ماده'], ['سلول', 'واحد بنیادی زندگی'], ['مدار', 'مسیر گردش جسم'], ['الگوریتم', 'مراحل حل مسئله'], ['داده', 'اطلاعات خام']];
    let search = '';
    const render = () => {
      wrap.innerHTML = `<input class="tower-search" placeholder="جست‌وجو..." value="${search}">` + items.filter(item => !search || item[0].includes(search) || item[1].includes(search)).map(item => `<div class="tower-article-row"><b>${item[0]}</b><span>${item[1]}</span></div>`).join('');
      wrap.querySelector('input').addEventListener('input', event => { search = event.target.value; render(); });
    };
    host.appendChild(wrap);
    render();
    return;
  }
  // Fallback: an honest readable summary, never an empty room.
  host.innerHTML = `<div class="tower-article"><p>${lab.desc}</p><p class="tower-note">این ایستگاه بخشی از آزمایشگاه ${lab.section} در TIA LAB است.</p></div>`;
}
