import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { createAtmosphereFx } from './atmosphere-fx.js';
import { createGpuRain } from './gpu-rain.js';
import { createSky } from './sky-shader.js';
import { puddleSky } from './wet-shader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildCity } from './world.js';
import { FirstPersonPlayer } from './player.js';
import { CityLife, setVehiclesWet } from './life.js';
import { TIALabTower } from './tower.js';
import { MissionGivers } from './mission-givers.js';
import { Dialog } from './dialog.js';
import { createGfx } from './gfx/index.js';
import { createFeatures } from './features/index.js';

const SETTINGS_KEY = 'tia-city-settings-v1';
const KEYMAP_KEY = 'tia-city-keys-v1';
const DEFAULT_KEYMAP = { interact: 'KeyE', vehicle: 'KeyF', map: 'KeyM', horn: 'KeyQ', radio: 'KeyR' };
const keymap = { ...DEFAULT_KEYMAP };
try {
  const savedKeymap = JSON.parse(localStorage.getItem(KEYMAP_KEY) || 'null');
  if (savedKeymap && typeof savedKeymap === 'object') {
    for (const key of Object.keys(DEFAULT_KEYMAP)) {
      if (typeof savedKeymap[key] === 'string') keymap[key] = savedKeymap[key];
    }
  }
} catch {}
function saveKeymap() { try { localStorage.setItem(KEYMAP_KEY, JSON.stringify(keymap)); } catch {} }
let listeningKey = null;
const KEYMAP_ACTIONS = [['interact', 'تعامل'], ['vehicle', 'ورود / خروج خودرو'], ['map', 'نقشه'], ['horn', 'بوق'], ['radio', 'رادیو']];
function keyLabel(code) {
  if (!code) return '—';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '◄').replace(/Left$/, '').replace(/Right$/, '');
}
function updateKeymapUi() {
  const list = document.querySelector('#keymapList');
  if (!list) return;
  for (const button of list.querySelectorAll('button[data-key-action]')) {
    const action = button.dataset.keyAction;
    button.textContent = listeningKey === action ? 'کلید جدید را بزن...' : keyLabel(keymap[action]);
    button.classList.toggle('active', listeningKey === action);
  }
}
function initKeymapUi() {
  const list = document.querySelector('#keymapList');
  if (!list) return;
  list.innerHTML = KEYMAP_ACTIONS.map(([action, label]) =>
    '<div class="setting-row"><label>' + label + '</label><button type="button" data-key-action="' + action + '" style="min-width:64px"></button></div>'
  ).join('');
  list.querySelectorAll('button[data-key-action]').forEach(button => {
    button.addEventListener('click', () => {
      listeningKey = listeningKey === button.dataset.keyAction ? null : button.dataset.keyAction;
      updateKeymapUi();
    });
  });
  updateKeymapUi();
}
const TIME_PRESETS = [
  { hours: 7.5, label: 'صبح' },
  { hours: 12.5, label: 'ظهر' },
  { hours: 18.5, label: 'غروب' },
  { hours: 22.5, label: 'شب' }
];
const WEATHER_MODES = ['clear', 'cloudy', 'rain', 'fog', 'snow'];
const WEATHER_LABELS = { clear: 'آفتابی', cloudy: 'ابری', rain: 'بارانی', fog: 'مه‌آلود', snow: 'برفی' };
const WEATHER_ICONS = { clear: '☀', cloudy: '⛅', rain: '☂', fog: '≋', snow: '❄' };
const QUALITY_PRESETS = [
  { label: 'اقتصادی', pixelRatio: 0.75, shadows: false, shadowSize: 512, shadowArea: 45, far: 320, fogScale: 0.74, post: false, traffic: 0.26, peds: 0.15, rain: 900, anisotropy: 2 },
  { label: 'متعادل', pixelRatio: 1.0, shadows: true, shadowSize: 2048, shadowArea: 36, far: 520, fogScale: 0.74, post: false, traffic: 0.93, peds: 1.0, rain: 1600, anisotropy: 4 },
  { label: 'فوق‌العاده', pixelRatio: 1.5, shadows: true, shadowSize: 4096, shadowArea: 44, far: 800, fogScale: 0.76, post: true, traffic: 1.0, peds: 1.0, rain: 2800, anisotropy: 8 },
  { label: 'حداکثر', pixelRatio: 2.0, shadows: true, shadowSize: 4096, shadowArea: 48, far: 1000, fogScale: 0.78, post: true, traffic: 1.0, peds: 1.0, rain: 3600, anisotropy: 16 }
];

function clamp01(value) { return Math.min(1, Math.max(0, value)); }
function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// ---------- Renderer & scene ----------
const canvasHost = document.querySelector('#game');
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc6d8ea, 110, 420);
const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.08, 1000);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Shadows are re-rendered on demand (player move / sun turn / interval), not every frame.
renderer.shadowMap.autoUpdate = false;
const shadowTracker = { x: Infinity, z: Infinity, dx: Infinity, dz: Infinity, timer: 0 };
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
canvasHost.prepend(renderer.domElement);

function detectDefaultQuality() {
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || '') : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 0;
    if (/intel.*(hd|uhd) graphics|mali|adreno|apple gpu/i.test(name)) return 1;
  } catch {}
  return 1;
}

// ---------- Sky, sun, lighting ----------
const sky = createSky();
scene.add(sky);

const sunDirection = new THREE.Vector3(0.4, 0.7, 0.3);
const moonDirection = new THREE.Vector3(-0.35, 0.72, -0.45).normalize();

function skyParams(hour) {
  const dayProgress = (hour - 6) / 13.5;
  const elevation = 62 * Math.sin(dayProgress * Math.PI);
  const azimuth = 90 + dayProgress * 180;
  const theta = THREE.MathUtils.degToRad(90 - elevation);
  const phi = THREE.MathUtils.degToRad(azimuth);
  sunDirection.setFromSphericalCoords(1, theta, phi);
  const dayAmount = smoothstep(-4, 10, elevation);
  const golden = clamp01(1 - Math.abs(elevation - 8) / 20) * (elevation > -6 ? 1 : 0);
  const nightAmount = 1 - smoothstep(-6, 4, elevation);
  const morning = clamp01(1 - Math.abs(hour - 8) / 2.2) * (elevation > 0 ? 1 : 0);
  return { elevation, azimuth, dayAmount, golden, nightAmount, morning };
}

const envPresets = [
  { name: 'morning', elevation: 21, azimuth: 110, turbidity: 6, rayleigh: 2.4, mie: 0.006, mieG: 0.82 },
  { name: 'day', elevation: 60, azimuth: 180, turbidity: 4.2, rayleigh: 1.5, mie: 0.004, mieG: 0.8 },
  { name: 'sunset', elevation: 7, azimuth: 262, turbidity: 9, rayleigh: 3.2, mie: 0.009, mieG: 0.86 },
  { name: 'night', elevation: -28, azimuth: 210, turbidity: 1.2, rayleigh: 0.25, mie: 0.002, mieG: 0.7 }
];
const envMaps = [];
let envMapsBuilt = false;

function buildEnvMaps() {
  if (envMapsBuilt) return;
  envMapsBuilt = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  for (const preset of envPresets) {
    const envSky = new Sky();
    envSky.scale.setScalar(200);
    envSky.material.uniforms.turbidity.value = preset.turbidity;
    envSky.material.uniforms.rayleigh.value = preset.rayleigh;
    envSky.material.uniforms.mieCoefficient.value = preset.mie;
    envSky.material.uniforms.mieDirectionalG.value = preset.mieG;
    envSky.material.uniforms.sunPosition.value.setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - preset.elevation),
      THREE.MathUtils.degToRad(preset.azimuth)
    );
    const envScene = new THREE.Scene();
    envScene.add(envSky);
    const texture = pmrem.fromScene(envScene, 0.04, 0.1, 400).texture;
    envMaps.push(texture);
    envSky.material.dispose();
    envSky.geometry.dispose();
  }
  pmrem.dispose();
  scene.environment = envMaps[1];
}

function envIndexForHour(hour) {
  if (hour >= 5 && hour < 10) return 0;
  if (hour >= 10 && hour < 16) return 1;
  if (hour >= 16 && hour < 20) return 2;
  return 3;
}

const hemisphere = new THREE.HemisphereLight(0xcfe2ff, 0x6b6558, 0.75);
scene.add(hemisphere);
const sun = new THREE.DirectionalLight(0xfff1dc, 3.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.016;
sun.shadow.radius = 2;
scene.add(sun);
scene.add(sun.target);

const carSpot = new THREE.SpotLight(0xfff0cf, 0, 55, 0.52, 0.6, 1.5);
carSpot.visible = false;
scene.add(carSpot);
scene.add(carSpot.target);

// Stars for the night sky.
const starGeometry = new THREE.BufferGeometry();
{
  const positions = new Float32Array(520 * 3);
  for (let i = 0; i < 520; i++) {
    const theta = Math.random() * Math.PI * 2;
    const elevation = 0.12 + Math.random() * 1.4;
    const radius = 600;
    positions[i * 3] = Math.cos(theta) * Math.cos(elevation) * radius;
    positions[i * 3 + 1] = Math.sin(elevation) * radius;
    positions[i * 3 + 2] = Math.sin(theta) * Math.cos(elevation) * radius;
  }
  starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
}
const starMaterial = new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
const stars = new THREE.Points(starGeometry, starMaterial);
stars.name = 'stars';
stars.frustumCulled = false;
scene.add(stars);

// Drifting cloud layer.
function makeCloudTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const radius = 24 + Math.random() * 70;
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    const alpha = 0.16 + Math.random() * 0.2;
    gradient.addColorStop(0, 'rgba(255,255,255,' + alpha + ')');
    gradient.addColorStop(0.55, 'rgba(240,246,255,' + (alpha * 0.55) + ')');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const cloudTexture = makeCloudTexture();
const cloudMaterial = new THREE.MeshBasicMaterial({
  map: cloudTexture, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, fog: false, color: 0xffffff
});
const clouds = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), cloudMaterial);
clouds.rotation.x = Math.PI / 2;
clouds.position.y = 210;
clouds.renderOrder = -1;
scene.add(clouds);

