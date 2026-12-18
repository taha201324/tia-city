import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildCity } from './world.js';
import { FirstPersonPlayer } from './player.js';
import { CityLife } from './life.js';

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc8d7e2, 110, 560);
const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.08, 1000);
scene.add(camera);
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
  logarithmicDepthBuffer: false
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.info.autoReset = true;
document.querySelector('#game').prepend(renderer.domElement);

const sky = new Sky();
sky.scale.setScalar(8000);
sky.material.uniforms.turbidity.value = 5.2;
sky.material.uniforms.rayleigh.value = 2.2;
sky.material.uniforms.mieCoefficient.value = 0.0048;
sky.material.uniforms.mieDirectionalG.value = 0.82;
scene.add(sky);

const sunVector = new THREE.Vector3();
function updateSky(isNight = false) {
  const elevation = isNight ? -7 : 31;
  const azimuth = isNight ? 215 : 205;
  sunVector.setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(90 - elevation),
    THREE.MathUtils.degToRad(azimuth)
  );
  sky.material.uniforms.sunPosition.value.copy(sunVector);
}
updateSky(false);

const ambient = new THREE.HemisphereLight(0xdcecff, 0x58574b, 1.65);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffedcf, 3.2);
sun.position.set(-85, 125, 75);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -110;
sun.shadow.camera.right = 110;
sun.shadow.camera.top = 110;
sun.shadow.camera.bottom = -110;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 280;
sun.shadow.bias = -0.00018;
sun.shadow.normalBias = 0.018;
sun.shadow.radius = 3;
scene.add(sun);
scene.add(sun.target);

const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();
const environmentScene = new THREE.Scene();
const environmentSky = sky.clone();
environmentSky.scale.setScalar(400);
environmentScene.add(environmentSky);
scene.environment = pmremGenerator.fromScene(environmentScene, 0.04, 0.1, 1000).texture;
environmentSky.material.dispose();
pmremGenerator.dispose();

const city = buildCity(scene);
const player = new FirstPersonPlayer(camera, city.colliders);
const life = new CityLife(scene);
const clock = new THREE.Clock();
const keys = new Set();

const qualityPresets = [
  { label: 'اقتصادی', pixelRatio: 0.85, shadows: false, shadowSize: 512, far: 280, post: false, ao: 0 },
  { label: 'متعادل', pixelRatio: 1.25, shadows: true, shadowSize: 1536, far: 480, post: false, ao: 0 },
  { label: 'فوق‌العاده', pixelRatio: 1.65, shadows: true, shadowSize: 3072, far: 720, post: true, ao: 0.75 },
  { label: 'RTX 5090', pixelRatio: 2.0, shadows: true, shadowSize: 4096, far: 1000, post: true, ao: 1.0 }
];
let qualityIndex = 1;
let locked = false;
let hasStarted = false;
let paused = false;
let rainy = false;
let night = false;
let soundOn = false;
let audioContext = null;
let ambientSource = null;
let engineOscillator = null;
let engineOvertone = null;
let engineGain = null;
let engineFilter = null;
let rainDrops = null;
let elapsed = 0;
let composer = null;
let ssaoPass = null;
let bloomPass = null;

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function createPostProcessing() {
  if (composer) return;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    ssaoPass = new SSAOPass(scene, camera, innerWidth, innerHeight);
    ssaoPass.kernelRadius = 16;
    ssaoPass.minDistance = 0.002;
    ssaoPass.maxDistance = 0.13;
    composer.addPass(ssaoPass);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.12, 0.38, 0.92);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch (error) {
    console.warn('Post-processing could not be initialized:', error);
    composer = null;
    ssaoPass = null;
    bloomPass = null;
  }
}

