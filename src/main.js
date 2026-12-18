import * as THREE from 'three';
import { buildCity } from './world.js';
import { ThirdPersonPlayer } from './player.js';
import { CityLife } from './life.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc3df);
scene.fog = new THREE.Fog(0x9fc3df, 80, 340);
const camera = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, 0.1, 520);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.15));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.domElement.style.position = 'absolute';
renderer.domElement.style.inset = '0';
document.querySelector('#game').prepend(renderer.domElement);

const ambient = new THREE.HemisphereLight(0xdcecff, 0x64705c, 1.45);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffedcf, 2.25);
sun.position.set(-85, 125, 75);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -165;
sun.shadow.camera.right = 165;
sun.shadow.camera.top = 165;
sun.shadow.camera.bottom = -165;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 330;
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.025;
scene.add(sun);
scene.add(sun.target);

const city = buildCity(scene);
const player = new ThirdPersonPlayer(camera, city.colliders);
scene.add(player.object3D);
const life = new CityLife(scene);
const clock = new THREE.Clock();
const keys = new Set();
const qualityPresets = [
  { label: 'اقتصادی', pixelRatio: 0.85, shadows: false, shadowSize: 512, far: 250 },
  { label: 'متعادل', pixelRatio: 1.15, shadows: true, shadowSize: 1024, far: 360 },
  { label: 'بالاتر', pixelRatio: 1.45, shadows: true, shadowSize: 1536, far: 480 }
];
let qualityIndex = 1;
let locked = false;
let rainy = false;
let night = false;
let soundOn = false;
let audioContext = null;
let ambientSource = null;
let ambientGain = null;
let rainDrops = null;
let elapsed = 0;

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 1900);
}

function applyQuality() {
  const preset = qualityPresets[qualityIndex];
  renderer.setPixelRatio(Math.min(devicePixelRatio, preset.pixelRatio));
  renderer.shadowMap.enabled = preset.shadows;
  sun.castShadow = preset.shadows;
  sun.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
  sun.shadow.needsUpdate = true;
  camera.far = preset.far;
  camera.updateProjectionMatrix();
  scene.fog.far = preset.far * 0.82;
  city.setQuality(qualityIndex);
  document.querySelector('#qualityButton').textContent = 'گرافیک: ' + preset.label;
  renderer.setSize(innerWidth, innerHeight);
}

function cycleQuality() {
  qualityIndex = (qualityIndex + 1) % qualityPresets.length;
  applyQuality();
  showToast('کیفیت گرافیک: ' + qualityPresets[qualityIndex].label);
}

function setWeather() {
  rainy = !rainy;
  city.setWet(rainy);
  if (rainy && !rainDrops) {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 35;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMaterial = new THREE.PointsMaterial({ color: 0xb9d9ed, size: 0.065, transparent: true, opacity: 0.68, depthWrite: false });
    rainDrops = new THREE.Points(geometry, rainMaterial);
    rainDrops.frustumCulled = false;
    scene.add(rainDrops);
  }
  if (rainDrops) rainDrops.visible = rainy;
  document.querySelector('#weatherLabel').textContent = rainy ? 'بارانی' : night ? 'شب صاف' : 'آفتابی';
  document.querySelector('#weatherButton').textContent = rainy ? '☂' : '☀';
  showToast(rainy ? 'باران شروع شد' : 'هوا صاف شد');
}

function setTime() {
  night = !night;
  const target = night ? 0x101b31 : 0x9fc3df;
  scene.background.setHex(target);
  scene.fog.color.setHex(target);
  ambient.intensity = night ? 0.48 : 1.45;
  ambient.color.setHex(night ? 0x6379b8 : 0xdcecff);
  sun.intensity = night ? 0.12 : 2.25;
  sun.color.setHex(night ? 0x8199ff : 0xffedcf);
  city.setNight(night);
  document.querySelector('#clock').textContent = night ? '21:15' : '08:30';
  document.querySelector('#weatherLabel').textContent = rainy ? 'بارانی' : night ? 'شب صاف' : 'آفتابی';
  showToast(night ? 'شب فرا رسید' : 'صبح شد');
}

function toggleSound() {
  soundOn = !soundOn;
  document.querySelector('#soundButton').style.background = soundOn ? '#8b6cff' : '';
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (soundOn && AudioContextClass) {
    audioContext ||= new AudioContextClass();
    audioContext.resume();
    const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 3, audioContext.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * 0.22;
    ambientSource = audioContext.createBufferSource();
    ambientSource.buffer = buffer;
    ambientSource.loop = true;
    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    ambientGain = audioContext.createGain();
    ambientGain.gain.value = 0.035;
    ambientSource.connect(filter);
    filter.connect(ambientGain);
    ambientGain.connect(audioContext.destination);
    ambientSource.start();
    showToast('صدای ملایم محیط فعال شد');
  } else {
    if (ambientSource) {
      ambientSource.stop();
      ambientSource.disconnect();
      ambientSource = null;
    }
    showToast('صدای محیط خاموش شد');
  }
}

function startGame() {
  renderer.domElement.requestPointerLock();
}

document.querySelector('#startButton').addEventListener('click', startGame);
document.querySelector('#weatherButton').addEventListener('click', setWeather);
document.querySelector('#timeButton').addEventListener('click', setTime);
document.querySelector('#soundButton').addEventListener('click', toggleSound);
document.querySelector('#qualityButton').addEventListener('click', cycleQuality);
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  if (!locked) keys.clear();
  document.querySelector('#startScreen').classList.toggle('hidden', locked);
  document.querySelector('#bottomHint').textContent = locked ? 'WASD حرکت  |  Space پرش  |  Shift دویدن' : 'برای ادامه بازی کلیک کن';
});
document.addEventListener('pointerlockerror', () => showToast('مرورگر اجازه قفل موس را نداد'));
document.addEventListener('keydown', event => {
  if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  keys.add(event.code);
});
document.addEventListener('keyup', event => keys.delete(event.code));
document.addEventListener('mousemove', event => {
  if (locked) player.look(event.movementX, event.movementY);
});
renderer.domElement.addEventListener('click', () => {
  if (!locked && document.querySelector('#startScreen').classList.contains('hidden')) startGame();
});
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  applyQuality();
});

applyQuality();
window.TIA_CITY_TEST = {
  player,
  keys,
  get locked() { return locked; },
  set locked(value) { locked = value; },
  setWeather,
  setTime,
  cycleQuality,
  get qualityIndex() { return qualityIndex; }
};

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  elapsed += delta;
  player.update(delta, keys, locked);
  life.update(delta, elapsed, player.position);
  if (rainy && rainDrops) {
    const attribute = rainDrops.geometry.attributes.position;
    for (let i = 0; i < attribute.count; i++) {
      let y = attribute.getY(i) - delta * 23;
      if (y < 0) y = 30 + Math.random() * 5;
      attribute.setY(i, y);
    }
    rainDrops.position.x = player.position.x;
    rainDrops.position.z = player.position.z;
    attribute.needsUpdate = true;
  }
  renderer.render(scene, camera);
}

try {
  animate();
  document.querySelector('#loading').classList.add('hidden');
  document.querySelector('#hud').classList.remove('hidden');
} catch (error) {
  console.error(error);
  document.querySelector('#loading span').textContent = 'خطا در راه‌اندازی شهر. کنسول مرورگر را بررسی کن.';
}