// ---------- City, player, life ----------
scene.environmentIntensity = 0.5;
const city = buildCity(scene);
const atmosphereFx = createAtmosphereFx(scene, { vents: city.manholeSpots });
const tower = new TIALabTower(scene, city.colliders, {
  onToast: message => { if (message) showToast(message); updateBottomHint(); },
  onInteriorChange: enabled => {
    cityInteriorMode = Boolean(enabled);
    city.setTowerInteriorMode(cityInteriorMode);
  }
});
const missionGivers = new MissionGivers(scene);
const treeAssetsReady = city.loadRealTrees();
const player = new FirstPersonPlayer(camera, city.colliders);
const life = new CityLife(scene, city.colliders);
const gfx = createGfx({ scene, camera, city });
const features = createFeatures({ scene, player, city, life, toast: (message) => showToast(message) });
let missionsCompleteShown = false;
function maybeAnnounceMissionsComplete() {
  if (missionsCompleteShown) return;
  const done = Number(features.game.save.get('mission', 0)) || 0;
  if (done < 8) return;
  missionsCompleteShown = true;
  showToast('همه ماموریت‌ها تمام شد 🏆');
  const banner = document.createElement('div');
  banner.id = 'missionsCompleteBanner';
  banner.textContent = 'همه ماموریت‌ها تمام شد 🏆';
  banner.style.cssText = 'position:fixed;top:96px;left:24px;width:240px;padding:12px 14px;border-radius:14px;background:#101923cc;color:#fff;font-size:12px;border:1px solid #ffffff1f;pointer-events:none;z-index:5;';
  (document.querySelector('#hud') || document.body).appendChild(banner);
}
features.game.on('mission:done', maybeAnnounceMissionsComplete);
features.ready.then(maybeAnnounceMissionsComplete);
const pedestrianAssetsReady = life.peopleReady;
let cityInteriorMode = false;
const shopInteriors = [
  { id: 'shop-a', doorOut: { x: -35, z: -37 }, inside: { x: -35, z: -35 }, doorIn: { x: -35, z: -37 }, bounds: { minX: -37, maxX: -33, minZ: -37, maxZ: -33 } },
  { id: 'shop-b', doorOut: { x: 35, z: -37 }, inside: { x: 35, z: -35 }, doorIn: { x: 35, z: -37 }, bounds: { minX: 33, maxX: 37, minZ: -37, maxZ: -33 } }
];
const cityExtras = [];
for (const shop of shopInteriors) {
  const { minX, maxX, minZ, maxZ } = shop.bounds;
  const h = 3;
  city.colliders.push(
    { minX: minX - 0.2, maxX: minX + 0.2, minZ, maxZ, type: 'building' },
    { minX: maxX - 0.2, maxX: maxX + 0.2, minZ, maxZ, type: 'building' },
    { minX, maxX, minZ: minZ - 0.2, maxZ: minZ + 0.2, type: 'building' },
    { minX, maxX, minZ: maxZ - 0.2, maxZ: maxZ + 0.2, type: 'building' }
  );
  const wallColor = 0x9b8d7c;
  const addBox = (sx, sy, sz, x, y, z, color, cast = true) => cityExtras.push({ sx, sy, sz, x, y, z, color, cast });
  addBox(maxX - minX, 0.06, maxZ - minZ, (minX + maxX) / 2, 0.05, (minZ + maxZ) / 2, 0x6f6156, false);
  addBox(0.2, h, maxZ - minZ, minX, h / 2, (minZ + maxZ) / 2, wallColor);
  addBox(0.2, h, maxZ - minZ, maxX, h / 2, (minZ + maxZ) / 2, wallColor);
  addBox(maxX - minX, h, 0.2, (minX + maxX) / 2, h / 2, maxZ, wallColor);
  const doorHalf = 0.75;
  const doorX = (minX + maxX) / 2;
  const leftLen = Math.max(0.1, doorX - doorHalf - minX);
  const rightLen = Math.max(0.1, maxX - (doorX + doorHalf));
  addBox(leftLen, h, 0.2, minX + leftLen / 2, h / 2, minZ, wallColor);
  addBox(rightLen, h, 0.2, maxX - rightLen / 2, h / 2, minZ, wallColor);
  addBox(1.4, 0.9, 0.6, maxX - 1.1, 0.48, maxZ - 1.0, 0x5b4636);
}
player.setStaticColliders(city.colliders);

// Rain particle system around the player.
const MAX_RAIN = 3600;
let rainPoints = null;
{
  const positions = new Float32Array(MAX_RAIN * 3);
  for (let i = 0; i < MAX_RAIN; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 76;
    positions[i * 3 + 1] = Math.random() * 38;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 76;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const streakCanvas = document.createElement('canvas');
  streakCanvas.width = 16;
  streakCanvas.height = 64;
  const streakContext = streakCanvas.getContext('2d');
  const streakGradient = streakContext.createLinearGradient(0, 0, 0, 64);
  streakGradient.addColorStop(0, 'rgba(220,236,250,0)');
  streakGradient.addColorStop(0.45, 'rgba(220,236,250,.85)');
  streakGradient.addColorStop(1, 'rgba(220,236,250,0)');
  streakContext.fillStyle = streakGradient;
  streakContext.fillRect(6, 0, 4, 64);
  const streakTexture = new THREE.CanvasTexture(streakCanvas);
  const material = new THREE.PointsMaterial({ color: 0xd7e8f7, map: streakTexture, size: 0.55, transparent: true, opacity: 0.84, depthWrite: false, fog: true, alphaTest: 0.02 });
  rainPoints = new THREE.Points(geometry, material);
  rainPoints.name = 'rain';
  rainPoints.frustumCulled = false;
  rainPoints.visible = false;
  scene.add(rainPoints);
}

let snowPoints = null;
{
  const positions = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 76;
    positions[i * 3 + 1] = Math.random() * 38;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 76;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.85, depthWrite: false, fog: true });
  snowPoints = new THREE.Points(geometry, material);
  snowPoints.name = 'snow';
  snowPoints.frustumCulled = false;
  snowPoints.visible = false;
  scene.add(snowPoints);
}

// ---------- State ----------
const settings = {
  quality: detectDefaultQuality(),
  sound: true,
  volume: 0.8,
  sensitivity: 1,
  autoTime: false
};
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
  if (saved && typeof saved === 'object') {
    if (Number.isInteger(saved.quality) && saved.quality >= 0 && saved.quality < QUALITY_PRESETS.length) settings.quality = saved.quality;
    if (typeof saved.sound === 'boolean') settings.sound = saved.sound;
    if (typeof saved.volume === 'number') settings.volume = Math.min(1, Math.max(0, saved.volume));
    if (typeof saved.sensitivity === 'number') settings.sensitivity = Math.min(2.5, Math.max(0.3, saved.sensitivity));
    if (typeof saved.autoTime === 'boolean') settings.autoTime = saved.autoTime;
  }
} catch {}
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {}
}

const state = {
  hasStarted: false,
  paused: false,
  settingsOpen: false,
  settingsFromStart: false,
  locked: false,
  fallbackMode: false,
  dragging: false,
  timeHours: 7.5,
  autoTime: settings.autoTime,
  weather: 'clear',
  night: false,
  towerOpen: false,
  dialogOpen: false,
  shopInterior: null,
  mapOpen: false,
  qualityIndex: settings.quality,
  showHud: false
};
let elapsed = 0;
let lastFrame = performance.now();
const dialog = new Dialog();

const mapScreen = document.createElement('div');
mapScreen.id = 'mapScreen';
mapScreen.style.cssText = 'position:fixed;inset:0;z-index:40;background:rgba(8,12,20,.88);display:none;align-items:center;justify-content:center;';
const mapCanvas = document.createElement('canvas');
mapCanvas.width = Math.min(520, innerWidth - 40);
mapCanvas.height = mapCanvas.width;
mapCanvas.style.cssText = 'border:1px solid #8b6cff;border-radius:8px;background:#0b1220;';
mapScreen.appendChild(mapCanvas);
document.body.appendChild(mapScreen);

function toggleMap() {
  state.mapOpen = !state.mapOpen;
  mapScreen.style.display = state.mapOpen ? 'flex' : 'none';
  if (state.mapOpen) drawMap();
}

function drawMap() {
  const ctx = mapCanvas.getContext('2d');
  const w = mapCanvas.width, h = mapCanvas.height;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, w, h);
  const scale = w / 420;
  const toX = (x) => (x + 210) * scale;
  const toY = (z) => (z + 210) * scale;
  ctx.strokeStyle = '#3a4252';
  ctx.lineWidth = 12 * scale;
  for (const line of [-140, -70, 0, 70, 140]) {
    ctx.beginPath();
    ctx.moveTo(toX(line), 0);
    ctx.lineTo(toX(line), h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, toY(line));
    ctx.lineTo(w, toY(line));
    ctx.stroke();
  }
  const pos = player.isDriving ? player.inVehicle.group.position : player.position;
  ctx.fillStyle = '#37ff86';
  ctx.beginPath();
  ctx.arc(toX(pos.x), toY(pos.z), 6, 0, Math.PI * 2);
  ctx.fill();
  const target = (window.TIA_CITY_TEST?.features?.game?.shared?.target) || (features?.game?.shared?.target);
  if (target && Number.isFinite(target.x)) {
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath();
    ctx.arc(toX(target.x), toY(target.z), 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e6e6e6';
  ctx.font = '12px sans-serif';
  ctx.fillText('نقشه شهر', 8, 16);
}
dialog.onOpen = () => {
  state.dialogOpen = true;
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  state.locked = state.fallbackMode;
  updateBottomHint();
  refreshKeyIndicators();
};
dialog.onClose = () => {
  state.dialogOpen = false;
  updateBottomHint();
  refreshKeyIndicators();
  if (state.hasStarted && !state.paused && !state.settingsOpen && !state.towerOpen) requestPointerLock();
};
const keys = new Set();
const gpKeys = new Set();
const gpPrev = { interact: false, vehicle: false, map: false };
let composer = null;
let smaaPass = null;
let ssaoPass = null;
let bloomPass = null;
let lastEnvIndex = -1;
let lastHudUpdate = 0;

// ---------- Audio ----------
class AudioSystem {
  constructor() {
    this.context = null;
    this.master = null;
    this.nodes = null;
    this.started = false;
    this.noiseBuffer = null;
    this.stepTimer = 0;
    this.brakeCooldown = 0;
    this.soundOn = settings.sound;
    this.volume = settings.volume;
    this.trafficGainTarget = 0;
    this.engine = null;
    this.radio = null;
    this.music = null;
    this.radioOn = false;
  }

  ensure() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    if (!this.context) {
      try {
        this.context = new AudioContextClass();
        this.master = this.context.createGain();
        this.master.gain.value = this.soundOn ? this.volume : 0;
        this.master.connect(this.context.destination);
        const length = this.context.sampleRate * 2;
        this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
        this.buildAmbience();
        this.buildMusic();
        this.started = true;
      } catch (error) {
        console.warn('Audio could not be started:', error);
        this.context = null;
        return false;
      }
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    return true;
  }

  noiseLoop(filterType, frequency, q) {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = this.context.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    return { source, filter, gain };
  }

  buildAmbience() {
    this.nodes = {
      city: this.noiseLoop('lowpass', 260, 0.6),
      wind: this.noiseLoop('bandpass', 520, 0.9),
      rain: this.noiseLoop('highpass', 1600, 0.7),
      traffic: this.noiseLoop('lowpass', 190, 0.8)
    };
  }

  setEnabled(on) {
    this.soundOn = on;
    settings.sound = on;
    saveSettings();
    if (on) this.ensure();
    if (this.master) this.master.gain.setTargetAtTime(on ? this.volume : 0, this.context.currentTime, 0.08);
    if (this.music) this.music.gain.gain.setTargetAtTime(on ? this.volume * 0.03 : 0, this.context.currentTime, 0.08);
    updateSoundButton();
  }

  setVolume(volume) {
    this.volume = Math.min(1, Math.max(0, volume));
    settings.volume = this.volume;
    saveSettings();
    if (this.master) this.master.gain.setTargetAtTime(this.soundOn ? this.volume : 0, this.context.currentTime, 0.05);
    if (this.music) this.music.gain.gain.setTargetAtTime(this.soundOn ? this.volume * 0.03 : 0, this.context.currentTime, 0.05);
  }

  uiClick() {
    if (!this.soundOn || !this.ensure()) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.05);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  footstep(running, surface = 'asphalt') {
    if (!this.soundOn || !this.context || !this.noiseBuffer) return;
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.playbackRate.value = 0.8 + Math.random() * 0.5;
    const surfaceFreq = surface === 'grass' ? 260 : surface === 'indoor' ? 420 : running ? 520 : 380;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = running ? surfaceFreq + 80 : surfaceFreq;
    const gain = this.context.createGain();
    const peak = running ? 0.085 : 0.055;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now, Math.random() * 1.3, 0.2);
  }

  brake() {
    if (!this.soundOn || !this.context || this.brakeCooldown > 0) return;
    this.brakeCooldown = 0.7;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1420, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.32);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.025, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  startEngine() {
    if (this.engine || !this.context) return;
    const osc = this.context.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 46;
    const overtone = this.context.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.value = 92;
    const overtoneGain = this.context.createGain();
    overtoneGain.gain.value = 0.18;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    filter.Q.value = 0.8;
    const gain = this.context.createGain();
    gain.gain.value = 0;
    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start();
    overtone.start();
    this.engine = { osc, overtone, filter, gain };
  }

  stopEngine() {
    if (!this.engine) return;
    const now = this.context.currentTime;
    this.engine.gain.gain.setTargetAtTime(0, now, 0.05);
    const engine = this.engine;
    this.engine = null;
    setTimeout(() => {
      try { engine.osc.stop(); engine.overtone.stop(); } catch {}
      try { engine.osc.disconnect(); engine.overtone.disconnect(); engine.gain.disconnect(); engine.filter.disconnect(); } catch {}
    }, 200);
  }

  horn() {
    if (!this.soundOn || !this.ensure()) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.18);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  toggleRadio() {
    if (!this.soundOn || !this.ensure()) return this.radioOn;
    if (this.radio) {
      const now = this.context.currentTime;
      this.radio.gain.gain.setTargetAtTime(0, now, 0.08);
      const radio = this.radio;
      this.radio = null;
      this.radioOn = false;
      setTimeout(() => { try { radio.osc.stop(); radio.osc.disconnect(); radio.gain.disconnect(); } catch {} }, 200);
      return false;
    }
    const osc = this.context.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 220;
    const lfo = this.context.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.25;
    const lfoGain = this.context.createGain();
    lfoGain.gain.value = 40;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 1.2;
    const gain = this.context.createGain();
    gain.gain.value = 0.05;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start();
    lfo.start();
    this.radio = { osc, lfo, filter, gain };
    this.radioOn = true;
    return true;
  }

  buildMusic() {
    if (!this.context) return;
    const gain = this.context.createGain();
    gain.gain.value = this.soundOn ? this.volume * 0.03 : 0;
    const osc1 = this.context.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 196;
    const osc2 = this.context.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 294;
    const osc3 = this.context.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.value = 392;
    osc1.connect(gain);
    osc2.connect(gain);
    osc3.connect(gain);
    gain.connect(this.master);
    osc1.start();
    osc2.start();
    osc3.start();
    this.music = { osc1, osc2, osc3, gain };
  }

  update(delta, context) {
    if (this.brakeCooldown > 0) this.brakeCooldown -= delta;
    if (!this.context || !this.nodes) return;
    const now = this.context.currentTime;
    const { paused, weather, night, playerSpeed, driving, throttle } = context;
    const calm = paused ? 0.35 : 1;
    this.nodes.city.gain.gain.setTargetAtTime(0.035 * calm, now, 0.4);
    this.nodes.wind.gain.gain.setTargetAtTime((0.012 + playerSpeed * 0.0035 + (weather === 'rain' ? 0.02 : 0)) * calm, now, 0.4);
    this.nodes.rain.gain.gain.setTargetAtTime(weather === 'rain' && !paused ? 0.075 : 0, now, 0.6);
    this.nodes.traffic.gain.gain.setTargetAtTime((this.trafficGainTarget * (night ? 0.6 : 1) * 0.07) * calm, now, 0.5);

    if (this.engine) {
      const vehicle = player.inVehicle;
      const speed = vehicle ? Math.abs(vehicle.driveSpeed) : 0;
      const gearBand = speed % 9;
      const frequency = 42 + gearBand * 5.2 + speed * 0.9;
      this.engine.osc.frequency.setTargetAtTime(frequency, now, 0.08);
      this.engine.overtone.frequency.setTargetAtTime(frequency * 2.02, now, 0.1);
      this.engine.filter.frequency.setTargetAtTime(180 + speed * 22 + (throttle ? 130 : 0), now, 0.12);
      const gain = driving && !paused && this.soundOn ? 0.018 + Math.min(speed / 26, 1) * 0.05 + (throttle ? 0.012 : 0) : 0;
      this.engine.gain.gain.setTargetAtTime(gain, now, 0.1);
    }
    void playerSpeed;
  }
}
const audio = new AudioSystem();