function applyQuality() {
  const preset = qualityPresets[qualityIndex];
  renderer.setPixelRatio(Math.min(devicePixelRatio, preset.pixelRatio));
  renderer.shadowMap.enabled = preset.shadows;
  sun.castShadow = preset.shadows;
  sun.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
  sun.shadow.needsUpdate = true;
  sun.shadow.camera.left = -Math.min(150, preset.far * 0.16);
  sun.shadow.camera.right = Math.min(150, preset.far * 0.16);
  sun.shadow.camera.top = Math.min(150, preset.far * 0.16);
  sun.shadow.camera.bottom = -Math.min(150, preset.far * 0.16);
  sun.shadow.camera.updateProjectionMatrix();
  camera.far = preset.far;
  camera.updateProjectionMatrix();
  scene.fog.far = preset.far * 0.78;
  city.setQuality(qualityIndex);
  if (preset.post) createPostProcessing();
  if (composer) {
    composer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(Math.min(devicePixelRatio, preset.pixelRatio));
    if (ssaoPass) ssaoPass.kernelRadius = preset.ao > 0.9 ? 21 : 15;
    if (bloomPass) bloomPass.strength = preset.ao > 0.9 ? 0.15 : 0.1;
  }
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
    const count = qualityIndex > 1 ? 3000 : 1100;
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
  updateSky(night);
  ambient.intensity = night ? 0.52 : 1.65;
  ambient.color.setHex(night ? 0x647bb4 : 0xdcecff);
  sun.intensity = night ? 0.04 : 3.2;
  sun.color.setHex(night ? 0x8199ff : 0xffedcf);
  city.setNight(night);
  scene.fog.color.setHex(night ? 0x111a2b : 0xc8d7e2);
  document.querySelector('#clock').textContent = night ? '21:15' : '08:30';
  document.querySelector('#weatherLabel').textContent = rainy ? 'بارانی' : night ? 'شب صاف' : 'آفتابی';
  showToast(night ? 'شب فرا رسید' : 'صبح شد');
}

function ensureAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return false;
  audioContext ||= new AudioContextClass();
  audioContext.resume().catch(() => {});
  return true;
}

function startEngineAudio() {
  if (!ensureAudioContext() || engineOscillator) return;
  engineOscillator = audioContext.createOscillator();
  engineOscillator.type = 'sawtooth';
  engineOscillator.frequency.value = 48;
  engineOvertone = audioContext.createOscillator();
  engineOvertone.type = 'triangle';
  engineOvertone.frequency.value = 96;

  engineFilter = audioContext.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 185;
  engineFilter.Q.value = 0.75;
  engineGain = audioContext.createGain();
  engineGain.gain.value = 0;

  const overtoneGain = audioContext.createGain();
  overtoneGain.gain.value = 0.16;
  engineOscillator.connect(engineFilter);
  engineOvertone.connect(overtoneGain);
  overtoneGain.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(audioContext.destination);
  engineOscillator.start();
  engineOvertone.start();
}

function updateEngineAudio() {
  if (!engineOscillator || !engineGain || !audioContext) return;
  const vehicle = player.inVehicle;
  const speed = vehicle ? Math.abs(vehicle.driveSpeed) : 0;
  const now = audioContext.currentTime;
  const targetFrequency = vehicle ? 43 + speed * 4.1 : 38;
  const targetGain = vehicle && !paused ? 0.012 + Math.min(speed / 23, 1) * 0.026 : 0;
  engineOscillator.frequency.setTargetAtTime(targetFrequency, now, 0.1);
  engineOvertone.frequency.setTargetAtTime(targetFrequency * 2.03, now, 0.12);
  engineFilter.frequency.setTargetAtTime(145 + speed * 17, now, 0.15);
  engineGain.gain.setTargetAtTime(targetGain, now, 0.12);
}

function stopEngineAudio() {
  if (engineGain && audioContext) {
    engineGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.035);
  }
  for (const oscillator of [engineOscillator, engineOvertone]) {
    if (!oscillator) continue;
    try { oscillator.stop(audioContext.currentTime + 0.12); } catch {}
    try { oscillator.disconnect(); } catch {}
  }
  if (engineGain) {
    try { engineGain.disconnect(); } catch {}
  }
  if (engineFilter) {
    try { engineFilter.disconnect(); } catch {}
  }
  engineOscillator = null;
  engineOvertone = null;
  engineGain = null;
  engineFilter = null;
}

function toggleSound() {
  soundOn = !soundOn;
  document.querySelector('#soundButton').style.background = soundOn ? '#8b6cff' : '';
  if (soundOn && ensureAudioContext()) {
    const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 3, audioContext.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * 0.22;
    ambientSource = audioContext.createBufferSource();
    ambientSource.buffer = buffer;
    ambientSource.loop = true;
    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    const gain = audioContext.createGain();
    gain.gain.value = 0.035;
    ambientSource.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);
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
  hasStarted = true;
  renderer.domElement.requestPointerLock();
}

