import * as THREE from 'three';
import { buildCity } from './world.js';
import { FirstPersonPlayer } from './player.js';
import { CityLife } from './life.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc3df);
scene.fog = new THREE.Fog(0x9fc3df, 90, 360);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 650);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.querySelector('#game').prepend(renderer.domElement);

const ambient = new THREE.HemisphereLight(0xdcecff, 0x64705c, 1.55);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffedcf, 2.4);
sun.position.set(-65, 110, 45);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -125;
sun.shadow.camera.right = 125;
sun.shadow.camera.top = 125;
sun.shadow.camera.bottom = -125;
sun.shadow.bias = -0.00025;
scene.add(sun);
scene.add(sun.target);

const city = buildCity(scene);
const player = new FirstPersonPlayer(camera, city.colliders);
const life = new CityLife(scene);
const clock = new THREE.Clock();
const keys = new Set();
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

function setWeather() {
  rainy = !rainy;
  city.setWet(rainy);
  if (rainy && !rainDrops) {
    const count = 1500;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 35;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color: 0xb9d9ed, size: 0.075, transparent: true, opacity: 0.72 });
    rainDrops = new THREE.Points(geometry, material);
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
  ambient.intensity = night ? 0.42 : 1.55;
  ambient.color.setHex(night ? 0x6379b8 : 0xdcecff);
  sun.intensity = night ? 0.12 : 2.4;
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
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  document.querySelector('#startScreen').classList.toggle('hidden', locked);
  document.querySelector('#bottomHint').textContent = locked ? 'در شهر قدم بزن و اطرافت را کشف کن' : 'برای ادامه بازی کلیک کن';
});
document.addEventListener('keydown', event => {
  keys.add(event.code);
  if (event.code === 'Escape') keys.clear();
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
});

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