function updateSoundButton() {
  const button = document.querySelector('#soundButton');
  if (!button) return;
  button.style.background = settings.sound ? '#8b6cff' : '';
  button.textContent = settings.sound ? '♫' : '♪';
  button.title = settings.sound ? 'صدای محیط: روشن' : 'صدای محیط: خاموش';
}

const treeForward = new THREE.Vector3();
function updateTreeLod(force = false) {
  camera.getWorldDirection(treeForward);
  const len = Math.hypot(treeForward.x, treeForward.z) || 1;
  const radius = Math.min(QUALITY_PRESETS[state.qualityIndex].far * 0.6, 300);
  city.updateTreeLOD(camera.position.x, camera.position.z, treeForward.x / len, treeForward.z / len, radius, force);
}

// ---------- Quality ----------
// Screen-space light shafts (GLSL): radial blur of the bright sky/sun pixels towards the sun.
const GOD_RAY_SHADER = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uIntensity: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uSun;
    uniform float uIntensity;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uIntensity < 0.001) { gl_FragColor = base; return; }
      vec2 delta = (uSun - vUv) / 28.0 * 0.92;
      vec2 uv = vUv;
      float illum = 0.0;
      float decay = 1.0;
      for (int i = 0; i < 28; i++) {
        uv += delta;
        vec3 c = texture2D(tDiffuse, clamp(uv, 0.002, 0.998)).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        illum += smoothstep(0.7, 1.3, l) * decay;
        decay *= 0.955;
      }
      float falloff = 1.0 - smoothstep(0.2, 1.1, distance(vUv, uSun));
      gl_FragColor = vec4(base.rgb + vec3(1.0, 0.82, 0.58) * illum / 28.0 * uIntensity * falloff, base.a);
    }`
};
// Final lens grade (after tone mapping): soft vignette, edge chromatic aberration, light film grain.
const LENS_SHADER = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uClock: { value: 0 }, uRain: { value: 0 },
    uSun: { value: new THREE.Vector2(0.5, 0.5) }, uFlare: { value: 0 }, uGolden: { value: 0 }, uNight: { value: 0 }, uAspect: { value: 1.7 }, uGrade: { value: 0 }, uBlur: { value: 0 }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uClock, uRain, uFlare, uGolden, uNight, uAspect, uGrade, uBlur; uniform vec2 uSun; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + 17.31)); }
    // Rain drops on the lens: each grid cell may hold a drop that appears, refracts the image and fades.
    vec2 lensDrops(vec2 uv){
      vec2 grid = vec2(uAspect * 7.0, 7.0);
      vec2 g = uv * grid; vec2 id = floor(g); vec2 f = fract(g);
      vec2 r = hash2(id); float life = fract(uClock * 0.045 + hash(id + 3.7));
      float alive = step(r.x, uRain * 0.45) * smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.55, life);
      vec2 centre = 0.25 + 0.5 * hash2(id + 9.1);
      vec2 d = f - centre; d.y *= 1.25;
      float m = smoothstep(0.17, 0.05, length(d)) * alive;
      return d * m * 0.9 / grid;
    }
    void main(){
      vec2 uv = vUv;
      if (uRain > 0.01) uv -= lensDrops(uv);
      vec2 c = uv - 0.5; float r2 = dot(c, c);
      vec2 off = c * r2 * 0.012;
      vec3 col = vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b);
      // Speed blur: radial smear toward the screen edges while driving fast.
      if (uBlur > 0.02) {
        vec3 acc = col;
        for (int i = 1; i <= 5; i++) acc += texture2D(tDiffuse, uv - c * uBlur * 0.05 * float(i)).rgb;
        col = acc / 6.0;
      }
      // Sun flare: ghosts along the axis through the screen centre, only while the sun itself is visible.
      if (uFlare > 0.001) {
        vec3 sunSample = texture2D(tDiffuse, clamp(uSun, 0.02, 0.98)).rgb;
        float vis = smoothstep(0.55, 0.9, dot(sunSample, vec3(0.333))) * uFlare;
        vec2 axis = vec2(0.5) - uSun;
        vec3 flare = vec3(0.0);
        for (int i = 1; i <= 4; i++) {
          vec2 p = uSun + axis * (float(i) * 0.55);
          vec2 q = (uv - p) * vec2(uAspect, 1.0);
          float ring = smoothstep(0.045 * float(i), 0.0, abs(length(q) - 0.06 * float(i))) * 0.35;
          float disc = smoothstep(0.03 * float(i), 0.0, length(q)) * 0.25;
          flare += (ring + disc) * mix(vec3(1.0, 0.75, 0.5), vec3(0.6, 0.8, 1.0), float(i) * 0.25);
        }
        col += flare * vis * 0.5;
      }
      // Time-of-day split tone: warm highlights at golden hour, cool shadows at night.
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      // Gentle cinematic balance: warm highlights, slightly cool shadows (kept subtle so the city stays natural).
      col = mix(col, col * vec3(1.04, 1.0, 0.94), smoothstep(0.45, 0.95, luma) * 0.35);
      col = mix(col, col * vec3(0.95, 1.0, 1.06), (1.0 - smoothstep(0.0, 0.35, luma)) * 0.3);
      col = mix(col, col * vec3(1.07, 1.0, 0.9), uGolden * 0.6 * smoothstep(0.2, 0.8, luma));
      col = mix(col, col * vec3(0.93, 0.98, 1.08), uNight * 0.5);
      // Photo looks: 1 cinematic (teal/orange), 2 noir, 3 vivid.
      float lk = dot(col, vec3(0.299, 0.587, 0.114));
      if (uGrade > 0.5 && uGrade < 1.5) {
        col = mix(col, col * vec3(1.12, 1.0, 0.86), smoothstep(0.35, 0.9, lk));
        col = mix(col, col * vec3(0.82, 1.0, 1.15), 1.0 - smoothstep(0.1, 0.5, lk));
        col = (col - 0.5) * 1.12 + 0.5;
      } else if (uGrade > 1.5 && uGrade < 2.5) {
        col = vec3((lk - 0.5) * 1.25 + 0.5);
      } else if (uGrade > 2.5) {
        col = mix(vec3(lk), col, 1.4);
      }
      col *= 1.0 - smoothstep(0.18, 0.62, r2) * 0.28;
      col += (hash(uv * 1024.0 + uTime) - 0.5) * 0.018;
      gl_FragColor = vec4(col, 1.0);
    }`
};
let lensPass = null;
let photoLook = 0; // P cycles: 0 normal, 1 cinematic, 2 noir, 3 vivid
let godRayPass = null;
const godRayVector = new THREE.Vector3();
const godRayForward = new THREE.Vector3();
function updateGodRays() {
  if (lensPass) {
    const lens = lensPass.uniforms;
    lens.uTime.value = window.__TIA_CAPTURE_MODE ? 0 : (performance.now() % 1000) / 1000;
    lens.uClock.value = window.__TIA_CAPTURE_MODE ? 0 : performance.now() / 1000;
    lens.uRain.value = state.weather === 'rain' ? 1 : 0;
    lens.uAspect.value = innerWidth / Math.max(1, innerHeight);
    lens.uGolden.value = sky.material.uniforms.uGolden.value;
    lens.uNight.value = state.night ? 1 : 0;
    lens.uGrade.value = photoLook;
    const drivingSpeed = player.inVehicle ? Math.abs(player.inVehicle.driveSpeed) : 0;
    lens.uBlur.value = window.__TIA_CAPTURE_MODE ? 0 : Math.max(0, Math.min(1, (drivingSpeed - 12) / 18));
  }
  if (!godRayPass) return;
  const uniforms = sky.material.uniforms;
  godRayVector.copy(uniforms.uSunDir.value).normalize();
  camera.getWorldDirection(godRayForward);
  const facing = godRayVector.dot(godRayForward);
  const clear = state.weather === 'clear' ? 1 : state.weather === 'cloudy' ? 0.3 : 0.08;
  godRayVector.multiplyScalar(500).add(camera.position).project(camera);
  godRayPass.uniforms.uSun.value.set(godRayVector.x * 0.5 + 0.5, godRayVector.y * 0.5 + 0.5);
  const daylight = uniforms.uSunDir.value.y > 0.0 && !state.night ? 1 : 0;
  if (lensPass) {
    lensPass.uniforms.uSun.value.set(godRayVector.x * 0.5 + 0.5, godRayVector.y * 0.5 + 0.5);
    lensPass.uniforms.uFlare.value = facing > 0.3 && state.weather === 'clear' && !state.night && uniforms.uSunDir.value.y > 0 ? Math.min(1, (facing - 0.3) * 2) : 0;
  }
  godRayPass.uniforms.uIntensity.value = facing > 0.1 ? clear * daylight * (0.25 + uniforms.uGolden.value * 0.9) * Math.min(1, facing * 2) : 0;
}