function pauseGame() {
  if (!hasStarted || paused) return;
  paused = true;
  keys.clear();
  player.setCrouching(false);
  document.querySelector('#pauseScreen')?.classList.remove('hidden');
  document.querySelector('#bottomHint').textContent = 'بازی متوقف است';
  if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
  refreshKeyIndicators();
}

function resumeGame() {
  if (!hasStarted || !paused) return;
  renderer.domElement.requestPointerLock();
}

function updateControlPanel() {
  const panel = document.querySelector('#keyPanel');
  if (!panel) return;
  if (player.isDriving) {
    panel.dataset.mode = 'vehicle';
    panel.innerHTML = '<div class="key-panel-title">رانندگی</div><div class="key-row"><kbd data-code="KeyW">W</kbd><kbd data-code="KeyS">S</kbd><span>گاز / دنده عقب</span></div><div class="key-row"><kbd data-code="KeyA">A</kbd><kbd data-code="KeyD">D</kbd><span>فرمان</span></div><div class="key-row"><kbd data-code="Space">SPACE</kbd><span>ترمز</span></div><div class="key-row"><kbd data-code="KeyF">F</kbd><span>خروج از خودرو</span></div><div class="key-row"><kbd data-code="Escape">ESC</kbd><span>منوی مکث</span></div>';
  } else {
    panel.dataset.mode = 'on-foot';
    panel.innerHTML = '<div class="key-panel-title">کنترل شخصیت</div><div class="key-row"><kbd data-code="KeyW">W</kbd><kbd data-code="KeyA">A</kbd><kbd data-code="KeyS">S</kbd><kbd data-code="KeyD">D</kbd><span>حرکت</span></div><div class="key-row"><kbd data-code="ShiftLeft">SHIFT</kbd><span>دویدن</span></div><div class="key-row"><kbd data-code="Space">SPACE</kbd><span>پرش</span></div><div class="key-row"><kbd data-code="ControlLeft">CTRL</kbd><span>خم شدن</span></div><div class="key-row"><kbd data-code="KeyE">E</kbd><span>تعامل</span></div><div class="key-row"><kbd data-code="KeyF">F</kbd><span>ورود / خروج خودرو</span></div><div class="key-row"><kbd data-code="Escape">ESC</kbd><span>منوی مکث</span></div><div class="key-row mouse-row"><kbd data-code="Mouse">MOUSE</kbd><span>نگاه کردن</span></div>';
  }
  refreshKeyIndicators();
}

function refreshKeyIndicators() {
  document.querySelectorAll('#keyPanel [data-code]').forEach(key => {
    const code = key.dataset.code;
    const active = code === 'Mouse'
      ? locked
      : keys.has(code) || (code === 'ShiftLeft' && keys.has('ShiftRight')) || (code === 'ControlLeft' && keys.has('ControlRight'));
    key.classList.toggle('active', active);
  });
}

function toggleVehicle() {
  if (player.isDriving) {
    const vehicle = player.inVehicle;
    life.exitVehicle(vehicle);
    player.exitVehicle();
    stopEngineAudio();
    updateControlPanel();
    showToast('از خودرو خارج شدی');
    return;
  }
  const nearest = life.getNearestVehicle(player.position, 13);
  if (!nearest) {
    showToast('برای ورود، به یک خودروی نزدیک شو');
    return;
  }
  if (life.enterVehicle(nearest.vehicle) && player.enterVehicle(nearest.vehicle)) {
    startEngineAudio();
    updateControlPanel();
    showToast('خودرو آماده حرکت است');
  }
}

function interact() {
  if (player.isDriving) {
    showToast('برای تعامل پیاده شو');
    return;
  }
  const result = life.interact(player.position);
  showToast(result.message);
}