function createPostProcessing() {
  if (composer) return;
  try {
    // Multisampled half-float target: post-processing no longer drops the canvas MSAA, so edges and
    // thin lines (wires, foliage, window mullions) stay smooth at the High and Ultra presets.
    const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    ssaoPass = new SSAOPass(scene, camera, innerWidth, innerHeight);
    ssaoPass.kernelRadius = 14;
    ssaoPass.minDistance = 0.0015;
    ssaoPass.maxDistance = 0.09;
    composer.addPass(ssaoPass);
    godRayPass = new ShaderPass(GOD_RAY_SHADER);
    composer.addPass(godRayPass);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.1, 0.42, 0.86);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    smaaPass = new SMAAPass(innerWidth, innerHeight);
    composer.addPass(smaaPass);
    lensPass = new ShaderPass(LENS_SHADER);
    composer.addPass(lensPass);
  } catch (error) {
    console.warn('Post-processing could not be initialized:', error);
    composer = null;
    ssaoPass = null;
    godRayPass = null;
    lensPass = null;
    bloomPass = null;
    smaaPass = null;
  }
}

function applyQuality() {
  const preset = QUALITY_PRESETS[state.qualityIndex];
  renderer.setPixelRatio(Math.min(devicePixelRatio, preset.pixelRatio));
  renderer.shadowMap.enabled = preset.shadows;
  sun.castShadow = preset.shadows;
  sun.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
  sun.shadow.needsUpdate = true;
  renderer.shadowMap.needsUpdate = true;
  shadowTracker.x = Infinity;
  shadowTracker.timer = 0;
  sun.shadow.camera.left = -preset.shadowArea;
  sun.shadow.camera.right = preset.shadowArea;
  sun.shadow.camera.top = preset.shadowArea;
  sun.shadow.camera.bottom = -preset.shadowArea;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 360;
  sun.shadow.camera.updateProjectionMatrix();
  camera.far = preset.far;
  sky.scale.setScalar(preset.far * 1.15);
  camera.updateProjectionMatrix();
  city.setQuality(state.qualityIndex);
  life.setDensity(preset.traffic, preset.peds);
  if (rainPoints) rainPoints.geometry.setDrawRange(0, preset.rain);
  if (preset.post) createPostProcessing();
  if (composer && preset.post) {
    composer.setPixelRatio(Math.min(devicePixelRatio, preset.pixelRatio));
    composer.setSize(innerWidth, innerHeight);
    if (ssaoPass) ssaoPass.kernelRadius = state.qualityIndex >= 3 ? 18 : 14;
  }
  renderer.setSize(innerWidth, innerHeight);
  applyEnvironment();
  const qualityButton = document.querySelector('#qualityButton');
  if (qualityButton) qualityButton.textContent = 'گرافیک: ' + preset.label;
  document.querySelectorAll('.quality-options button').forEach(button => {
    button.classList.toggle('active', Number(button.dataset.quality) === state.qualityIndex);
  });
  const description = document.querySelector('#qualityDescription');
  if (description) {
    description.textContent = {
      0: 'مناسب سیستم‌های ضعیف و پردازش نرم‌افزاری: بدون سایه، تراکم کمتر عابر و خودرو.',
      1: 'تعادل کیفیت و سرعت: سایه‌های نرم، ترافیک و عابران کامل‌تر.',
      2: 'کیفیت بالا: سایه‌های دقیق‌تر، SSAO، بلوم و تراکم کامل شهر.',
      3: 'حداکثر کیفیت: سایه ۴K، رزولوشن بالاتر، رعد و برق، مه و جزئیات کامل شهر.'
    }[state.qualityIndex];
  }
}

function setQuality(index) {
  const clamped = Math.min(QUALITY_PRESETS.length - 1, Math.max(0, index));
  state.qualityIndex = clamped;
  settings.quality = clamped;
  saveSettings();
  applyQuality();
}

function cycleQuality() {
  setQuality((state.qualityIndex + 1) % QUALITY_PRESETS.length);
  showToast('کیفیت گرافیک: ' + QUALITY_PRESETS[state.qualityIndex].label);
}

// ---------- Environment: time & weather ----------
function applyTimeLighting() {
  const hour = state.timeHours;
  const { elevation, dayAmount, golden, nightAmount, morning } = skyParams(hour);
  const weather = state.weather;
  const preset = QUALITY_PRESETS[state.qualityIndex];

  const weatherSun = weather === 'clear' ? 1 : weather === 'cloudy' ? 0.55 : weather === 'rain' ? 0.4 : 0.58;
  const weatherAmbient = weather === 'clear' ? 1 : weather === 'cloudy' ? 1.06 : 0.97;

  const sunColorWarm = new THREE.Color(0xff9d5c);
  const sunColorDay = new THREE.Color(0xfff2de);
  const moonColor = new THREE.Color(0x8fa9ff);
  if (elevation > 0) {
    const warmth = smoothstep(3, 24, elevation);
    sun.color.copy(sunColorWarm).lerp(sunColorDay, warmth).lerp(sunColorWarm, golden * 0.8);
    sun.color.lerp(new THREE.Color(0xffe4c2), morning * 0.35);
    sun.intensity = (0.55 + 3.0 * smoothstep(0, 32, elevation) + golden * 0.9) * weatherSun;
    sun.intensity *= 1 - morning * 0.14;
  } else {
    sun.color.copy(moonColor);
    sun.intensity = 0.38 * (0.55 + 0.45 * (weather === 'clear' ? 1 : 0.6));
  }

  const daySky = new THREE.Color(0xcfe2ff);
  const duskSky = new THREE.Color(0xffc59a);
  const nightSky = new THREE.Color(0x344a78);
  const skyColor = new THREE.Color().copy(nightSky).lerp(duskSky, smoothstep(0, 0.4, dayAmount)).lerp(daySky, smoothstep(0.35, 1, dayAmount));
  const dayGround = new THREE.Color(0x6b6558);
  const nightGround = new THREE.Color(0x131a26);
  skyColor.lerp(new THREE.Color(0xffc99a), golden * 0.6);
  skyColor.lerp(new THREE.Color(0xd7e4f4), morning * 0.25);
  hemisphere.color.copy(skyColor);
  hemisphere.groundColor.copy(nightGround).lerp(dayGround, dayAmount);
  hemisphere.intensity = (0.36 + 0.1 * dayAmount + golden * 0.08) * weatherAmbient * (1 + morning * 0.06);

  const fogDay = new THREE.Color(0xc4d6e8);
  const fogDusk = new THREE.Color(0xe3a071);
  const fogNight = new THREE.Color(0x101a2c);
  const fogColor = new THREE.Color().copy(fogNight).lerp(fogDusk, smoothstep(0, 0.32, dayAmount)).lerp(fogDay, smoothstep(0.3, 0.95, dayAmount));
  fogColor.lerp(new THREE.Color(0xd2e0ee), morning * 0.25);
  fogColor.lerp(fogDusk, golden * 0.7);
  if (weather === 'rain') fogColor.lerp(new THREE.Color(dayAmount > 0.4 ? 0x6f7d8a : 0x0c121c), 0.6);
  if (weather === 'cloudy') fogColor.lerp(new THREE.Color(dayAmount > 0.4 ? 0x9fadb9 : 0x0f1622), 0.35);
  if (weather === 'fog') fogColor.lerp(new THREE.Color(dayAmount > 0.4 ? 0xb9c2c8 : 0x121a26), 0.55);
  scene.fog.color.copy(fogColor);
  renderer.setClearColor(fogColor);

  // Analytic sky: horizon = fog colour, zenith darkens and greys with weather.
  const zenithNight = new THREE.Color(0x070c1c);
  const zenithDusk = new THREE.Color(0x2c4577);
  const zenithDay = new THREE.Color(0x2f74cc);
  const zenith = new THREE.Color().copy(zenithNight).lerp(zenithDusk, smoothstep(0, 0.4, dayAmount)).lerp(zenithDay, smoothstep(0.35, 1, dayAmount));
  zenith.lerp(new THREE.Color(0x3a2f5c), golden * 0.35);
  const weatherGrey = weather === 'clear' ? 0 : weather === 'cloudy' ? 0.6 : weather === 'rain' ? 0.8 : 0.9;
  zenith.lerp(fogColor, weatherGrey);
  const skyUniforms = sky.material.uniforms;
  skyUniforms.uZenith.value.copy(zenith);
  skyUniforms.uHorizon.value.copy(fogColor);
  puddleSky.value = [fogColor.r, fogColor.g, fogColor.b];
  if (elevation >= 0) {
    // The visible sun sits lower than the light direction at golden hour so the horizon glows.
    const visibleElevation = elevation * (1 - golden * 0.55);
    skyUniforms.uSunDir.value.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - visibleElevation), THREE.MathUtils.degToRad(skyParams(hour).azimuth));
    skyUniforms.uSunColor.value.copy(sun.color);
    skyUniforms.uDisc.value = weather === 'clear' ? 6 : 0.4;
  } else {
    skyUniforms.uSunDir.value.copy(moonDirection);
    skyUniforms.uSunColor.value.copy(moonColor);
    skyUniforms.uDisc.value = weather === 'clear' ? 1.6 : 0;
  }
  skyUniforms.uGolden.value = golden * (1 - weatherGrey * 0.8);
  skyUniforms.uGlow.value = weather === 'clear' ? 1 : 0.3;
  skyUniforms.uCover.value = weather === 'clear' ? 0.38 : weather === 'cloudy' ? 0.82 : weather === 'rain' ? 0.95 : 0.9;
  // Cloud undersides: bright by day, dark at night, grey in bad weather, tinted by the dusk horizon.
  skyUniforms.uCloudShade.value.copy(fogColor).multiplyScalar(0.72 + 0.1 * dayAmount).lerp(new THREE.Color(0x4b5668), weatherGrey * 0.5);

  const baseFogFar = scenarioFogFar(preset, weather);
  scene.fog.near = weather === 'fog' ? 8 : 88;
  scene.fog.far = Math.max(40, baseFogFar * 0.94);

  renderer.toneMappingExposure = 0.94 + nightAmount * 0.03 + golden * 0.05 + morning * 0.03 + (weather === 'rain' || weather === 'fog' ? 0.08 : 0);

  starMaterial.opacity = weather === 'rain' || weather === 'fog' ? 0 : clamp01(nightAmount * 1.15 - 0.15) * (weather === 'clear' ? 0.9 : 0.35);
  stars.visible = starMaterial.opacity > 0.02;

  cloudMaterial.opacity = (weather === 'clear' ? 0.3 : weather === 'cloudy' ? 0.8 : weather === 'rain' ? 0.92 : 0.68) * (0.4 + 0.6 * dayAmount);
  cloudMaterial.color.copy(new THREE.Color(0x1d2840).lerp(new THREE.Color(0xffffff), dayAmount));
  if (weather === 'rain') cloudMaterial.color.multiplyScalar(0.72);
  if (weather === 'cloudy') cloudMaterial.color.multiplyScalar(0.9);
  clouds.visible = true;

  const night = nightAmount > 0.55;
  if (night !== state.night) {
    state.night = night;
    city.setNight(night);
    life.setNight(night);
  }

  const envIndex = envIndexForHour(hour);
  if (envIndex !== lastEnvIndex) {
    lastEnvIndex = envIndex;
    if (envMaps.length) scene.environment = envMaps[envIndex];
  }

  if (bloomPass) bloomPass.strength = night ? 0.2 : 0.06;
}