document.querySelector('#startButton').addEventListener('click', startGame);
document.querySelector('#weatherButton').addEventListener('click', setWeather);
document.querySelector('#timeButton').addEventListener('click', setTime);
document.querySelector('#soundButton').addEventListener('click', toggleSound);
document.querySelector('#qualityButton').addEventListener('click', cycleQuality);
document.querySelector('#resumeButton').addEventListener('click', resumeGame);
document.querySelector('#bottomHint').addEventListener('click', () => {
  if (hasStarted && !locked) renderer.domElement.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  if (!locked) {
    keys.clear();
    player.setCrouching(false);
  }
  if (locked) {
    hasStarted = true;
    paused = false;
    document.querySelector('#pauseScreen')?.classList.add('hidden');
    document.querySelector('#startScreen').classList.add('hidden');
    document.querySelector('#bottomHint').textContent = 'WASD حرکت  |  Shift دویدن  |  Space پرش  |  CTRL خم شدن  |  E تعامل  |  F خودرو';
  } else if (hasStarted) {
    document.querySelector('#startScreen').classList.add('hidden');
    if (!paused) pauseGame();
    document.querySelector('#bottomHint').textContent = paused ? 'بازی متوقف است' : 'برای ادامه به شهر کلیک کن';
  }
  refreshKeyIndicators();
});
document.addEventListener('pointerlockerror', () => showToast('مرورگر اجازه قفل موس را نداد'));
document.addEventListener('keydown', event => {
  if (event.code === 'Escape') {
    event.preventDefault();
    if (paused) resumeGame();
    else if (hasStarted) pauseGame();
    return;
  }
  if (paused) return;
  if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  keys.add(event.code);
  if (locked && !event.repeat) {
    if (event.code === 'ControlLeft' || event.code === 'ControlRight') player.setCrouching(true);
    if (event.code === 'KeyE') interact();
    if (event.code === 'KeyF') toggleVehicle();
  }
  refreshKeyIndicators();
});
document.addEventListener('keyup', event => {
  keys.delete(event.code);
  if (event.code === 'ControlLeft' || event.code === 'ControlRight') player.setCrouching(false);
  refreshKeyIndicators();
});
document.addEventListener('mousemove', event => {
  if (locked) player.look(event.movementX, event.movementY);
});
renderer.domElement.addEventListener('click', () => {
  if (hasStarted && !locked) renderer.domElement.requestPointerLock();
});

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) {
    composer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(Math.min(devicePixelRatio, qualityPresets[qualityIndex].pixelRatio));
  }
  applyQuality();
});

applyQuality();
updateControlPanel();
window.__TIA_CAPTURE_MODE = false;
window.TIA_CITY_TEST = {
  scene,
  camera,
  renderer,
  city,
  player,
  life,
  keys,
  get locked() { return locked; },
  set locked(value) {
    locked = value;
    if (value) hasStarted = true;
    refreshKeyIndicators();
  },
  setWeather,
  setTime,
  cycleQuality,
  toggleVehicle,
  interact,
  pauseGame,
  resumeGame,
  get paused() { return paused; },
  get engineAudioActive() { return Boolean(engineOscillator && engineGain); },
  get qualityIndex() { return qualityIndex; },
  get realPeopleLoaded() { return life.realPeopleLoaded; },
  get realPeopleError() { return life.realPeopleError; },
  get renderMode() { return composer ? 'postprocessed' : 'standard'; },
  renderOnce() {
    if (composer && qualityPresets[qualityIndex].post) composer.render();
    else renderer.render(scene, camera);
  },
  get state() { return { rainy, night, locked, paused, driving: player.isDriving, crouching: player.isCrouching }; }
};

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  if (!paused) {
    elapsed += delta;
    if (player.inVehicle) life.driveVehicle(player.inVehicle, delta, keys, player);
    player.update(delta, keys, locked);
    life.update(delta, elapsed, player.position);
  }
  updateEngineAudio();

  const activeSunRadius = qualityPresets[qualityIndex].far * 0.15;
  sun.position.set(player.position.x - activeSunRadius * 0.42, 105, player.position.z + activeSunRadius * 0.48);
  sun.target.position.set(player.position.x, 0, player.position.z);
  sun.target.updateMatrixWorld();

  if (!paused && rainy && rainDrops) {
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

  if (!window.__TIA_CAPTURE_MODE) {
    if (composer && qualityPresets[qualityIndex].post) composer.render();
    else renderer.render(scene, camera);
  }
}

try {
  animate();
  document.querySelector('#loading').classList.add('hidden');
  document.querySelector('#hud').classList.remove('hidden');
} catch (error) {
  console.error(error);
  document.querySelector('#loading span').textContent = 'خطا در راه‌اندازی شهر. کنسول مرورگر را بررسی کن.';
}