function scenarioFogFar(preset, weather) {
  const base = preset.far * 0.96;
  if (weather === 'fog') return Math.min(base, preset.far * 0.3);
  if (weather === 'rain') return base * 0.7;
  if (weather === 'cloudy') return base * 0.9;
  return base;
}

function applySnowGround(snow, wet = false) {
  const groundMaterials = [['road', 0.62], ['sidewalk', 0.78], ['grass', 0.7], ['blockPaving', 0.55]];
  for (const [key, amount] of groundMaterials) {
    const material = city.materials?.[key];
    if (!material) continue;
    if (material.userData.snowBaseColor === undefined) {
      material.userData.snowBaseColor = material.color.getHex();
      material.userData.snowBaseRoughness = material.roughness;
    }
    if (snow) {
      material.color.setHex(material.userData.snowBaseColor).lerp(new THREE.Color(0xeaf1f7), amount);
      material.roughness = 0.94;
    } else {
      material.color.setHex(material.userData.snowBaseColor);
      if (!wet) material.roughness = material.userData.snowBaseRoughness;
    }
  }
}

function isOnGrass(position) {
  return Math.abs(position.x - 35) < 21 && Math.abs(position.z - 35) < 21;
}

function applyEnvironment() {
  applyTimeLighting();
  city.setWet(state.weather === 'rain');
  applySnowGround(state.weather === 'snow', state.weather === 'rain');
  setVehiclesWet(state.weather === 'rain');
  if (rainPoints) rainPoints.visible = state.weather === 'rain';
  if (snowPoints) snowPoints.visible = state.weather === 'snow';
  updateWeatherUi();
}

function updateWeatherUi() {
  const weatherLabel = document.querySelector('#weatherLabel');
  const weatherButton = document.querySelector('#weatherButton');
  if (weatherLabel) weatherLabel.textContent = state.night && state.weather === 'clear' ? 'شب صاف' : WEATHER_LABELS[state.weather];
  if (weatherButton) {
    weatherButton.textContent = WEATHER_ICONS[state.weather];
    weatherButton.title = 'آب‌وهوا: ' + WEATHER_LABELS[state.weather];
  }
  document.querySelectorAll('#weatherOptions button').forEach(button => {
    button.classList.toggle('active', button.dataset.weather === state.weather);
  });
}

function setWeather(mode) {
  if (mode === undefined) {
    state.weather = WEATHER_MODES[(WEATHER_MODES.indexOf(state.weather) + 1) % WEATHER_MODES.length];
  } else if (WEATHER_MODES.includes(mode)) {
    state.weather = mode;
  } else {
    return;
  }
  applyEnvironment();
  showToast('آب‌وهوا: ' + WEATHER_LABELS[state.weather]);
}

function formatClock(hours) {
  const wrapped = ((hours % 24) + 24) % 24;
  const h = Math.floor(wrapped);
  const m = Math.floor((wrapped - h) * 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function updateClockUi() {
  const clock = document.querySelector('#clock');
  if (clock) clock.textContent = formatClock(state.timeHours);
  const timeSlider = document.querySelector('#timeSlider');
  if (timeSlider && document.activeElement !== timeSlider) timeSlider.value = String(state.timeHours);
  const timeValue = document.querySelector('#timeValue');
  if (timeValue) timeValue.textContent = formatClock(state.timeHours);
}

function setTime(hours) {
  if (Number.isFinite(hours)) state.timeHours = ((hours % 24) + 24) % 24;
  else {
    const current = state.timeHours;
    const next = TIME_PRESETS.find(preset => preset.hours > current + 0.4) || TIME_PRESETS[0];
    state.timeHours = next.hours;
  }
  applyEnvironment();
  updateClockUi();
  showToast('زمان: ' + formatClock(state.timeHours));
}


// ---------- UI: toast, HUD, menus, settings ----------
function showToast(message) {
  const toast = document.querySelector('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2300);
}

function refreshKeyIndicators() {
  document.querySelectorAll('#keyPanel [data-code]').forEach(key => {
    const code = key.dataset.code;
    const active = code === 'Mouse'
      ? state.locked && !state.paused
      : keys.has(code) || (code === 'ShiftLeft' && keys.has('ShiftRight')) || (code === 'ControlLeft' && keys.has('ControlRight'));
    key.classList.toggle('active', active);
  });
}

function updateControlPanel() {
  const panel = document.querySelector('#keyPanel');
  if (!panel) return;
  if (player.isDriving) {
    panel.dataset.mode = 'vehicle';
    const vehicleTitle = player.inVehicle?.isMotorcycle ? 'موتورسیکلت' : 'رانندگی';
    panel.innerHTML = '<div class="key-panel-title">' + vehicleTitle + '</div>'
      + '<div class="key-row"><kbd data-code="KeyW">W</kbd><kbd data-code="KeyS">S</kbd><span>گاز / ترمز و دنده عقب</span></div>'
      + '<div class="key-row"><kbd data-code="KeyA">A</kbd><kbd data-code="KeyD">D</kbd><span>فرمان</span></div>'
      + '<div class="key-row"><kbd data-code="Space">SPACE</kbd><span>ترمز</span></div>'
      + '<div class="key-row"><kbd data-code="KeyF">F</kbd><span>خروج از خودرو</span></div>'
      + '<div class="key-row"><kbd data-code="Escape">ESC</kbd><span>منوی مکث</span></div>'
      + '<div class="key-row mouse-row"><kbd data-code="Mouse">MOUSE</kbd><span>نگاه اطراف</span></div>';
  } else {
    panel.dataset.mode = 'on-foot';
    panel.innerHTML = '<div class="key-panel-title">کنترل شخصیت</div>'
      + '<div class="key-row"><kbd data-code="KeyW">W</kbd><kbd data-code="KeyA">A</kbd><kbd data-code="KeyS">S</kbd><kbd data-code="KeyD">D</kbd><span>حرکت</span></div>'
      + '<div class="key-row"><kbd data-code="ShiftLeft">SHIFT</kbd><span>دویدن</span></div>'
      + '<div class="key-row"><kbd data-code="Space">SPACE</kbd><span>پرش</span></div>'
      + '<div class="key-row"><kbd data-code="ControlLeft">CTRL</kbd><span>خم شدن</span></div>'
      + '<div class="key-row"><kbd data-code="KeyE">E</kbd><span>تعامل</span></div>'
      + '<div class="key-row"><kbd data-code="KeyF">F</kbd><span>ورود / خروج خودرو</span></div>'
      + '<div class="key-row"><kbd data-code="Escape">ESC</kbd><span>منوی مکث</span></div>'
      + '<div class="key-row mouse-row"><kbd data-code="Mouse">MOUSE</kbd><span>نگاه کردن</span></div>';
  }
  refreshKeyIndicators();
}

function setHudVisible(visible) {
  state.showHud = visible;
  document.querySelector('#hud')?.classList.toggle('hidden', !visible);
}

function setStartScreenVisible(visible) {
  document.querySelector('#startScreen')?.classList.toggle('hidden', !visible);
}

function updateBottomHint() {
  const hint = document.querySelector('#bottomHint');
  const badge = document.querySelector('#towerFloorBadge');
  if (badge) {
    if (tower.inside) {
      const floor = tower.activeFloor;
      const label = floor === 0 ? 'لابی اصلی · همکف' : `طبقه ${floor} · ${tower.floors[floor].title}`;
      badge.textContent = label;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
  if (!hint) return;
  if (!state.hasStarted) hint.textContent = 'برای شروع بازی کلیک کن';
  else if (state.paused) hint.textContent = 'بازی متوقف است';
  else if (tower.inside) hint.textContent = 'TIA LAB  |  WASD حرکت  |  E تعامل  |  از راه‌پله یا آسانسور استفاده کن';
  else if (tower.isNearEntrance(player.position)) hint.textContent = 'E ورود به برج TIA LAB';
  else if (state.fallbackMode) hint.textContent = 'برای چرخش دوربین، موس را نگه دار و بکش';
  else hint.textContent = 'WASD حرکت  |  Shift دویدن  |  Space پرش  |  CTRL خم شدن  |  E تعامل  |  F خودرو  |  ESC منو';
}

function requestPointerLock() {
  if (navigator.webdriver) return;
  const canvas = renderer.domElement;
  try {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {}
}

function enterFallbackControl() {
  if (state.fallbackMode) return;
  state.fallbackMode = true;
  state.locked = true;
  state.paused = false;
  if (state.hasStarted) {
    setStartScreenVisible(false);
    setHudVisible(true);
    document.querySelector('#pauseScreen')?.classList.add('hidden');
  }
  updateBottomHint();
  refreshKeyIndicators();
}

const TUTORIAL_KEY = 'tia-city-tutorial-done-v1';
function showTutorial() {
  if (localStorage.getItem(TUTORIAL_KEY)) return;
  const overlay = document.createElement('div');
  // a small card, not a full-screen cover: the game and the pause menu stay usable underneath
  overlay.style.cssText = 'position:fixed;top:96px;left:50%;transform:translateX(-50%);z-index:4;pointer-events:auto;cursor:pointer;';
  overlay.className = 'tutorial-card';
  const card = document.createElement('div');
  card.style.cssText = 'background:#1b2230;color:#fff;padding:10px 18px;border-radius:12px;max-width:360px;text-align:center;font-family:inherit;';
  const steps = ['مرحله ۱: با WASD حرکت کن.', 'مرحله ۲: نزدیک چیزی برو و E را بزن.', 'مرحله ۳: نزدیک خودرو برو و F را بزن.'];
  let index = 0;
  const text = document.createElement('div');
  text.style.cssText = 'font-size:14px;margin-bottom:4px;';
  text.textContent = steps[0];
  const hint = document.createElement('div');
  hint.style.cssText = 'font-size:12px;opacity:.7;';
  hint.textContent = 'Enter یا کلیک برای ادامه';
  card.appendChild(text);
  card.appendChild(hint);
  overlay.appendChild(card);
  (document.querySelector('#hud') || document.body).appendChild(overlay);
  const advance = () => {
    index++;
    if (index >= steps.length) {
      overlay.remove();
      try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch {}
      document.removeEventListener('keydown', onKey);
      overlay.removeEventListener('click', advance);
      return;
    }
    text.textContent = steps[index];
  };
  const onKey = (e) => { if (e.code === 'Enter') advance(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', advance);
}

function startGame() {
  if (state.hasStarted) return;
  state.hasStarted = true;
  audio.ensure();
  setStartScreenVisible(false);
  setHudVisible(true);
  updateControlPanel();
  updateBottomHint();
  updateClockUi();
  enterFallbackControl();
  requestPointerLock();
  showTutorial();
}

function openPause() {
  if (!state.hasStarted || state.paused) return;
  state.paused = true;
  keys.clear();
  player.setCrouching(false);
  if (state.locked && document.pointerLockElement === renderer.domElement) document.exitPointerLock();
  state.locked = state.fallbackMode;
  document.querySelector('#pauseScreen')?.classList.remove('hidden');
  closeSettings(true);
  updateBottomHint();
  refreshKeyIndicators();
}

function resumeGame() {
  if (!state.hasStarted || !state.paused) return;
  if (state.settingsOpen) closeSettings();
  if (state.fallbackMode) {
    document.querySelector('#pauseScreen')?.classList.add('hidden');
    state.paused = false;
    state.locked = true;
    updateBottomHint();
    refreshKeyIndicators();
    return;
  }
  requestPointerLock();
  enterFallbackControl();
}

function openSettings(fromStart = false) {
  state.settingsOpen = true;
  state.settingsFromStart = fromStart;
  document.querySelector('#pauseScreen')?.classList.add('hidden');
  document.querySelector('#startScreen')?.classList.add('hidden');
  document.querySelector('#settingsScreen')?.classList.remove('hidden');
  syncSettingsUi();
}

function closeSettings(silent = false) {
  if (!state.settingsOpen) return;
  state.settingsOpen = false;
  document.querySelector('#settingsScreen')?.classList.add('hidden');
  if (silent) return;
  if (state.settingsFromStart) {
    document.querySelector('#startScreen')?.classList.remove('hidden');
  } else if (state.paused) {
    document.querySelector('#pauseScreen')?.classList.remove('hidden');
  }
}

function switchSettingsTab(name) {
  document.querySelectorAll('#settingsTabs button').forEach(button => button.classList.toggle('active', button.dataset.tab === name));
  document.querySelectorAll('.settings-panel').forEach(panel => panel.classList.toggle('hidden', panel.dataset.panel !== name));
}

function syncSettingsUi() {
  document.querySelectorAll('.quality-options button').forEach(button => button.classList.toggle('active', Number(button.dataset.quality) === state.qualityIndex));
  const soundToggle = document.querySelector('#soundToggle');
  if (soundToggle) {
    soundToggle.classList.toggle('active', settings.sound);
    soundToggle.textContent = settings.sound ? 'روشن' : 'خاموش';
  }
  const masterVolume = document.querySelector('#masterVolume');
  if (masterVolume) masterVolume.value = String(Math.round(settings.volume * 100));
  const volumeValue = document.querySelector('#volumeValue');
  if (volumeValue) volumeValue.textContent = Math.round(settings.volume * 100) + '٪';
  const sensitivity = document.querySelector('#sensitivity');
  if (sensitivity) sensitivity.value = String(settings.sensitivity);
  const sensitivityValue = document.querySelector('#sensitivityValue');
  if (sensitivityValue) sensitivityValue.textContent = settings.sensitivity.toFixed(2) + '×';
  const timeSlider = document.querySelector('#timeSlider');
  if (timeSlider) timeSlider.value = String(state.timeHours);
  const timeValue = document.querySelector('#timeValue');
  if (timeValue) timeValue.textContent = formatClock(state.timeHours);
  const autoTime = document.querySelector('#autoTime');
  if (autoTime) autoTime.classList.toggle('active', state.autoTime);
  document.querySelectorAll('#timePresets button').forEach(button => {
    button.classList.toggle('active', Math.abs(Number(button.dataset.time) - state.timeHours) < 0.3);
  });
  updateWeatherUi();
}

function applySettingsToWorld() {
  player.sensitivity = settings.sensitivity;
  audio.soundOn = settings.sound;
  audio.volume = settings.volume;
  if (audio.master) audio.master.gain.value = settings.sound ? settings.volume : 0;
  updateSoundButton();
  syncSettingsUi();
}

// ---------- Vehicle / interaction ----------
function toggleVehicle() {
  if (player.isDriving) {
    const vehicle = player.inVehicle;
    if (!player.exitVehicle()) {
      showToast('فضای امنی برای خروج از خودرو وجود ندارد');
      return;
    }
    life.exitVehicle(vehicle);
    audio.stopEngine();
    carSpot.visible = false;
    updateControlPanel();
    showToast('از خودرو خارج شدی');
    return;
  }
  const nearest = life.getNearestVehicle(player.position, 5.5);
  if (!nearest) {
    showToast('برای ورود، به یک خودروی نزدیک شو');
    return;
  }
  if (life.enterVehicle(nearest.vehicle) && player.enterVehicle(nearest.vehicle)) {
    audio.ensure();
    audio.startEngine();
    updateControlPanel();
    showToast(nearest.vehicle.isBus ? 'اتوبوس آماده حرکت است' : 'خودرو آماده حرکت است');
  }
}

function interact() {
  if (player.isDriving) {
    if (life.isNearRepairShop(player.inVehicle.group.position)) {
      life.repairVehicle(player.inVehicle);
      showToast('خودرو تعمیر شد');
      return;
    }
    if (life.isNearGasStation(player.inVehicle.group.position)) {
      life.refuelVehicle(player.inVehicle);
      showToast('باک پر شد');
      return;
    }
    showToast('برای تعامل پیاده شو');
    return;
  }
  for (const shop of shopInteriors) {
    if (state.shopInterior === null) {
      if (Math.hypot(player.position.x - shop.doorOut.x, player.position.z - shop.doorOut.z) <= 1.6) {
        player.position.set(shop.inside.x, 0, shop.inside.z);
        state.shopInterior = shop.id;
        showToast('وارد مغازه شدی');
        return;
      }
    } else if (state.shopInterior === shop.id) {
      if (Math.hypot(player.position.x - shop.doorIn.x, player.position.z - shop.doorIn.z) <= 1.6) {
        player.position.set(shop.doorOut.x, 0, shop.doorOut.z);
        state.shopInterior = null;
        showToast('از مغازه خارج شدی');
        return;
      }
    }
  }
  const giverResult = missionGivers.interact(player.position);
  if (giverResult) {
    const line = String(giverResult.message || '').replace(giverResult.name + ': ', '');
    dialog.open({
      title: giverResult.name,
      message: line,
      options: [
        { label: 'پاسخ مثبت', onSelect: () => showToast(giverResult.name + ': خوشحالم که کمک می‌کنی!') },
        { label: 'پاسخ منفی', onSelect: () => showToast(giverResult.name + ': باشد، بعداً می‌بینمت.') }
      ]
    });
    return;
  }
  if (tower.inside || tower.isNearEntrance(player.position)) {
    const towerResult = tower.interact(player);
    showToast(towerResult.message);
    return;
  }
  const result = life.interact(player.position);
  showToast(result.message);
}

tower.onModalOpen = () => {
  state.towerOpen = true;
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  updateBottomHint();
};
tower.onModalClose = () => {
  state.towerOpen = false;
  updateBottomHint();
  if (state.hasStarted && !state.paused && !state.settingsOpen) requestPointerLock();
};

// ---------- Event wiring ----------
document.querySelector('#startButton')?.addEventListener('click', startGame);
document.querySelector('#resumeButton')?.addEventListener('click', resumeGame);
document.querySelector('#pauseSettingsButton')?.addEventListener('click', () => openSettings(false));
document.querySelector('#startSettingsButton')?.addEventListener('click', () => openSettings(true));
document.querySelector('#closeSettingsButton')?.addEventListener('click', () => closeSettings());
document.querySelector('#menuButton')?.addEventListener('click', () => { if (!state.paused && state.hasStarted) openPause(); });
document.querySelector('#weatherButton')?.addEventListener('click', () => setWeather());
document.querySelector('#timeButton')?.addEventListener('click', () => setTime());
document.querySelector('#soundButton')?.addEventListener('click', () => audio.setEnabled(!settings.sound));
document.querySelector('#qualityButton')?.addEventListener('click', cycleQuality);
document.querySelector('#bottomHint')?.addEventListener('click', () => {
  if (!state.hasStarted) return;
  if (state.paused) resumeGame();
  else if (!state.locked && !state.fallbackMode) requestPointerLock();
});

document.querySelectorAll('#settingsTabs button').forEach(button => {
  button.addEventListener('click', () => switchSettingsTab(button.dataset.tab));
});
document.querySelectorAll('.quality-options button').forEach(button => {
  button.addEventListener('click', () => {
    setQuality(Number(button.dataset.quality));
    showToast('کیفیت گرافیک: ' + QUALITY_PRESETS[state.qualityIndex].label);
  });
});
document.querySelector('#soundToggle')?.addEventListener('click', () => audio.setEnabled(!settings.sound));
document.querySelector('#masterVolume')?.addEventListener('input', event => {
  audio.setVolume(Number(event.target.value) / 100);
  syncSettingsUi();
});
document.querySelector('#sensitivity')?.addEventListener('input', event => {
  settings.sensitivity = Number(event.target.value);
  player.sensitivity = settings.sensitivity;
  saveSettings();
  syncSettingsUi();
});
document.querySelector('#timeSlider')?.addEventListener('input', event => {
  state.timeHours = Number(event.target.value);
  applyEnvironment();
  updateClockUi();
  syncSettingsUi();
});
document.querySelector('#autoTime')?.addEventListener('click', () => {
  state.autoTime = !state.autoTime;
  settings.autoTime = state.autoTime;
  saveSettings();
  syncSettingsUi();
  showToast(state.autoTime ? 'گذر زمان خودکار فعال شد' : 'گذر زمان خودکار متوقف شد');
});
document.querySelectorAll('#timePresets button').forEach(button => {
  button.addEventListener('click', () => {
    setTime(Number(button.dataset.time));
    syncSettingsUi();
  });
});
document.querySelectorAll('#weatherOptions button').forEach(button => {
  button.addEventListener('click', () => {
    setWeather(button.dataset.weather);
    syncSettingsUi();
  });
});
document.addEventListener('click', event => {
  if (event.target.closest('button')) audio.uiClick();
});

document.addEventListener('pointerlockchange', () => {
  const isLocked = document.pointerLockElement === renderer.domElement;
  if (isLocked) {
    state.locked = true;
    state.fallbackMode = false;
    state.hasStarted = true;
    state.paused = false;
    setStartScreenVisible(false);
    setHudVisible(true);
    document.querySelector('#pauseScreen')?.classList.add('hidden');
  } else if (state.hasStarted && !state.fallbackMode && !state.settingsOpen && !tower.ui.isOpen && !state.dialogOpen) {
    state.locked = false;
    keys.clear();
    player.setCrouching(false);
    if (!state.paused) openPause();
  }
  updateBottomHint();
  refreshKeyIndicators();
});
document.addEventListener('pointerlockerror', () => {
  if (state.hasStarted && !state.settingsOpen) enterFallbackControl();
});

document.addEventListener('keydown', event => {
  if (listeningKey) {
    event.preventDefault();
    event.stopPropagation();
    if (event.code !== 'Escape') {
      keymap[listeningKey] = event.code;
      saveKeymap();
      showToast('کلید ذخیره شد');
    }
    listeningKey = null;
    updateKeymapUi();
    return;
  }
  if (event.code === 'Escape') {
    event.preventDefault();
    if (state.mapOpen) { toggleMap(); return; }
    if (state.settingsOpen) closeSettings();
    else if (state.paused) resumeGame();
    else if (state.hasStarted) openPause();
    return;
  }
  if (state.settingsOpen || state.paused || !state.hasStarted || state.dialogOpen) return;
  if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  keys.add(event.code);
  if (event.code === 'ControlLeft' || event.code === 'ControlRight') player.setCrouching(true);
  if (!event.repeat) {
    if (event.code === keymap.interact) interact();
    if (event.code === keymap.vehicle) toggleVehicle();
    if (event.code === keymap.map) { if (state.hasStarted && !state.paused && !state.settingsOpen && !state.dialogOpen) toggleMap(); }
    if (event.code === keymap.horn) { if (player.isDriving) audio.horn(); }
    if (event.code === keymap.radio) { const on = audio.toggleRadio(); showToast(on ? 'رادیو روشن شد' : 'رادیو خاموش شد'); }
    if (event.code === 'KeyP') photoLook = (photoLook + 1) % 4;
    if (event.code === 'KeyH') document.querySelector('#hud')?.classList.toggle('hidden');
  }
  refreshKeyIndicators();
});
document.addEventListener('keyup', event => {
  keys.delete(event.code);
  if (event.code === 'ControlLeft' || event.code === 'ControlRight') player.setCrouching(false);
  refreshKeyIndicators();
});
document.addEventListener('mousemove', event => {
  if (state.paused || state.settingsOpen) return;
  const pointerLocked = document.pointerLockElement === renderer.domElement;
  if (pointerLocked || (state.fallbackMode && state.dragging)) {
    player.look(event.movementX || 0, event.movementY || 0);
  }
});
renderer.domElement.addEventListener('mousedown', () => {
  if (state.hasStarted && !state.paused && !state.settingsOpen && state.fallbackMode) state.dragging = true;
});
document.addEventListener('mouseup', () => { state.dragging = false; });
renderer.domElement.addEventListener('click', () => {
  if (state.hasStarted && !state.paused && !state.settingsOpen && !state.locked && !state.fallbackMode) requestPointerLock();
});
window.addEventListener('blur', () => { keys.clear(); state.dragging = false; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.hasStarted && !state.paused && !state.settingsOpen) openPause();
});

window.addEventListener('resize', () => {
  try {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (composer && QUALITY_PRESETS[state.qualityIndex].post) {
      composer.setSize(innerWidth, innerHeight);
      composer.setPixelRatio(Math.min(devicePixelRatio, QUALITY_PRESETS[state.qualityIndex].pixelRatio));
    }
  } catch (error) {
    console.warn('Resize failed:', error);
  }
});

// ---------- Initial application ----------
const loadingScreen = document.querySelector('#loading');
const loadingStatus = loadingScreen?.querySelector('span');
if (loadingStatus) loadingStatus.textContent = 'در حال بارگذاری مدل‌های سه‌بعدی شهر...';
setHudVisible(false);
setStartScreenVisible(false);
updateBottomHint();
updateClockUi();
updateSoundButton();
applySettingsToWorld();
applyQuality();
updateControlPanel();
initKeymapUi();
syncSettingsUi();
switchSettingsTab('graphics');

// Never expose the start screen while the city is still missing its real trees
// or pedestrians. Every loader has a timeout and a local fallback path.
Promise.allSettled([treeAssetsReady, pedestrianAssetsReady]).then(() => {
  const missingAssets = [];
  if (!city.realTreesLoaded) missingAssets.push('trees');
  if (!life.realPeopleLoaded) missingAssets.push('pedestrians');
  if (missingAssets.length) {
    console.warn('TIA CITY finished loading with fallback assets:', missingAssets.join(', '), {
      treeError: city.realTreeError,
      peopleError: life.realPeopleError
    });
  }
  if (loadingStatus) {
    loadingStatus.textContent = missingAssets.length
      ? 'مدل‌های جایگزین آماده‌اند؛ شهر در حال ورود است...'
      : 'درخت‌ها و عابران آماده‌اند؛ شهر آماده است.';
  }
  requestAnimationFrame(() => {
    loadingScreen?.classList.add('hidden');
    setStartScreenVisible(true);
  });
});

// ---------- Test interface ----------
window.__TIA_CAPTURE_MODE = false;
window.TIA_CITY_TEST = {
  scene,
  camera,
  renderer,
  city,
  player,
  life,
  motorcycles: life.motorcycles,
  tower,
  missionGivers,
  dialog,
  keys,
  audio,
  get locked() { return state.locked; },
  set locked(value) {
    state.locked = Boolean(value);
    if (value) {
      state.hasStarted = true;
      state.fallbackMode = true;
      setStartScreenVisible(false);
      setHudVisible(true);
      updateControlPanel();
      updateBottomHint();
    }
    refreshKeyIndicators();
  },
  get paused() { return state.paused; },
  get hasStarted() { return state.hasStarted; },
  get settingsOpen() { return state.settingsOpen; },
  get engineAudioActive() { return Boolean(audio.engine); },
  get qualityIndex() { return state.qualityIndex; },
  get realPeopleLoaded() { return life.realPeopleLoaded; },
  get realPeopleError() { return life.realPeopleError; },
  get towerUiOpen() { return tower.ui.isOpen; },
  get dialogOpen() { return state.dialogOpen; },
  get shopInterior() { return state.shopInterior; },
  get keymap() { return keymap; },
  get snowVisible() { return Boolean(snowPoints && snowPoints.visible); },
  get mapOpen() { return state.mapOpen; },
  get gamepadKeys() { return [...gpKeys]; },
  get inTower() { return tower.inside; },
  get towerFloor() { return tower.activeFloor; },
  get realPeopleSource() { return life.realPeopleSource; },
  get realPeopleVariantCount() { return life.realPeopleVariantCount; },
  get realTreesLoaded() { return city.realTreesLoaded; },
  get realTreeVariants() { return city.realTreeVariants; },
  get realTreeError() { return city.realTreeError; },
  get renderMode() { return composer && QUALITY_PRESETS[state.qualityIndex].post ? 'postprocessed' : 'standard'; },
  get state() {
    return {
      rainy: state.weather === 'rain',
      weather: state.weather,
      night: state.night,
      timeHours: state.timeHours,
      locked: state.locked,
      paused: state.paused,
      settingsOpen: state.settingsOpen,
      driving: player.isDriving,
      crouching: player.isCrouching,
      fallbackMode: state.fallbackMode,
      qualityIndex: state.qualityIndex,
      inTower: tower.inside,
      towerFloor: tower.activeFloor,
      towerUiOpen: tower.ui.isOpen,
      dialogOpen: state.dialogOpen
    };
  },
  setWeather,
  setTime,
  cycleQuality,
  setQuality,
  toggleVehicle,
  interact,
  pauseGame: openPause,
  resumeGame,
  openSettings,
  closeSettings,
  gfx,
  features,
  renderOnce() {
    updateGfx(0);
    updateTreeLod(true);
    life.cullPedestrians(camera);
    updateGodRays();
    if (composer && QUALITY_PRESETS[state.qualityIndex].post) composer.render();
    else renderer.render(scene, camera);
  }
};

// ---------- Main loop ----------
function updateGfx(delta) {
  gfx.update(delta, { night: state.night, hour: state.timeHours, weather: state.weather, quality: state.qualityIndex, indoors: tower.inside });
}
let stepTimer = 0;
let trafficTimer = 0;
let fovCurrent = 76;

// Optional WebGPU rain (WGSL compute + streak overlay). Resolves to null without WebGPU: nothing changes then.
let gpuRain = null;
createGpuRain(canvasHost).then(result => { gpuRain = result; });

function updateRain(delta) {
  if (gpuRain && !gpuRain.failed) {
    const raining = Boolean(rainPoints && rainPoints.visible) && !tower.inside && !state.paused;
    gpuRain.update(camera, delta, raining, { count: QUALITY_PRESETS[state.qualityIndex].rain * 25, intensity: 1, wind: 2.2 });
    if (rainPoints) rainPoints.geometry.setDrawRange(0, 0); // the GPU drops replace the CPU points
    if (raining) return;
  } else if (gpuRain && rainPoints) {
    rainPoints.geometry.setDrawRange(0, QUALITY_PRESETS[state.qualityIndex].rain);
  }
  if (!rainPoints || !rainPoints.visible) return;
  const attribute = rainPoints.geometry.attributes.position;
  const count = Math.min(attribute.count, QUALITY_PRESETS[state.qualityIndex].rain);
  const fall = delta * 26;
  for (let i = 0; i < count; i++) {
    let y = attribute.getY(i) - fall;
    let x = attribute.getX(i) + delta * 2.2;
    if (y < 0) {
      y = 34 + Math.random() * 5;
      x = (Math.random() - 0.5) * 76;
      attribute.setZ(i, (Math.random() - 0.5) * 76);
    }
    if (x > 38) x -= 76;
    attribute.setX(i, x);
    attribute.setY(i, y);
  }
  attribute.needsUpdate = true;
  rainPoints.position.x = player.position.x;
  rainPoints.position.z = player.position.z;
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const delta = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;

  const simulate = !state.paused && !state.settingsOpen && !tower.ui.isOpen;
  if (simulate) {
    player.setDynamicColliders(tower.inside ? [] : life.getDynamicColliders(player.position));
    elapsed += delta;
    if (state.autoTime) state.timeHours = (state.timeHours + delta * 0.025) % 24;
  }

  const controlActive = state.locked && !state.paused && !state.settingsOpen && !tower.ui.isOpen && !tower.isElevatorMoving;
  gpKeys.clear();
  const pads = (typeof navigator.getGamepads === 'function') ? navigator.getGamepads() : [];
  const pad = pads && pads[0];
  if (pad) {
    const ax0 = pad.axes[0] || 0;
    const ax1 = pad.axes[1] || 0;
    if (ax1 < -0.35) gpKeys.add('KeyW');
    if (ax1 > 0.35) gpKeys.add('KeyS');
    if (ax0 < -0.35) gpKeys.add('KeyA');
    if (ax0 > 0.35) gpKeys.add('KeyD');
    if (pad.buttons[0]?.pressed) gpKeys.add('Space');
    if (pad.buttons[1]?.pressed && !gpPrev.interact) { if (state.hasStarted && !state.paused && !state.settingsOpen && !state.dialogOpen) interact(); }
    if (pad.buttons[2]?.pressed && !gpPrev.vehicle) { if (state.hasStarted && !state.paused && !state.settingsOpen && !state.dialogOpen) toggleVehicle(); }
    if (pad.buttons[9]?.pressed && !gpPrev.map) { if (state.hasStarted && !state.paused && !state.settingsOpen && !state.dialogOpen) toggleMap(); }
    gpPrev.interact = Boolean(pad.buttons[1]?.pressed);
    gpPrev.vehicle = Boolean(pad.buttons[2]?.pressed);
    gpPrev.map = Boolean(pad.buttons[9]?.pressed);
  } else {
    gpPrev.interact = gpPrev.vehicle = gpPrev.map = false;
  }
  const controlKeys = new Set([...keys, ...gpKeys]);
  if (simulate && player.inVehicle) {
    life.driveVehicle(player.inVehicle, delta, controlActive ? controlKeys : new Set(), player);
  }
  if (simulate) {
    player.update(delta, controlKeys, controlActive);
    tower.update(delta, player, state.night, elapsed);
    // Hide city building batches while inside TIA LAB so no neighboring facade can
    // appear through an interior doorway or a transparent rendering seam.
    if (cityInteriorMode !== tower.inside) {
      cityInteriorMode = tower.inside;
      city.setTowerInteriorMode(cityInteriorMode);
    }
    life.update(delta, elapsed, player.position, player.isDriving);
    missionGivers.update(delta);
    city.updateLOD(player.position);
    if (rainPoints) rainPoints.visible = state.weather === 'rain' && !tower.inside;
  }
  applyTimeLighting();
  if (simulate) {
    atmosphereFx.update(delta, elapsed, { center: camera.position, weather: state.weather, night: state.night, indoors: tower.inside, low: state.qualityIndex === 0 });
    sun.intensity *= atmosphereFx.sunFactor;
    hemisphere.intensity += atmosphereFx.lightning.bolt * 1.6;
    sun.intensity += atmosphereFx.lightning.bolt * 1.2;
  }
  if (simulate) updateRain(delta);
  if (simulate && snowPoints && snowPoints.visible) {
    const attribute = snowPoints.geometry.attributes.position;
    const count = Math.min(attribute.count, 1800);
    for (let i = 0; i < count; i++) {
      let y = attribute.getY(i) - delta * 8;
      let x = attribute.getX(i) + delta * 1.2;
      if (y < 0) {
        y = 34 + Math.random() * 5;
        x = (Math.random() - 0.5) * 76;
        attribute.setZ(i, (Math.random() - 0.5) * 76);
      }
      if (x > 38) x -= 76;
      attribute.setX(i, x);
      attribute.setY(i, y);
    }
    attribute.needsUpdate = true;
    snowPoints.position.x = player.position.x;
    snowPoints.position.z = player.position.z;
  }

  // Sun / moon directional light follows the player.
  const target = player.isDriving ? player.inVehicle.group.position : player.position;
  const lightDir = state.night ? moonDirection : sunDirection;
  sun.target.position.set(target.x, 0, target.z);
  sun.position.set(target.x + lightDir.x * 170, Math.max(lightDir.y * 170, 22), target.z + lightDir.z * 170);
  sun.target.updateMatrixWorld();
  // Refresh the shadow map only when it can visibly change: the player moved far enough,
  // the sun/moon direction turned, or a short interval passed for LOD and traffic changes.
  shadowTracker.timer += delta;
  if (Math.hypot(target.x - shadowTracker.x, target.z - shadowTracker.z) > 1.25 || Math.hypot(lightDir.x - shadowTracker.dx, lightDir.z - shadowTracker.dz) > 0.01 || shadowTracker.timer > 0.3) {
    sun.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
    shadowTracker.x = target.x;
    shadowTracker.z = target.z;
    shadowTracker.dx = lightDir.x;
    shadowTracker.dz = lightDir.z;
    shadowTracker.timer = 0;
  }
  clouds.position.x = target.x;
  clouds.position.z = target.z;
  cloudTexture.offset.x = (cloudTexture.offset.x + delta * (state.weather === 'clear' ? 0.0018 : 0.0045)) % 1;
  cloudTexture.offset.y = (cloudTexture.offset.y + delta * 0.0009) % 1;

  // Headlight spotlight while driving at night or in bad weather.
  const vehicle = player.inVehicle;
  const needsHeadspot = Boolean(vehicle) && !state.paused && (state.night || state.weather === 'rain' || state.weather === 'fog');
  carSpot.visible = needsHeadspot;
  if (needsHeadspot) {
    const heading = vehicle.group.rotation.y;
    const dx = Math.sin(heading);
    const dz = Math.cos(heading);
    const vx = vehicle.group.position.x;
    const vz = vehicle.group.position.z;
    carSpot.position.set(vx + dx * 2.4, 0.9, vz + dz * 2.4);
    carSpot.target.position.set(vx + dx * 22, 0.1, vz + dz * 22);
    carSpot.target.updateMatrixWorld();
    carSpot.intensity = state.weather === 'rain' || state.weather === 'fog' ? 190 : 150;
  }

  // Speed-based field of view while driving.
  const targetFov = vehicle ? 74 + Math.min(Math.abs(vehicle.driveSpeed) / 29, 1) * 9 : 76;
  if (Math.abs(targetFov - fovCurrent) > 0.05) {
    fovCurrent = THREE.MathUtils.damp(fovCurrent, targetFov, 5, delta);
    camera.fov = fovCurrent;
    camera.updateProjectionMatrix();
  }

  // Audio state.
  if (controlActive && !player.isDriving && player.onGround && player.speed > 0.7) {
    stepTimer -= delta;
    if (stepTimer <= 0) {
      const footSurface = state.shopInterior || tower.inside ? 'indoor' : isOnGrass(player.position) ? 'grass' : 'asphalt';
      audio.footstep(player.isRunning, footSurface);
      stepTimer = player.isRunning ? 0.31 : 0.47;
    }
  } else {
    stepTimer = 0;
  }
  if (vehicle && controlActive && keys.has('Space') && Math.abs(vehicle.driveSpeed) > 3) audio.brake();
  trafficTimer -= delta;
  if (trafficTimer <= 0) {
    trafficTimer = 0.3;
    const proximity = life.getTrafficProximity(player.position);
    audio.trafficGainTarget = clamp01(1 - proximity.nearest / 70) * 0.7 + Math.min(proximity.moving, 6) / 6 * 0.3;
    audio.update(0.3, {
      paused: state.paused || state.settingsOpen,
      weather: state.weather,
      night: state.night,
      playerSpeed: player.isDriving ? 0 : player.speed,
      driving: player.isDriving,
      throttle: keys.has('KeyW') || keys.has('KeyS')
    });
  } else if (audio.context) {
    audio.update(delta, {
      paused: state.paused || state.settingsOpen,
      weather: state.weather,
      night: state.night,
      playerSpeed: player.isDriving ? 0 : player.speed,
      driving: player.isDriving,
      throttle: keys.has('KeyW') || keys.has('KeyS')
    });
  }

  if (now - lastHudUpdate > 250) {
    lastHudUpdate = now;
    updateClockUi();
    const weatherLabel = document.querySelector('#weatherLabel');
    if (weatherLabel) weatherLabel.textContent = state.night && state.weather === 'clear' ? 'شب صاف' : WEATHER_LABELS[state.weather];
  }

  updateGfx(delta);
  features.update(delta, { playing: state.locked && !state.paused && !state.settingsOpen && !tower.ui.isOpen, night: state.night, weather: state.weather, hour: state.timeHours, indoors: tower.inside });
  if (state.mapOpen) drawMap();
  if (!window.__TIA_CAPTURE_MODE) {
    updateTreeLod(false);
    life.cullPedestrians(camera);
    updateGodRays();
    if (composer && QUALITY_PRESETS[state.qualityIndex].post) composer.render();
    else renderer.render(scene, camera);
  }
}

buildEnvMaps();

// Shop interiors, decorative stream and bridge share one instanced mesh (one draw call).
cityExtras.push(
  { sx: 4, sy: 0.02, sz: 34, x: 100, y: 0.04, z: 100, color: 0x2f6f8f, cast: false },
  { sx: 7, sy: 0.25, sz: 5, x: 100, y: 0.2, z: 100, color: 0x7a5a3a, cast: true }
);
{
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const extras = new THREE.InstancedMesh(geometry, material, cityExtras.length);
  extras.name = 'cityExtras';
  extras.userData = { stream: true, bridge: true, streamY: 0.04, bridgeY: 0.2, shops: shopInteriors.map(shop => shop.id) };
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  cityExtras.forEach((item, index) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.scale.set(item.sx, item.sy, item.sz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    extras.setMatrixAt(index, dummy.matrix);
    extras.setColorAt(index, color.setHex(item.color));
  });
  extras.instanceMatrix.needsUpdate = true;
  if (extras.instanceColor) extras.instanceColor.needsUpdate = true;
  extras.castShadow = true;
  extras.receiveShadow = true;
  scene.add(extras);
}

// ---- Touch controls (mobile) ----
if ('ontouchstart' in window) {
  const touchLayer = document.createElement('div');
  touchLayer.id = 'touchControls';
  touchLayer.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:42%;z-index:35;pointer-events:none;';
  const joyOuter = document.createElement('div');
  joyOuter.style.cssText = 'position:absolute;left:24px;bottom:24px;width:120px;height:120px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);pointer-events:auto;touch-action:none;';
  const joyKnob = document.createElement('div');
  joyKnob.style.cssText = 'position:absolute;left:45px;top:45px;width:30px;height:30px;border-radius:50%;background:rgba(139,108,255,.85);';
  joyOuter.appendChild(joyKnob);
  touchLayer.appendChild(joyOuter);
  const makeBtn = (label, code, right, bottom) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `position:absolute;right:${right}px;bottom:${bottom}px;width:62px;height:62px;border-radius:50%;border:2px solid rgba(255,255,255,.4);background:rgba(255,255,255,.12);color:#fff;font-size:11px;pointer-events:auto;touch-action:none;`;
    const start = (e) => { e.preventDefault(); keys.add(code); };
    const end = (e) => { e.preventDefault(); keys.delete(code); };
    b.addEventListener('touchstart', start, { passive: false });
    b.addEventListener('touchend', end, { passive: false });
    b.addEventListener('touchcancel', end, { passive: false });
    touchLayer.appendChild(b);
    return b;
  };
  makeBtn('پرش', 'Space', 24, 96);
  makeBtn('تعامل', keymap.interact, 96, 24);
  makeBtn('خودرو', keymap.vehicle, 168, 24);
  makeBtn('نقشه', keymap.map, 240, 24);
  document.body.appendChild(touchLayer);

  let joyTouch = null;
  let joyCenter = { x: 0, y: 0 };
  joyOuter.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    joyTouch = t.identifier;
    const r = joyOuter.getBoundingClientRect();
    joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, { passive: false });
  const updateJoy = (touch) => {
    if (!touch) return;
    const dx = touch.clientX - joyCenter.x;
    const dy = touch.clientY - joyCenter.y;
    const dist = Math.hypot(dx, dy);
    const max = 46;
    const kx = dist > max ? dx / dist * max : dx;
    const ky = dist > max ? dy / dist * max : dy;
    joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
    const dead = 12;
    keys.delete('KeyW'); keys.delete('KeyS'); keys.delete('KeyA'); keys.delete('KeyD');
    if (dy < -dead) keys.add('KeyW');
    if (dy > dead) keys.add('KeyS');
    if (dx < -dead) keys.add('KeyA');
    if (dx > dead) keys.add('KeyD');
  };
  joyOuter.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === joyTouch) updateJoy(t);
  }, { passive: false });
  const endJoy = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouch) {
        joyTouch = null;
        joyKnob.style.transform = 'translate(0,0)';
        keys.delete('KeyW'); keys.delete('KeyS'); keys.delete('KeyA'); keys.delete('KeyD');
      }
    }
  };
  joyOuter.addEventListener('touchend', endJoy, { passive: false });
  joyOuter.addEventListener('touchcancel', endJoy, { passive: false });
}
applyEnvironment();
animate();
