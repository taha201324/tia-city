import { applyPuddlePatch, surfaceDetail } from './wet-shader.js';
import { decimateByClustering } from './lod.js';
import { applyWindSway, windUniforms } from './wind-shader.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CITY_SIZE = 420;
const ROAD_LINES = [-140, -70, 0, 70, 140];
const ROAD_HALF = 7;
const SIDEWALK_CENTER = 8.7;
const CELL_CENTERS = [-105, -35, 35, 105];
const FACADE_TILE = 7;
const REAL_TREE_ASSETS = [
  { name: 'oak', url: new URL('../assets/trees/oak-tree.glb', import.meta.url).href, targetHeight: 7.1, scaleJitter: 0.09 },
  { name: 'birch', url: new URL('../assets/trees/birch-tree.glb', import.meta.url).href, targetHeight: 7.4, scaleJitter: 0.08 },
  { name: 'cypress', url: new URL('../assets/trees/italian-cypress.glb', import.meta.url).href, targetHeight: 8.1, scaleJitter: 0.07 }
];

function loadGLTFWithTimeout(loader, url, label, timeoutMs = 30000) {
  let timeoutId;
  return Promise.race([
    loader.loadAsync(url),
    new Promise((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(label + ' model timed out after ' + timeoutMs + 'ms')), timeoutMs);
    })
  ]).finally(() => clearTimeout(timeoutId));
}

function makeCanvas(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d'), size);
  return canvas;
}

function canvasTexture(canvas, { srgb = true, anisotropy = 8 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  return texture;
}

function makeSurfaceTexture(kind, variant = 0) {
  const canvas = makeCanvas(1024, (context, size) => {
    if (kind === 'asphalt') {
      context.fillStyle = '#34383c';
      context.fillRect(0, 0, size, size);
      for (let i = 0; i < 42000; i++) {
        const shade = 26 + Math.random() * 62;
        context.fillStyle = 'rgba(' + shade + ',' + shade + ',' + shade + ',' + (0.12 + Math.random() * 0.22) + ')';
        const grain = Math.random() * 2.5 + 0.25;
        context.fillRect(Math.random() * size, Math.random() * size, grain, grain);
      }
      context.strokeStyle = 'rgba(10,14,18,.4)';
      context.lineWidth = 2.5;
      for (let i = 0; i < 28; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.random() * 52 - 26, y + Math.random() * 75);
        context.stroke();
      }
      for (let i = 0; i < 18; i++) {
        context.strokeStyle = 'rgba(130,132,132,.12)';
        context.lineWidth = 1;
        context.beginPath();
        context.arc(Math.random() * size, Math.random() * size, 4 + Math.random() * 16, 0, Math.PI * 2);
        context.stroke();
      }
      // Large soft tonal patches, repaired strips, oil stains and darker wheel tracks.
      for (let i = 0; i < 26; i++) {
        const px = Math.random() * size;
        const py = Math.random() * size;
        const radius = 60 + Math.random() * 190;
        const gradient = context.createRadialGradient(px, py, 0, px, py, radius);
        const dark = Math.random() < 0.6;
        gradient.addColorStop(0, dark ? 'rgba(12,14,16,.2)' : 'rgba(150,152,150,.1)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = gradient;
        context.fillRect(px - radius, py - radius, radius * 2, radius * 2);
      }
      for (let i = 0; i < 7; i++) {
        const px = Math.random() * size;
        const py = Math.random() * size;
        context.fillStyle = 'rgba(18,20,22,' + (0.18 + Math.random() * 0.14) + ')';
        context.fillRect(px, py, 70 + Math.random() * 170, 16 + Math.random() * 44);
        context.strokeStyle = 'rgba(10,12,14,.5)';
        context.lineWidth = 2;
        context.strokeRect(px, py, 70 + Math.random() * 10, 20);
      }
      for (let i = 0; i < 9; i++) {
        context.fillStyle = 'rgba(8,8,10,.26)';
        context.beginPath();
        context.ellipse(Math.random() * size, Math.random() * size, 10 + Math.random() * 26, 5 + Math.random() * 12, Math.random() * 3, 0, Math.PI * 2);
        context.fill();
      }
      context.strokeStyle = 'rgba(8,10,12,.45)';
      context.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        let cx = Math.random() * size;
        let cy = Math.random() * size;
        context.beginPath();
        context.moveTo(cx, cy);
        for (let step = 0; step < 9; step++) {
          cx += (Math.random() - 0.5) * 34;
          cy += 10 + Math.random() * 26;
          context.lineTo(cx, cy);
        }
        context.stroke();
      }
    } else if (kind === 'concrete') {
      context.fillStyle = '#a2a29b';
      context.fillRect(0, 0, size, size);
      context.strokeStyle = 'rgba(42,46,48,.22)';
      context.lineWidth = 3;
      for (let p = 0; p <= size; p += 128) {
        context.beginPath();
        context.moveTo(p, 0);
        context.lineTo(p, size);
        context.stroke();
        context.beginPath();
        context.moveTo(0, p);
        context.lineTo(size, p);
        context.stroke();
      }
      for (let i = 0; i < 23000; i++) {
        const shade = 92 + Math.random() * 105;
        context.fillStyle = 'rgba(' + shade + ',' + shade + ',' + shade + ',.13)';
        const grain = Math.random() * 2.5 + 0.4;
        context.fillRect(Math.random() * size, Math.random() * size, grain, grain);
      }
      context.fillStyle = 'rgba(66,67,62,.06)';
      for (let i = 0; i < 28; i++) context.fillRect(Math.random() * size, 0, 8 + Math.random() * 30, size);
      // Every slab gets its own tone, lit top-left edge, dirt in the joints, stains and a few cracks.
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const tone = Math.random();
          context.fillStyle = tone < 0.5 ? 'rgba(30,32,34,' + (tone * 0.12) + ')' : 'rgba(235,235,225,' + ((tone - 0.5) * 0.14) + ')';
          context.fillRect(col * 128 + 3, row * 128 + 3, 122, 122);
          context.fillStyle = 'rgba(255,255,250,.1)';
          context.fillRect(col * 128 + 3, row * 128 + 3, 122, 3);
          context.fillRect(col * 128 + 3, row * 128 + 3, 3, 122);
          context.fillStyle = 'rgba(20,22,24,.16)';
          context.fillRect(col * 128 + 3, row * 128 + 123, 122, 3);
          context.fillRect(col * 128 + 123, row * 128 + 3, 3, 122);
        }
      }
      for (let i = 0; i < 40; i++) {
        const px = Math.random() * size;
        const py = Math.random() * size;
        const radius = 14 + Math.random() * 46;
        const gradient = context.createRadialGradient(px, py, 0, px, py, radius);
        gradient.addColorStop(0, 'rgba(40,36,30,.16)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = gradient;
        context.fillRect(px - radius, py - radius, radius * 2, radius * 2);
      }
      context.strokeStyle = 'rgba(30,32,34,.4)';
      context.lineWidth = 1.6;
      for (let i = 0; i < 14; i++) {
        let cx = Math.random() * size;
        let cy = Math.random() * size;
        context.beginPath();
        context.moveTo(cx, cy);
        for (let step = 0; step < 6; step++) {
          cx += (Math.random() - 0.5) * 30;
          cy += (Math.random() - 0.3) * 30;
          context.lineTo(cx, cy);
        }
        context.stroke();
      }
    } else if (kind === 'grass') {
      context.fillStyle = '#4c6544';
      context.fillRect(0, 0, size, size);
      for (let i = 0; i < 38000; i++) {
        const green = 58 + Math.random() * 78;
        context.fillStyle = 'rgba(' + (green * 0.68) + ',' + green + ',' + (green * 0.58) + ',.3)';
        context.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 2 + Math.random() * 5);
      }
    } else if (kind === 'facade') {
      const bases = ['#a17d68', '#a6acab', '#bfb6a6', '#85827d', '#9a8a76', '#84898a'];
      context.fillStyle = bases[variant % bases.length];
      context.fillRect(0, 0, size, size);
      if (variant === 4) {
        // Warm ashlar stone courses with staggered vertical joints.
        for (let row = 0; row < 10; row++) {
          const y = row * 102.4;
          context.fillStyle = row % 2 ? 'rgba(225,214,196,.1)' : 'rgba(56,48,40,.09)';
          context.fillRect(0, y, size, 102.4);
          context.strokeStyle = 'rgba(52,44,38,.34)';
          context.lineWidth = 3;
          context.beginPath(); context.moveTo(0, y); context.lineTo(size, y); context.stroke();
          const offset = row % 2 ? 0 : 128;
          for (let x = offset; x <= size; x += 256) {
            context.beginPath(); context.moveTo(x, y); context.lineTo(x, y + 102.4); context.stroke();
          }
        }
        for (let i = 0; i < 1600; i++) {
          const shade = 120 + Math.random() * 80;
          context.fillStyle = 'rgba(' + shade + ',' + (shade - 8) + ',' + (shade - 22) + ',.1)';
          context.fillRect(Math.random() * size, Math.random() * size, 2 + Math.random() * 8, 2 + Math.random() * 4);
        }
      } else if (variant === 5) {
        // Dark blue-grey vertical cladding panels with narrow shadow joints.
        for (let col = 0; col < 8; col++) {
          context.fillStyle = col % 2 ? 'rgba(24,28,30,.16)' : 'rgba(206,212,212,.08)';
          context.fillRect(col * 128, 0, 128, size);
          context.fillStyle = 'rgba(16,20,22,.4)';
          context.fillRect(col * 128, 0, 5, size);
          context.fillStyle = 'rgba(214,220,220,.09)';
          context.fillRect(col * 128 + 5, 0, 3, size);
        }
        for (let y = 0; y < size; y += 170) {
          context.fillStyle = 'rgba(12,18,24,.32)';
          context.fillRect(0, y, size, 4);
        }
        for (let i = 0; i < 1800; i++) {
          const shade = 90 + Math.random() * 90;
          context.fillStyle = 'rgba(' + shade + ',' + (shade + 4) + ',' + (shade + 6) + ',.08)';
          context.fillRect(Math.random() * size, Math.random() * size, 2 + Math.random() * 6, 2 + Math.random() * 10);
        }
      } else if (variant === 0) {
        const brickColors = ['#9b7866', '#a4826d', '#876857', '#b18b75', '#8e6e5f', '#a17c68'];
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
        context.fillStyle = '#b2b9ba';
        context.fillRect(0, 0, size, size);
        context.strokeStyle = 'rgba(45,55,60,.32)';
        context.lineWidth = 5;
        for (let x = 0; x <= size; x += 128) {
          context.beginPath(); context.moveTo(x, 0); context.lineTo(x, size); context.stroke();
        }
        for (let y = 0; y <= size; y += 96) {
          context.beginPath(); context.moveTo(0, y); context.lineTo(size, y); context.stroke();
        }
      } else if (variant === 2) {
        context.fillStyle = '#c6bcab';
        context.fillRect(0, 0, size, size);
        context.strokeStyle = 'rgba(82,73,62,.26)';
        context.lineWidth = 3;
        for (let y = 0; y < size; y += 128) {
          context.beginPath(); context.moveTo(0, y); context.lineTo(size, y); context.stroke();
        }
        for (let i = 0; i < 110; i++) {
          context.fillStyle = 'rgba(65,57,49,.05)';
          context.beginPath();
          context.ellipse(Math.random() * size, Math.random() * size, 4 + Math.random() * 25, 8 + Math.random() * 40, 0, 0, Math.PI * 2);
          context.fill();
        }
      } else {
        context.fillStyle = '#7d8286';
        context.fillRect(0, 0, size, size);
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
      // Weathering: rain streaks run down from the ledges and the base is dirtier.
      for (let i = 0; i < 70; i++) {
        const sx = Math.random() * size;
        const sy = Math.random() * size * 0.8;
        const length = 90 + Math.random() * 260;
        const streak = context.createLinearGradient(0, sy, 0, sy + length);
        streak.addColorStop(0, 'rgba(24,22,20,.16)');
        streak.addColorStop(1, 'rgba(24,22,20,0)');
        context.fillStyle = streak;
        context.fillRect(sx, sy, 2 + Math.random() * 7, length);
      }
      const grime = context.createLinearGradient(0, size * 0.8, 0, size);
      grime.addColorStop(0, 'rgba(30,26,22,0)');
      grime.addColorStop(1, 'rgba(30,26,22,.22)');
      context.fillStyle = grime;
      context.fillRect(0, size * 0.8, size, size * 0.2);
      for (let i = 0; i < 18000; i++) {
        const shade = 80 + Math.random() * 150;
        context.fillStyle = 'rgba(' + shade + ',' + shade + ',' + shade + ',.1)';
        context.fillRect(Math.random() * size, Math.random() * size, 1.4, 1.4);
      }
    }
  });
  return canvasTexture(canvas);
}

// Roughness map derived from the colour canvas: darker areas (oil, repairs, cracks, dirt) become
// smoother and polished or lighter areas rougher, so wet and dry light behaviour varies across a surface.
function makeRoughnessMapFromCanvas(sourceInput, floor = 0.55, range = 0.45, invert = false) {
  const source = sourceInput && sourceInput.image ? sourceInput.image : sourceInput;
  const data = source.getContext('2d').getImageData(0, 0, source.width, source.height).data;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d');
  const output = context.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < data.length; i += 4) {
    let lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
    if (invert) lum = 1 - lum;
    const value = Math.min(1, floor + Math.min(1, lum * 1.6) * range) * 255;
    output.data[i] = output.data[i + 1] = output.data[i + 2] = value;
    output.data[i + 3] = 255;
  }
  context.putImageData(output, 0, 0);
  return canvasTexture(canvas, { srgb: false });
}

function makeNormalMapFromCanvas(sourceInput, strength = 2.5) {
  const source = sourceInput && sourceInput.image ? sourceInput.image : sourceInput;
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
  return canvasTexture(canvas, { srgb: false });
}

function buildWindowAtlas(lit) {
  const columns = 4;
  const rows = 3;
  const cell = 128;
  const canvas = document.createElement('canvas');
  canvas.width = cell * columns;
  canvas.height = cell * rows;
  const context = canvas.getContext('2d');
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const x = col * cell;
      const y = row * cell;
      const variant = row * columns + col;
      context.save();
      context.beginPath();
      context.rect(x, y, cell, cell);
      context.clip();
      if (lit) {
        context.fillStyle = '#000000';
        context.fillRect(x, y, cell, cell);
        const warmth = ['#ffd58a', '#ffc46b', '#ffe2ad', '#f7b65a', '#ffd089', '#e8b06a', '#ffe7bd', '#ffcf7e', '#ffda9c', '#f9be78', '#ffe9c4', '#e6a860'][variant % 12];
        context.fillStyle = warmth;
        context.fillRect(x + 12, y + 12, cell - 24, cell - 24);
        const gradient = context.createLinearGradient(x, y, x, y + cell);
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, 'rgba(60,30,10,.45)');
        context.fillStyle = gradient;
        context.fillRect(x + 12, y + 12, cell - 24, cell - 24);
        context.fillStyle = '#c98645';
        context.fillRect(x + 20, y + 78, 34, 38);
        context.fillRect(x + 74, y + 86, 34, 30);
        // Curtains, a ceiling lamp glow and a shelf so lit rooms are not flat yellow squares.
        context.fillStyle = 'rgba(120,50,30,.45)';
        context.fillRect(x + 12, y + 12, 14, cell - 24);
        context.fillRect(x + cell - 26, y + 12, 14, cell - 24);
        const lamp = context.createRadialGradient(x + cell / 2, y + 16, 2, x + cell / 2, y + 16, 46);
        lamp.addColorStop(0, 'rgba(255,255,235,.8)');
        lamp.addColorStop(1, 'rgba(255,255,235,0)');
        context.fillStyle = lamp;
        context.fillRect(x + 12, y + 12, cell - 24, 60);
        context.fillStyle = 'rgba(90,50,20,.6)';
        context.fillRect(x + 30, y + 40, 24, 6);
        context.fillRect(x + 76, y + 36, 20, 6);
        context.fillStyle = '#000000';
        context.fillRect(x + cell / 2 - 4, y + 12, 8, cell - 24);
        context.fillRect(x + 12, y + 58, cell - 24, 7);
      } else {
        const frame = context.createLinearGradient(x, y, x, y + cell);
        frame.addColorStop(0, '#2b343c');
        frame.addColorStop(1, '#1d242a');
        context.fillStyle = frame;
        context.fillRect(x, y, cell, cell);
        const glass = context.createLinearGradient(x, y, x + cell, y + cell);
        const top = ['#93b8cf', '#7ea5c0', '#a3c4d6', '#6e94b0', '#8fb0b8', '#9cbfd8', '#7598ad', '#b0c8d2'][variant % 8];
        const bottom = ['#3b5a71', '#335068', '#46657c', '#2c465c', '#355259', '#3f6178', '#2d4757', '#45636d'][variant % 8];
        glass.addColorStop(0, top);
        glass.addColorStop(0.55, bottom);
        glass.addColorStop(1, '#263d4f');
        context.fillStyle = glass;
        context.fillRect(x + 12, y + 12, cell - 24, cell - 24);
        // Rooms seen through the glass: ceiling shadow, back wall, then curtains, blinds or furniture.
        context.fillStyle = 'rgba(20,24,30,.38)';
        context.fillRect(x + 12, y + 12, cell - 24, 16);
        context.fillStyle = 'rgba(214,200,176,.16)';
        context.fillRect(x + 12, y + 28, cell - 24, cell - 60);
        const room = variant % 4;
        if (room === 0) {
          context.fillStyle = ['rgba(150,70,64,.6)', 'rgba(70,96,140,.6)', 'rgba(196,170,110,.6)', 'rgba(90,130,98,.6)'][variant % 4];
          context.fillRect(x + 12, y + 12, 24, cell - 30);
          context.fillRect(x + cell - 36, y + 12, 24, cell - 30);
        } else if (room === 1) {
          context.fillStyle = 'rgba(232,230,220,.5)';
          for (let slat = 0; slat < 8; slat++) context.fillRect(x + 12, y + 14 + slat * 6, cell - 24, 3);
        } else if (room === 2) {
          context.fillStyle = 'rgba(30,26,24,.55)';
          context.fillRect(x + 22, y + 82, 40, 24);
          context.fillRect(x + 74, y + 66, 6, 40);
          context.beginPath();
          context.arc(x + 77, y + 62, 11, 0, Math.PI * 2);
          context.fill();
        } else {
          // Open venetian blinds and a warm desk lamp in the corner.
          context.fillStyle = 'rgba(228,224,212,.42)';
          for (let slat = 0; slat < 5; slat++) context.fillRect(x + 12, y + 16 + slat * 8, cell - 24, 4);
          const deskLamp = context.createRadialGradient(x + 96, y + 70, 1, x + 96, y + 70, 28);
          deskLamp.addColorStop(0, 'rgba(255,236,190,.75)');
          deskLamp.addColorStop(1, 'rgba(255,236,190,0)');
          context.fillStyle = deskLamp;
          context.fillRect(x + 64, y + 40, 56, 58);
        }
        context.fillStyle = 'rgba(255,255,255,.13)';
        context.beginPath();
        context.moveTo(x + 16, y + 18);
        context.lineTo(x + 58, y + 18);
        context.lineTo(x + 30, y + 104);
        context.lineTo(x + 16, y + 104);
        context.closePath();
        context.fill();
        context.fillStyle = '#1b232a';
        context.fillRect(x + cell / 2 - 4, y + 12, 8, cell - 24);
        context.fillRect(x + 12, y + 58, cell - 24, 7);
        context.fillStyle = 'rgba(10,18,26,.35)';
        context.fillRect(x, y + cell - 10, cell, 10);
      }
      context.restore();
    }
  }
  const texture = canvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.userData = { columns, rows };
  return texture;
}

function buildSignAtlas() {
  const names = ['MARKET', 'CAFE', 'BAKERY', 'STUDIO', 'OFFICE', 'BOOKS', 'PHARMACY', 'HOTEL'];
  const tones = ['#344d59', '#695844', '#785b50', '#405a62', '#4b5969', '#5b654d', '#4d5566', '#6a4b45'];
  const columns = 4;
  const rows = 2;
  const cellW = 256;
  const cellH = 128;
  const canvas = document.createElement('canvas');
  canvas.width = cellW * columns;
  canvas.height = cellH * rows;
  const context = canvas.getContext('2d');
  names.forEach((name, index) => {
    const x = (index % columns) * cellW;
    const y = Math.floor(index / columns) * cellH;
    context.fillStyle = tones[index];
    context.fillRect(x, y, cellW, cellH);
    context.strokeStyle = 'rgba(255,255,255,.35)';
    context.lineWidth = 6;
    context.strokeRect(x + 8, y + 8, cellW - 16, cellH - 16);
    context.fillStyle = '#f1ead8';
    context.font = '700 46px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(name, x + cellW / 2, y + cellH / 2 + 2, cellW - 36);
  });
  const texture = canvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.userData = { columns, rows };
  return texture;
}

function buildSkylineTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  context.fillStyle = '#c2beb4';
  context.fillRect(0, 0, size, size);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 64 + 12;
      const y = row * 64 + 14;
      context.fillStyle = '#26313a';
      context.fillRect(x, y, 40, 36);
      const glass = context.createLinearGradient(x, y, x, y + 36);
      glass.addColorStop(0, (row + col) % 5 === 0 ? '#c9a05a' : '#6f8fa5');
      glass.addColorStop(1, '#33485a');
      context.fillStyle = glass;
      context.fillRect(x + 3, y + 3, 34, 30);
      context.fillStyle = '#26313a';
      context.fillRect(x + 19, y + 3, 3, 30);
    }
  }
  for (let i = 0; i < 4000; i++) {
    const shade = 90 + Math.random() * 110;
    context.fillStyle = 'rgba(' + shade + ',' + shade + ',' + shade + ',.08)';
    context.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  return canvasTexture(canvas);
}

function buildSoftDisc(inner, outer) {
  const size = 128;
  const canvas = makeCanvas(size, context => {
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(0.55, outer);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });
  const texture = canvasTexture(canvas, { srgb: false });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function scaleBoxUV(geometry, width, height, depth, tile) {
  const uv = geometry.attributes.uv;
  if (!uv) return;
  // Non-indexed BoxGeometry vertex order: +X, -X, +Y, -Y, +Z, -Z (6 vertices each).
  for (let face = 0; face < 6; face++) {
    const uScale = face < 2 ? depth / tile : face < 4 ? width / tile : width / tile;
    const vScale = face < 2 ? height / tile : face < 4 ? depth / tile : height / tile;
    for (let v = 0; v < 6; v++) {
      const i = face * 6 + v;
      uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
    }
  }
  uv.needsUpdate = true;
}

function scalePlaneUV(geometry, repeatX, repeatY) {
  const uv = geometry.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY);
  uv.needsUpdate = true;
}

function scaledBox(width, height, depth, tile, x, y, z) {
  const geometry = new THREE.BoxGeometry(width, height, depth).toNonIndexed();
  scaleBoxUV(geometry, width, height, depth, tile);
  geometry.applyMatrix4(composeMatrix(x, y, z));
  return geometry;
}

function addVertexColor(geometry, color) {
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

function composeMatrix(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(sx, sy, sz)
  );
}

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1).toNonIndexed();
const UNIT_CYLINDER = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).toNonIndexed();

class GeometryBatch {
  constructor() {
    this.items = new Map();
  }

  add(key, geometry, matrix, color) {
    let clone = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (matrix) clone.applyMatrix4(matrix);
    if (color) addVertexColor(clone, color);
    if (!this.items.has(key)) this.items.set(key, []);
    this.items.get(key).push(clone);
    return this;
  }

  build(materials, castKeys = new Set(), receiveKeys = null) {
    const group = new THREE.Group();
    for (const [key, list] of this.items) {
      const material = materials[key];
      if (!material) continue;
      const merged = mergeGeometries(list, false);
      for (const geometry of list) geometry.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = castKeys.has(key);
      mesh.receiveShadow = receiveKeys ? receiveKeys.has(key) : true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
    }
    this.items.clear();
    return group;
  }
}

function planeQuad(batch, key, x, y, z, w, h, facing, uvRect, matrix) {
  const geometry = UNIT_PLANE.clone();
  if (uvRect) {
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uvRect.u0 + uv.getX(i) * uvRect.du, uvRect.v0 + uv.getY(i) * uvRect.dv);
    }
  }
  let ry = 0;
  if (facing === 'nz') ry = Math.PI;
  else if (facing === 'px') ry = Math.PI / 2;
  else if (facing === 'nx') ry = -Math.PI / 2;
  geometry.applyMatrix4(composeMatrix(x, y, z, w, h, 1, 0, ry, 0));
  if (matrix) geometry.applyMatrix4(matrix);
  batch.add(key, geometry);
  geometry.dispose();
}

export function buildCity(scene) {
  const colliders = [];
  const cellGroups = [];
  const animated = { pools: null };

  const asphaltCanvas = makeSurfaceTexture('asphalt');
  const roadNormal = makeNormalMapFromCanvas(asphaltCanvas, 3.0);
  const roadRoughness = makeRoughnessMapFromCanvas(asphaltCanvas, 0.58, 0.42);
  const concreteCanvas = makeSurfaceTexture('concrete');
  const concreteRoughness = makeRoughnessMapFromCanvas(concreteCanvas, 0.62, 0.38);
  const concreteNormal = makeNormalMapFromCanvas(concreteCanvas, 2.4);
  const grassTexture = makeSurfaceTexture('grass');
  const grassNormal = makeNormalMapFromCanvas(grassTexture, 1.2);
  const facadeTextures = [0, 1, 2, 3, 4, 5].map(index => {
    const map = makeSurfaceTexture('facade', index);
    return { map, normal: makeNormalMapFromCanvas(map.image, 1.6), rough: makeRoughnessMapFromCanvas(map.image, 0.74, 0.26, true) };
  });
  const windowAtlas = buildWindowAtlas(false);
  const windowLitAtlas = buildWindowAtlas(true);
  const signAtlas = buildSignAtlas();
  const poolTexture = buildSoftDisc('rgba(255,196,120,.85)', 'rgba(255,170,90,.22)');
  const skylineTexture = buildSkylineTexture();

  const materials = {
    road: new THREE.MeshStandardMaterial({ color: 0xffffff, map: asphaltCanvas, normalMap: roadNormal, normalScale: new THREE.Vector2(0.72, 0.72), roughnessMap: roadRoughness, roughness: 0.9, metalness: 0.04 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: 0xffffff, map: concreteCanvas, normalMap: concreteNormal, normalScale: new THREE.Vector2(0.5, 0.5), roughnessMap: concreteRoughness, roughness: 0.9 }),
    blockPaving: new THREE.MeshStandardMaterial({ color: 0xc9c6bd, map: concreteCanvas, normalMap: concreteNormal, normalScale: new THREE.Vector2(0.36, 0.36), roughnessMap: concreteRoughness, roughness: 0.93 }),
    curb: new THREE.MeshStandardMaterial({ color: 0xb9b7ae, roughness: 0.88 }),
    grass: new THREE.MeshStandardMaterial({ color: 0xffffff, map: grassTexture, normalMap: grassNormal, normalScale: new THREE.Vector2(0.22, 0.22), roughness: 1 }),
    facade0: new THREE.MeshStandardMaterial({ map: facadeTextures[0].map, normalMap: facadeTextures[0].normal, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: facadeTextures[0].rough, roughness: 0.87, metalness: 0.02, vertexColors: true }),
    facade1: new THREE.MeshStandardMaterial({ map: facadeTextures[1].map, normalMap: facadeTextures[1].normal, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: facadeTextures[1].rough, roughness: 0.82, metalness: 0.08, vertexColors: true }),
    facade2: new THREE.MeshStandardMaterial({ map: facadeTextures[2].map, normalMap: facadeTextures[2].normal, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: facadeTextures[2].rough, roughness: 0.88, metalness: 0.01, vertexColors: true }),
    facade3: new THREE.MeshStandardMaterial({ map: facadeTextures[3].map, normalMap: facadeTextures[3].normal, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: facadeTextures[3].rough, roughness: 0.8, metalness: 0.06, vertexColors: true }),
    facade4: new THREE.MeshStandardMaterial({ map: facadeTextures[4].map, normalMap: facadeTextures[4].normal, normalScale: new THREE.Vector2(0.5, 0.5), roughnessMap: facadeTextures[4].rough, roughness: 0.84, metalness: 0.02, vertexColors: true }),
    facade5: new THREE.MeshStandardMaterial({ map: facadeTextures[5].map, normalMap: facadeTextures[5].normal, normalScale: new THREE.Vector2(0.45, 0.45), roughnessMap: facadeTextures[5].rough, roughness: 0.72, metalness: 0.16, vertexColors: true }),
    window: new THREE.MeshStandardMaterial({ map: windowAtlas, roughness: 0.1, metalness: 0.46, envMapIntensity: 1.4 }),
    windowLit: new THREE.MeshStandardMaterial({ map: windowAtlas, emissiveMap: windowLitAtlas, emissive: 0xffc57a, emissiveIntensity: 0.02, roughness: 0.2, metalness: 0.25 }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.68 }),
    sign: new THREE.MeshStandardMaterial({ map: signAtlas, emissiveMap: signAtlas, emissive: 0xffffff, emissiveIntensity: 0.02, roughness: 0.7, metalness: 0.05 }),
    awning: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide }),
    shopGlass: new THREE.MeshPhysicalMaterial({ color: 0x7e9aa6, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.7, clearcoat: 1, envMapIntensity: 1.4 }),
    entrance: new THREE.MeshStandardMaterial({ color: 0x263a46, roughness: 0.3, metalness: 0.2 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x4f8ea2, roughness: 0.06, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.86, envMapIntensity: 1.35 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x8a6a4d, roughness: 0.84 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x5c4531, roughness: 1 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x3f6444, roughness: 0.95 }),
    roofDark: new THREE.MeshStandardMaterial({ color: 0x4a4f52, roughness: 0.9 }),
    skyline: new THREE.MeshStandardMaterial({ map: skylineTexture, roughness: 0.86, vertexColors: true }),
    lamp: new THREE.MeshBasicMaterial({ color: 0x6b5c40, toneMapped: false }),
    pool: new THREE.MeshBasicMaterial({ map: poolTexture, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }),
    bollard: new THREE.MeshStandardMaterial({ color: 0x3d4448, roughness: 0.5, metalness: 0.55 }),
    hydrant: new THREE.MeshStandardMaterial({ color: 0xb33a2e, roughness: 0.58, metalness: 0.2 })
  };
  // Manhole covers: one instanced draw call, placed on lane centres away from the intersections.
  const manholeSpots = [];
  {
    const spots = manholeSpots;
    for (const line of ROAD_LINES) {
      for (const centre of CELL_CENTERS) {
        spots.push([line + 2.4, centre + 13]);
        spots.push([centre - 13, line - 2.4]);
      }
    }
    const geometry = new THREE.CircleGeometry(0.46, 20);
    geometry.rotateX(-Math.PI / 2);
    const covers = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.55, metalness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), spots.length);
    const m = new THREE.Matrix4();
    spots.forEach(([x, z], i) => { m.makeTranslation(x, 0.014, z); covers.setMatrixAt(i, m); });
    covers.name = 'manhole-covers';
    covers.receiveShadow = true;
    scene.add(covers);
  }
  // Rain puddles (GLSL) on the road, sidewalks and block paving, driven by setWet().
  const wetUniform = { value: 0 };
  {
    // Neutral grey until the generated grain texture arrives.
    const neutral = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    neutral.needsUpdate = true;
    surfaceDetail.value = neutral;
    new THREE.TextureLoader().load('assets/textures/surface-detail.png', texture => {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      surfaceDetail.value = texture;
    }, undefined, () => {});
  }
  applyPuddlePatch(materials.road, wetUniform, { scale: 0.065, lo: 0.49, hi: 0.54, seed: 1, grain: 1.1 });
  applyPuddlePatch(materials.sidewalk, wetUniform, { scale: 0.1, lo: 0.53, hi: 0.58, seed: 2, grain: 0.7 });
  applyPuddlePatch(materials.blockPaving, wetUniform, { scale: 0.085, lo: 0.55, hi: 0.6, seed: 3 });

     const facadeColors = [0xa38b73, 0x8f989c, 0xb5aa95, 0x7f8990, 0xa88c72, 0x777470, 0xafa897, 0x8d7e6f, 0x9aa3a8, 0xc2b7a3, 0x6f7c86, 0xb8a08a];
  const trimColor = new THREE.Color(0xd9d5ca);
  const metalColor = new THREE.Color(0x39444c);

  function facadeKey(variant) { return 'facade' + (variant % 6); }

  function addBuilding(batch, farBatch, x, z, width, depth, height, index, sx, sz, side) {
    const variant = index % 6;
    const facadeColor = new THREE.Color(facadeColors[index % facadeColors.length]);
    const wallTile = FACADE_TILE;

    const bodyGeometry = new THREE.BoxGeometry(width, height, depth).toNonIndexed();
    scaleBoxUV(bodyGeometry, width, height, depth, wallTile);
    batch.add(facadeKey(variant), bodyGeometry, composeMatrix(x, height / 2, z), facadeColor);
    const farGeometry = new THREE.BoxGeometry(width, height, depth).toNonIndexed();
    scaleBoxUV(farGeometry, width, height, depth, wallTile);
    farBatch.add(facadeKey(variant), farGeometry, composeMatrix(x, height / 2, z), facadeColor);
    bodyGeometry.dispose();
    farGeometry.dispose();

    // Roof parapet + mechanical details.
    for (const [px, pz, pw, pd] of [
      [0, depth / 2, width + 0.3, 0.34], [0, -depth / 2, width + 0.3, 0.34],
      [width / 2, 0, 0.34, depth + 0.3], [-width / 2, 0, 0.34, depth + 0.3]
    ]) {
      batch.add('trim', UNIT_BOX, composeMatrix(x + px, height + 0.24, z + pz, pw, 0.48, pd), trimColor);
    }
    batch.add('metal', UNIT_BOX, composeMatrix(x - width * 0.2, height + 0.62, z + depth * 0.12, 1.5, 0.7, 1.1), metalColor);
    batch.add('metal', UNIT_BOX, composeMatrix(x - width * 0.2, height + 1.04, z + depth * 0.12, 1.15, 0.16, 0.85), new THREE.Color(0x59656d));
    if (height > 22) {
      batch.add('metal', UNIT_BOX, composeMatrix(x + width * 0.22, height + 1.2, z - depth * 0.18, 0.12, 2.4, 0.12), metalColor);
      batch.add('trim', UNIT_BOX, composeMatrix(x + width * 0.22, height + 2.45, z - depth * 0.18, 0.5, 0.12, 0.5), trimColor);
    }
    // Architectural variety by facade variant: projecting cornice, corner piers, stone plinth, roof tank, balconies.
    if (variant % 2 === 0) {
      batch.add('trim', UNIT_BOX, composeMatrix(x, height - 0.35, z, width + 0.9, 0.32, depth + 0.9), trimColor);
    }
    if (variant % 3 === 1) {
      for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        batch.add('trim', UNIT_BOX, composeMatrix(x + cx * (width / 2 - 0.06), height / 2, z + cz * (depth / 2 - 0.06), 0.62, height, 0.62), trimColor);
      }
    }
    if (variant % 3 === 2) {
      batch.add('trim', UNIT_BOX, composeMatrix(x, 0.55, z, width + 0.4, 1.1, depth + 0.4), trimColor.clone().multiplyScalar(0.8));
    }
    if (height > 16 && variant % 2 === 1) {
      batch.add('metal', UNIT_BOX, composeMatrix(x + width * 0.25, height + 2.0, z + depth * 0.2, 2.2, 1.9, 2.2), new THREE.Color(0x6b4f3a));
      for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
        batch.add('metal', UNIT_BOX, composeMatrix(x + width * 0.25 + lx, height + 0.55, z + depth * 0.2 + lz, 0.12, 1.1, 0.12), metalColor);
      }
    }
    if (variant === 3 && height > 12) {
      for (let level = 1; level * 3.05 + 4.1 < height - 2; level += 2) {
        batch.add('trim', UNIT_BOX, composeMatrix(x, 4.1 + level * 3.05 - 0.15, z + depth / 2 + 0.55, width * 0.7, 0.14, 1.1), trimColor);
        batch.add('metal', UNIT_BOX, composeMatrix(x, 4.1 + level * 3.05 + 0.3, z + depth / 2 + 1.05, width * 0.7, 0.9, 0.05), metalColor);
      }
    }

    if (height > 34) {
      const stepHeight = 3.2;
      const stepWidth = width * 0.62;
      const stepDepth = depth * 0.62;
      const stepGeometry = new THREE.BoxGeometry(stepWidth, stepHeight, stepDepth).toNonIndexed();
      scaleBoxUV(stepGeometry, stepWidth, stepHeight, stepDepth, wallTile);
      batch.add(facadeKey(variant), stepGeometry, composeMatrix(x, height + stepHeight / 2 + 0.05, z), facadeColor.clone().multiplyScalar(0.94));
      farBatch.add(facadeKey(variant), stepGeometry.clone(), composeMatrix(x, height + stepHeight / 2 + 0.05, z), facadeColor.clone().multiplyScalar(0.94));
      batch.add('trim', UNIT_BOX, composeMatrix(x, height + stepHeight + 0.2, z, stepWidth + 0.3, 0.34, stepDepth + 0.3), trimColor);
      stepGeometry.dispose();
    }

    const groundFloor = 4.1;
    const floorHeight = 3.05;
    const rows = Math.max(1, Math.floor((height - groundFloor - 0.9) / floorHeight));
    const colStep = width / Math.max(2, Math.round(width / 2.7));
    const sideColStep = depth / Math.max(2, Math.round(depth / 2.7));
    const winW = colStep * 0.5;
    const winH = 1.62;
    const atlasCols = windowAtlas.userData.columns;
    const atlasRows = windowAtlas.userData.rows;

    function addWindow(wx, wy, wz, ww, wh, facing, forceLit) {
      const variantIndex = Math.floor(Math.random() * atlasCols * atlasRows);
      const u0 = (variantIndex % atlasCols) / atlasCols;
      const v0 = 1 - (Math.floor(variantIndex / atlasCols) + 1) / atlasRows;
      const rect = { u0, v0, du: 1 / atlasCols, dv: 1 / atlasRows };
      const lit = forceLit !== undefined ? forceLit : Math.random() < 0.22;
      planeQuad(batch, lit ? 'windowLit' : 'window', wx, wy, wz, ww, wh, facing, rect);
    }

    for (let row = 0; row < rows; row++) {
      const y = groundFloor + 1.45 + row * floorHeight;
      const faceOffset = 0.035;
      const columns = Math.max(2, Math.round(width / 2.7));
      for (let col = 0; col < columns; col++) {
        const px = -width / 2 + (col + 0.5) * (width / columns);
        addWindow(x + px, y, z + depth / 2 + faceOffset, winW, winH, 'pz');
        addWindow(x + px, y, z - depth / 2 - faceOffset, winW, winH, 'nz');
      }
      const sideColumns = Math.max(2, Math.round(depth / 2.7));
      for (let col = 0; col < sideColumns; col++) {
        const pz = -depth / 2 + (col + 0.5) * (depth / sideColumns);
        addWindow(x + width / 2 + faceOffset, y, z + pz, winW, winH, 'px');
        addWindow(x - width / 2 - faceOffset, y, z + pz, winW, winH, 'nx');
      }
    }

    // Street-facing storefront on the cell side that faces the road along X.
    const fx = sx;
    const faceX = x + fx * (width / 2 + 0.06);
    const faceFacing = fx > 0 ? 'px' : 'nx';
    const isShop = index % 5 !== 0;
    if (isShop) {
      const panelW = depth * 0.27;
      const panelH = 2.35;
      planeQuad(batch, 'shopGlass', faceX, 1.5, z - depth * 0.19, panelW, panelH, faceFacing);
      planeQuad(batch, 'shopGlass', faceX, 1.5, z + depth * 0.19, panelW, panelH, faceFacing);
      planeQuad(batch, 'shopGlass', faceX, 1.3, z, 1.25, 2.3, faceFacing);
      batch.add('metal', UNIT_BOX, composeMatrix(x + fx * (width / 2 + 0.11), 2.78, z, 0.18, 0.22, depth * 0.78), metalColor);
      batch.add('metal', UNIT_BOX, composeMatrix(x + fx * (width / 2 + 0.1), 1.5, z - depth * 0.36, 0.12, 2.6, 0.14), metalColor);
      batch.add('metal', UNIT_BOX, composeMatrix(x + fx * (width / 2 + 0.1), 1.5, z + depth * 0.36, 0.12, 2.6, 0.14), metalColor);
      const signIndex = (index + variant) % 8;
      const signCols = signAtlas.userData.columns;
      const signRows = signAtlas.userData.rows;
      const signRect = {
        u0: (signIndex % signCols) / signCols,
        v0: 1 - (Math.floor(signIndex / signCols) + 1) / signRows,
        du: 1 / signCols,
        dv: 1 / signRows
      };
      planeQuad(batch, 'sign', x + fx * (width / 2 + 0.16), 3.55, z, depth * 0.66, 0.82, faceFacing, signRect);
      const awningColor = new THREE.Color([0x8a5c47, 0x51707a, 0x8a795b][index % 3]);
      batch.add('awning', UNIT_BOX, composeMatrix(x + fx * (width / 2 + 0.56), 3.02, z, 1.0, 0.1, depth * 0.78, 0, 0, -fx * 0.16), awningColor);
    } else {
      batch.add('entrance', UNIT_BOX, composeMatrix(x + fx * (width / 2 + 0.09), 1.25, z, 0.14, 2.35, 1.5), new THREE.Color(0xffffff));
      batch.add('metal', UNIT_BOX, composeMatrix(x + fx * (width / 2 + 0.16), 2.62, z, 0.42, 0.16, 2.1), metalColor);
    }

    // Recessed balconies on the back face.
    if (height > 13 && index % 3 !== 0) {
      const backX = x - fx * (width / 2 + 0.4);
      for (let row = 1; row < rows; row += 2) {
        const y = groundFloor + 0.35 + row * floorHeight;
        const bz = z + (index % 2 ? -depth * 0.2 : depth * 0.2);
        batch.add('trim', UNIT_BOX, composeMatrix(backX, y, bz, 0.8, 0.14, 2.3), trimColor);
        batch.add('metal', UNIT_BOX, composeMatrix(backX - fx * 0.36, y + 0.48, bz, 0.07, 0.09, 2.3), metalColor);
        for (const railZ of [-1.12, 1.12]) {
          batch.add('metal', UNIT_BOX, composeMatrix(backX, y + 0.25, bz + railZ, 0.07, 0.62, 0.07), metalColor);
        }
      }
    }

    // Air-conditioning units on some windows of the back face.
    for (let k = 0; k < 2; k++) {
      if ((index + k) % 3 !== 0) continue;
      const ay = groundFloor + 0.7 + ((index + k * 3) % Math.max(1, rows)) * floorHeight;
      const az = z + ((index + k) % 2 ? -depth * 0.28 : depth * 0.28);
      batch.add('metal', UNIT_BOX, composeMatrix(x - fx * (width / 2 + 0.2), ay, az, 0.36, 0.5, 0.72), new THREE.Color(0xc8cccd));
    }

    colliders.push({
      minX: x - width / 2 - 0.28,
      maxX: x + width / 2 + 0.28,
      minZ: z - depth / 2 - 0.28,
      maxZ: z + depth / 2 + 0.28,
      type: 'building',
      height
    });
    side.cellBuildings++;
  }

  function buildPark(scene, cx, cz, batch) {
    const parkGrassGeometry = new THREE.PlaneGeometry(46, 46);
    scalePlaneUV(parkGrassGeometry, 6, 6);
    const grass = new THREE.Mesh(parkGrassGeometry, materials.grass);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(cx, 0.055, cz);
    grass.receiveShadow = true;
    scene.add(grass);

    batch.add('sidewalk', scaledBox(3.4, 0.04, 43, 2.6, cx, 0.075, cz));
    batch.add('sidewalk', scaledBox(43, 0.04, 3.4, 2.6, cx, 0.078, cz));

    batch.add('trim', UNIT_CYLINDER, composeMatrix(cx, 0.4, cz, 7.4, 0.7, 7.4), trimColor);
    batch.add('trim', UNIT_CYLINDER, composeMatrix(cx, 1.06, cz, 1.1, 1.3, 1.1), trimColor);
    batch.add('trim', UNIT_CYLINDER, composeMatrix(cx, 1.76, cz, 2.1, 0.16, 2.1), trimColor);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.14, 28), materials.water);
    water.position.set(cx, 0.78, cz);
    scene.add(water);
    // Hedge frame around the lawn + flower beds.
    for (let side = -1; side <= 1; side += 2) {
      batch.add('hedge', UNIT_BOX, composeMatrix(cx, 0.45, cz + side * 22.4, 45.4, 0.82, 0.7), new THREE.Color(0xffffff));
      batch.add('hedge', UNIT_BOX, composeMatrix(cx + side * 22.4, 0.45, cz, 0.7, 0.82, 45.4), new THREE.Color(0xffffff));
    }
    const flowers = [0xc35a6b, 0xd9a84e, 0xb98bd6, 0xe0e0d0];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.3;
      const rx = cx + Math.cos(angle) * 12.5;
      const rz = cz + Math.sin(angle) * 12.5;
      batch.add('hedge', UNIT_BOX, composeMatrix(rx, 0.26, rz, 3.4, 0.4, 2.1), new THREE.Color(0xffffff));
      batch.add('awning', UNIT_BOX, composeMatrix(rx, 0.5, rz, 3.0, 0.16, 1.7), new THREE.Color(flowers[i % flowers.length]));
    }
    // Benches around the fountain.
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 + Math.PI / 8;
      const bx = cx + Math.cos(angle) * 9.8;
      const bz = cz + Math.sin(angle) * 9.8;
      const ry = -angle + Math.PI / 2;
      colliders.push({ minX: bx - 1.15, maxX: bx + 1.15, minZ: bz - 0.45, maxZ: bz + 0.45, type: 'bench' });
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      batch.add('wood', UNIT_BOX, composeMatrix(bx, 0.62, bz, 2.1, 0.13, 0.52, 0, ry, 0), new THREE.Color(0xffffff));
      batch.add('wood', UNIT_BOX, composeMatrix(bx - sin * 0.26 - 0.0, 0.98, bz - cos * 0.26, 2.1, 0.58, 0.12, 0, ry, 0), new THREE.Color(0xffffff));
      for (const along of [-0.78, 0.78]) {
        batch.add('metal', UNIT_BOX, composeMatrix(bx + cos * along, 0.3, bz - sin * along, 0.13, 0.6, 0.46, 0, ry, 0), metalColor);
      }
    }
  }

  function addGround() {
    const groundGeometry = new THREE.PlaneGeometry(CITY_SIZE, CITY_SIZE);
    scalePlaneUV(groundGeometry, 42, 42);
    const ground = new THREE.Mesh(groundGeometry, materials.grass);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.08;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  const groundBatch = new GeometryBatch();
  addGround();

  // Roads, sidewalks, curbs split into segments so nothing crosses an intersection.
  const segmentEdges = [-CITY_SIZE / 2, ...ROAD_LINES.flatMap(line => [line - ROAD_HALF, line + ROAD_HALF]), CITY_SIZE / 2];
  const segments = [];
  for (let i = 0; i < segmentEdges.length; i += 2) {
    const start = segmentEdges[i];
    const end = segmentEdges[i + 1];
    if (end - start > 1) segments.push([start, end]);
  }

  const sidewalkWidth = SIDEWALK_CENTER * 2 - ROAD_HALF - 0.12;
  for (const line of ROAD_LINES) {
    const verticalRoadGeometry = new THREE.PlaneGeometry(14, CITY_SIZE);
    scalePlaneUV(verticalRoadGeometry, 3.2, 96);
    const verticalRoad = new THREE.Mesh(verticalRoadGeometry, materials.road);
    verticalRoad.rotation.x = -Math.PI / 2;
    verticalRoad.position.set(line, 0.015, 0);
    verticalRoad.receiveShadow = true;
    scene.add(verticalRoad);
    const horizontalRoadGeometry = new THREE.PlaneGeometry(CITY_SIZE, 14);
    scalePlaneUV(horizontalRoadGeometry, 96, 3.2);
    const horizontalRoad = new THREE.Mesh(horizontalRoadGeometry, materials.road);
    horizontalRoad.rotation.x = -Math.PI / 2;
    horizontalRoad.position.set(0, 0.016, line);
    horizontalRoad.receiveShadow = true;
    scene.add(horizontalRoad);

    for (const [start, end] of segments) {
      const length = end - start;
      const middle = (start + end) / 2;
      for (const side of [-1, 1]) {
        groundBatch.add('sidewalk', scaledBox(sidewalkWidth, 0.07, length, 2.6, line + side * SIDEWALK_CENTER, 0.02, middle));
        groundBatch.add('curb', scaledBox(0.22, 0.24, length, 1.4, line + side * (ROAD_HALF + 0.11), 0.12, middle));
        groundBatch.add('sidewalk', scaledBox(length, 0.07, sidewalkWidth, 2.6, middle, 0.021, line + side * SIDEWALK_CENTER));
        groundBatch.add('curb', scaledBox(length, 0.24, 0.22, 1.4, middle, 0.121, line + side * (ROAD_HALF + 0.11)));
      }
    }
    for (const other of ROAD_LINES) {
      for (const sideX of [-1, 1]) {
        for (const sideZ of [-1, 1]) {
          groundBatch.add('sidewalk', scaledBox(3.4, 0.07, 3.4, 2.6, line + sideX * SIDEWALK_CENTER, 0.019, other + sideZ * SIDEWALK_CENTER));
        }
      }
    }
  }

  // Paved city blocks (under buildings) with park lawn excluded.
  for (const cx of CELL_CENTERS) {
    for (const cz of CELL_CENTERS) {
      if (cx === 35 && cz === 35) continue;
      groundBatch.add('blockPaving', scaledBox(56.2, 0.05, 56.2, 3.2, cx, 0.004, cz));
    }
  }
  const groundGroup = groundBatch.build(materials, new Set(), new Set(['sidewalk', 'curb', 'blockPaving']));
  scene.add(groundGroup);

  // Lane markings.
  const whiteMaterial = new THREE.MeshStandardMaterial({ color: 0xe9e6d9, roughness: 0.88 });
  const yellowMaterial = new THREE.MeshStandardMaterial({ color: 0xc8ad62, roughness: 0.88 });
  const whiteItems = [];
  const yellowItems = [];
  const crosswalkItems = [];
  // Deterministic wear: brightness fades on some painted marks and a few dashes are rubbed away.
  const paintWear = (seed, min = 0.74, span = 0.26) => {
    const n = Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
    return new THREE.Color().setScalar(min + n * span);
  };
  const paintLength = (seed) => 0.84 + (Math.abs(Math.sin(seed * 7.13) * 43758.5453) % 1) * 0.16;
  for (const line of ROAD_LINES) {
    for (const [start, end] of segments) {
      for (let along = start + 4; along <= end - 4; along += 9) {
        if ((Math.round(along) + line * 3) % 13 === 0) continue;
        const w = paintWear(along + line * 5);
        const len = 3.6 * paintLength(along * 0.37 + line);
        whiteItems.push({ p: [line + 3.3, 0.045, along], s: [0.13, 0.02, len], c: w });
        whiteItems.push({ p: [along, 0.046, line + 3.3], s: [len, 0.02, 0.13], c: paintWear(along * 0.5 + line * 7) });
        whiteItems.push({ p: [line - 3.3, 0.045, along], s: [0.13, 0.02, len], c: paintWear(along + line * 11) });
        whiteItems.push({ p: [along, 0.046, line - 3.3], s: [len, 0.02, 0.13], c: paintWear(along * 0.3 + line * 9) });
      }
      for (let along = start + 2; along <= end - 2; along += 6) {
        const yw = paintWear(along * 0.7 + line * 4, 0.8, 0.2);
        const ylen = 3.4 * paintLength(along * 0.23 + line * 2);
        yellowItems.push({ p: [line - 0.17, 0.047, along + 1.5], s: [0.1, 0.02, ylen], c: yw });
        yellowItems.push({ p: [line + 0.17, 0.047, along + 1.5], s: [0.1, 0.02, ylen], c: paintWear(along * 0.9 + line * 4, 0.8, 0.2) });
        yellowItems.push({ p: [along + 1.5, 0.048, line - 0.17], s: [ylen, 0.02, 0.1], c: paintWear(along * 0.4 + line * 8, 0.8, 0.2) });
        yellowItems.push({ p: [along + 1.5, 0.048, line + 0.17], s: [ylen, 0.02, 0.1], c: yw });
      }
    }
  }
  for (const x of ROAD_LINES) {
    for (const z of ROAD_LINES) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 10; i++) {
          const offset = -6.1 + i * 1.35;
          if ((i + x + z + side * 17) % 17 === 0) continue;
          const cw = paintWear(offset * 0.61 + x + z * 2 + side, 0.72, 0.28);
          crosswalkItems.push({ p: [x + offset, 0.052, z + side * 9.8], s: [0.72, 0.02, 0.72], c: cw });
          crosswalkItems.push({ p: [x + side * 9.8, 0.052, z + offset], s: [0.72, 0.02, 0.72], c: paintWear(offset * 0.43 + x * 2 + z + side, 0.72, 0.28) });
        }
      }
    }
  }
  function addInstances(parent, geometry, material, items, castShadow = false) {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      position.set(item.p[0], item.p[1], item.p[2]);
      quaternion.setFromEuler(new THREE.Euler(0, item.r || 0, 0));
      scale.set(item.s[0], item.s[1], item.s[2]);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
      if (item.c) mesh.setColorAt(i, item.c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return mesh;
  }
  addInstances(scene, UNIT_BOX, whiteMaterial, whiteItems);
  addInstances(scene, UNIT_BOX, yellowMaterial, yellowItems);
  addInstances(scene, UNIT_BOX, whiteMaterial, crosswalkItems);

  // Instanced street furniture: curb bollards near crossings and red fire hydrants along the central roads.
  const bollardItems = [];
  for (let i = 0; i < 28; i++) {
    const line = ROAD_LINES[i % ROAD_LINES.length];
    const side = i % 2 ? 1 : -1;
    const along = -56 + (i * 37) % 122;
    const mod = ((along % 70) + 70) % 70;
    if (mod < 13 || mod > 57) continue;
    bollardItems.push({ p: [line + side * 7.75, 0.5, along], s: [0.13, 1, 0.13] });
    bollardItems.push({ p: [along, 0.5, line + side * 7.75], s: [0.13, 1, 0.13] });
  }
  addInstances(scene, UNIT_CYLINDER, materials.bollard, bollardItems, true);
  const hydrantBodies = [];
  const hydrantCaps = [];
  for (const line of [-70, 0, 70]) {
    for (const along of [-52, -29, 29, 52]) {
      if (line !== 0 && Math.abs(along) > 55) continue;
      for (const side of [-1, 1]) {
        hydrantBodies.push({ p: [line + side * 7.75, 0.38, along], s: [0.24, 0.76, 0.24] });
        hydrantCaps.push({ p: [line + side * 7.75, 0.82, along], s: [0.3, 0.16, 0.3] });
        hydrantBodies.push({ p: [along, 0.38, line + side * 7.75], s: [0.24, 0.76, 0.24] });
        hydrantCaps.push({ p: [along, 0.82, line + side * 7.75], s: [0.3, 0.16, 0.3] });
      }
    }
  }
  addInstances(scene, UNIT_CYLINDER, materials.hydrant, hydrantBodies, true);
  addInstances(scene, UNIT_CYLINDER, materials.bollard, hydrantCaps, false);

  // Buildings per cell with near/far LOD.
  let buildingIndex = 0;
  for (const cx of CELL_CENTERS) {
    for (const cz of CELL_CENTERS) {
      const nearBatch = new GeometryBatch();
      const farBatch = new GeometryBatch();
      const side = { cellBuildings: 0 };
      if (cx === 35 && cz === 35) {
        buildPark(scene, cx, cz, nearBatch);
      } else if (cx === 105 && cz === 105) {
        // TIA LAB tower occupies this block; the tower module builds it.
        continue;
      } else {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const width = 12.8 + ((buildingIndex * 7) % 4) * 0.9;
            const depth = 12.6 + ((buildingIndex * 5) % 4) * 0.8;
            const heightOptions = [12, 16, 20, 25, 31, 38, 45, 28, 14, 22, 34, 18];
            const height = heightOptions[(buildingIndex * 5 + Math.abs(cx / 35) + Math.abs(cz / 35)) % heightOptions.length];
            const bx = cx + sx * 15.1;
            const bz = cz + sz * 15.1;
            // Keep the entire TIA LAB footprint clear. A neighbouring residential
            // building can otherwise overlap the tower facade even though its block
            // is technically a different city cell.
            const towerMin = 82;
            const towerMax = 128;
            const overlapsTower = bx - width / 2 < towerMax && bx + width / 2 > towerMin
              && bz - depth / 2 < towerMax && bz + depth / 2 > towerMin;
            // Keep a real plaza around TIA LAB, not just a zero-overlap rectangle.
            // This also removes the corner buildings that visually press against the facade.
            const nearestTowerX = Math.max(0, Math.abs(bx - 105) - width / 2 - 1.2);
            const nearestTowerZ = Math.max(0, Math.abs(bz - 105) - depth / 2 - 1.2);
            const insideTowerPlaza = Math.hypot(nearestTowerX, nearestTowerZ) < 52;
            if (overlapsTower || insideTowerPlaza) {
              buildingIndex++;
              continue;
            }
            addBuilding(nearBatch, farBatch, bx, bz, width, depth, height, buildingIndex, sx, sz, side);
            buildingIndex++;
          }
        }
      }
      const castKeys = new Set(['facade0', 'facade1', 'facade2', 'facade3', 'facade4', 'facade5', 'trim', 'metal', 'awning', 'hedge', 'wood', 'entrance', 'curb']);
      const nearGroup = nearBatch.build(materials, castKeys);
      const farGroup = farBatch.build(materials, new Set());
      farGroup.visible = false;
      scene.add(nearGroup);
      scene.add(farGroup);
      cellGroups.push({ cx, cz, nearGroup, farGroup, center: new THREE.Vector3(cx, 0, cz) });
    }
  }

  // Street lamps, trees, bins, bus stops, parked-car lane markings.
  const props = { lamps: [], lampArms: [], bulbs: [], pools: [], trunks: [], crowns: [], bins: [] };
  const inTowerClearance = (x, z) => x > 76 && x < 134 && z > 76 && z < 134;
  for (const line of ROAD_LINES) {
    for (const side of [-1, 1]) {
      for (const [start, end] of segments) {
        if (end - start < 24) continue;
        for (let along = start + 9; along <= end - 4; along += 27) {
          const lx = line + side * (SIDEWALK_CENTER + 1.15);
          if (!inTowerClearance(lx, along)) {
            props.lamps.push({ p: [lx, 2.75, along], s: [0.12, 5.5, 0.12] });
            props.lampArms.push({ p: [lx - side * 0.62, 5.42, along], s: [1.3, 0.08, 0.08] });
            props.bulbs.push({ p: [lx - side * 1.2, 5.34, along], s: [0.46, 0.12, 0.26] });
            props.pools.push({ p: [lx - side * 3.6, 0.062, along], s: [18, 1, 18] });
          }
          if (!inTowerClearance(along, lx)) {
            props.lamps.push({ p: [along, 2.75, lx], s: [0.12, 5.5, 0.12] });
            props.lampArms.push({ p: [along, 5.42, lx - side * 0.62], s: [0.08, 0.08, 1.3] });
            props.bulbs.push({ p: [along, 5.34, lx - side * 1.2], s: [0.26, 0.12, 0.46] });
            props.pools.push({ p: [along, 0.062, lx - side * 3.6], s: [18, 1, 18] });
          }

          const tx = line + side * (SIDEWALK_CENTER + 2.2);
          const tz = along + 13;
          if (tz < end - 2 && !inTowerClearance(tx, tz)) {
            props.trunks.push({ p: [tx, 1.55, tz], s: [0.26, 3.1, 0.26] });
            const crownColor = new THREE.Color().setHSL(0.27 + Math.random() * 0.06, 0.42 + Math.random() * 0.12, 0.25 + Math.random() * 0.08, THREE.SRGBColorSpace);
            props.crowns.push({ p: [tx, 3.9, tz], s: [1.5, 1.7, 1.45], c: crownColor });
            props.crowns.push({ p: [tx + 0.5, 3.5, tz + 0.3], s: [1.0, 1.1, 0.95], c: crownColor.clone().multiplyScalar(0.9) });
            props.crowns.push({ p: [tx - 0.45, 3.55, tz - 0.25], s: [0.95, 1.05, 0.9], c: crownColor.clone().multiplyScalar(0.95) });
          }

          if (tz < end - 2 && !inTowerClearance(tz, tx)) {
            props.trunks.push({ p: [tz, 1.55, tx], s: [0.26, 3.1, 0.26] });
            const crownColor = new THREE.Color().setHSL(0.27 + Math.random() * 0.06, 0.42 + Math.random() * 0.12, 0.25 + Math.random() * 0.08, THREE.SRGBColorSpace);
            props.crowns.push({ p: [tz, 3.9, tx], s: [1.5, 1.7, 1.45], c: crownColor });
            props.crowns.push({ p: [tz + 0.5, 3.5, tx + 0.3], s: [1.0, 1.1, 0.95], c: crownColor.clone().multiplyScalar(0.9) });
          }
        }
      }
    }
  }
  // Park trees.
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.4;
    const radius = 16 + (i % 3) * 1.6;
    const tx = 35 + Math.cos(angle) * radius;
    const tz = 35 + Math.sin(angle) * radius;
    props.trunks.push({ p: [tx, 1.7, tz], s: [0.32, 3.4, 0.32] });
    const crownColor = new THREE.Color().setHSL(0.28 + Math.random() * 0.05, 0.45, 0.27 + Math.random() * 0.07, THREE.SRGBColorSpace);
    props.crowns.push({ p: [tx, 4.4, tz], s: [1.9, 2.1, 1.85], c: crownColor });
    props.crowns.push({ p: [tx + 0.7, 3.9, tz + 0.35], s: [1.25, 1.35, 1.2], c: crownColor.clone().multiplyScalar(0.9) });
  }
  addInstances(scene, new THREE.CylinderGeometry(0.5, 0.62, 1, 8).toNonIndexed(), materials.metal, props.lamps, true);
  addInstances(scene, UNIT_BOX, materials.metal, props.lampArms, false);
  addInstances(scene, UNIT_BOX, materials.lamp, props.bulbs, false);
  const poolGeometry = new THREE.CircleGeometry(0.5, 20);
  poolGeometry.rotateX(-Math.PI / 2);
  const pools = addInstances(scene, poolGeometry, materials.pool, props.pools, false);
  if (pools) {
    pools.renderOrder = 2;
    pools.frustumCulled = false;
    animated.pools = pools;
  }
  for (const trunk of props.trunks) {
    colliders.push({ minX: trunk.p[0] - 0.35, maxX: trunk.p[0] + 0.35, minZ: trunk.p[2] - 0.35, maxZ: trunk.p[2] + 0.35, type: 'tree' });
  }
  for (const lamp of props.lamps) {
    colliders.push({ minX: lamp.p[0] - 0.25, maxX: lamp.p[0] + 0.25, minZ: lamp.p[2] - 0.25, maxZ: lamp.p[2] + 0.25, type: 'street-light' });
  }
  const fallbackTreeTrunks = addInstances(scene, new THREE.CylinderGeometry(0.5, 0.62, 1, 8).toNonIndexed(), materials.trunk, props.trunks, true);
  const fallbackTreeCrowns = addInstances(scene, new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), materials.foliage, props.crowns, true);
  const treePlacements = props.trunks.map((trunk, index) => {
    const hash = Math.abs(Math.round(trunk.p[0] * 13 + trunk.p[2] * 7 + index * 19));
    return {
      x: trunk.p[0],
      z: trunk.p[2],
      yaw: ((hash * 37) % 360) * Math.PI / 180,
      species: hash % REAL_TREE_ASSETS.length,
      jitter: 0.91 + (hash % 11) * 0.018
    };
  });
  let realTreesLoaded = false;
  let realTreeVariants = 0;
  let realTreeError = null;
  let treeLoadPromise = null;
  const treeLodRecords = [];
  const TREE_FAR_LOD2 = 75 * 75;
  const treeLodState = { x: Infinity, z: Infinity, fx: 0, fz: 0, drawn: 0, total: 0 };
  async function loadRealTrees() {
    if (treeLoadPromise) return treeLoadPromise;
    treeLoadPromise = (async () => {
      const loader = new GLTFLoader();
      const results = await Promise.allSettled(REAL_TREE_ASSETS.map(asset => loadGLTFWithTimeout(loader, asset.url, asset.name)));
      const successful = results
        .map((result, index) => result.status === 'fulfilled' ? { asset: REAL_TREE_ASSETS[index], gltf: result.value } : null)
        .filter(Boolean);
      if (successful.length === 0) {
        const failures = results.map((result, index) => result.status === 'rejected' ? REAL_TREE_ASSETS[index].name + ': ' + (result.reason?.message || String(result.reason)) : null).filter(Boolean);
        realTreeError = failures.join('; ') || 'No tree model could be loaded.';
        return false;
      }

      const bySpecies = new Map(successful.map((entry, index) => [REAL_TREE_ASSETS.indexOf(entry.asset), { ...entry, index }]));
      const placementsBySpecies = new Map(successful.map(entry => [REAL_TREE_ASSETS.indexOf(entry.asset), []]));
      treePlacements.forEach((placement, index) => {
        const destination = bySpecies.has(placement.species)
          ? placement.species
          : REAL_TREE_ASSETS.indexOf(successful[index % successful.length].asset);
        placementsBySpecies.get(destination).push(placement);
      });
      const sharedMaterials = new Map();
      for (const [species, chosen] of bySpecies) {
        const placements = placementsBySpecies.get(species) || [];
        if (!placements.length) continue;
        const root = chosen.gltf.scene;
        root.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(root);
        const sourceHeight = bounds.getSize(new THREE.Vector3()).y;
        if (!Number.isFinite(sourceHeight) || sourceHeight <= 0.1) continue;
        const scale = chosen.asset.targetHeight / sourceHeight;
        let meshIndex = 0;
        root.traverse(object => {
          if (!object.isMesh || !object.geometry || !object.material) return;
          const geometry = object.geometry.clone();
          geometry.applyMatrix4(object.matrixWorld);
          geometry.translate(0, -bounds.min.y, 0);
          const materialKey = chosen.asset.name + ':' + meshIndex++;
          let material = sharedMaterials.get(materialKey);
          if (!material) {
            material = Array.isArray(object.material)
              ? object.material.map(item => item.clone())
              : object.material.clone();
            const swayTarget = Array.isArray(material) ? material : [material];
            for (const item of swayTarget) applyWindSway(item, sourceHeight);
            sharedMaterials.set(materialKey, material);
          }
          const instances = new THREE.InstancedMesh(geometry, material, placements.length);
          instances.name = 'real-tree-' + chosen.asset.name;
          instances.castShadow = true;
          instances.receiveShadow = true;
          instances.frustumCulled = true;
          instances.onBeforeRender = () => { windUniforms.uTime.value = window.__TIA_CAPTURE_MODE ? 0 : performance.now() / 1000; };
          const matrix = new THREE.Matrix4();
          const position = new THREE.Vector3();
          const quaternion = new THREE.Quaternion();
          const scaling = new THREE.Vector3();
          for (let i = 0; i < placements.length; i++) {
            const item = placements[i];
            position.set(item.x, 0, item.z);
            quaternion.setFromEuler(new THREE.Euler(0, item.yaw, 0));
            const variation = item.jitter;
            scaling.setScalar(scale * variation);
            matrix.compose(position, quaternion, scaling);
            instances.setMatrixAt(i, matrix);
          }
          instances.instanceMatrix.needsUpdate = true;
          instances.computeBoundingSphere();
          instances.frustumCulled = false; // instance subset changes with the player, so cull per instance instead
          // Far version (vertex-clustered, ~10x fewer triangles, no shadows) for trees beyond ~75 m.
          const farGeometry = decimateByClustering(geometry, Math.max(0.35, sourceHeight * scale * 0.035));
          const farMesh = new THREE.InstancedMesh(farGeometry, material, placements.length);
          farMesh.name = 'real-tree-far-' + chosen.asset.name;
          farMesh.castShadow = false;
          farMesh.receiveShadow = false;
          farMesh.frustumCulled = false;
          farMesh.count = 0;
          treeLodRecords.push({ mesh: instances, farMesh, placements, matrices: new Float32Array(instances.instanceMatrix.array) });
          scene.add(instances);
          scene.add(farMesh);
        });
      }
      realTreeVariants = successful.length;
      realTreesLoaded = true;
      if (fallbackTreeTrunks) fallbackTreeTrunks.visible = false;
      if (fallbackTreeCrowns) fallbackTreeCrowns.visible = false;
      return true;
    })().catch(error => {
      realTreeError = error?.message || String(error);
      console.warn('TIA CITY realistic tree models could not be loaded:', realTreeError);
      return false;
    });
    return treeLoadPromise;
  }

  // Street bins & bus shelters (merged).
  const streetBatch = new GeometryBatch();
  for (const [bx, bz] of [[-10.1, -24], [10.1, 58], [-80.1, 28], [80.1, -96], [150.1, 82], [-150.1, -82]]) {
    colliders.push({ minX: bx - 0.45, maxX: bx + 0.45, minZ: bz - 0.45, maxZ: bz + 0.45, type: 'trash-bin' });
    streetBatch.add('metal', UNIT_CYLINDER, composeMatrix(bx, 0.55, bz, 0.62, 0.9, 0.62), new THREE.Color(0x4d6661));
    streetBatch.add('metal', UNIT_CYLINDER, composeMatrix(bx, 1.05, bz, 0.72, 0.12, 0.72), metalColor);
  }
  const busStops = [[10.3, -34, Math.PI / 2], [-10.3, 48, -Math.PI / 2], [78, 104.3, Math.PI], [-82, -104.3, 0]];
  for (const [x, z, rotation] of busStops) {
    colliders.push({ minX: x - 2.0, maxX: x + 2.0, minZ: z - 1.0, maxZ: z + 1.0, type: 'bus-stop' });
    const base = composeMatrix(x, 0, z, 1, 1, 1, 0, rotation, 0);
    streetBatch.add('metal', UNIT_BOX, base.clone().multiply(composeMatrix(-1.75, 1.45, -0.62, 0.1, 2.7, 0.1)), metalColor);
    streetBatch.add('metal', UNIT_BOX, base.clone().multiply(composeMatrix(1.75, 1.45, -0.62, 0.1, 2.7, 0.1)), metalColor);
    streetBatch.add('shopGlass', UNIT_BOX, base.clone().multiply(composeMatrix(-1.75, 1.42, 0.08, 0.05, 2.2, 1.25)), new THREE.Color(0xffffff));
    streetBatch.add('shopGlass', UNIT_BOX, base.clone().multiply(composeMatrix(1.75, 1.42, 0.08, 0.05, 2.2, 1.25)), new THREE.Color(0xffffff));
    streetBatch.add('metal', UNIT_BOX, base.clone().multiply(composeMatrix(0, 2.84, -0.1, 3.75, 0.16, 1.6)), metalColor);
    streetBatch.add('wood', UNIT_BOX, base.clone().multiply(composeMatrix(0, 0.66, 0.25, 2.5, 0.14, 0.5)), new THREE.Color(0xffffff));
  }
  scene.add(streetBatch.build(materials, new Set(['trim', 'metal', 'wood'])));

  // Parking bay markings next to the curbs of the central road.
  const parkingItems = [];
  for (let slot = 0; slot < 7; slot++) {
    const x = -104 + slot * 3.3;
    parkingItems.push({ p: [x, 0.054, -75.3], s: [0.1, 0.02, 5.2] });
  }
  addInstances(scene, UNIT_BOX, whiteMaterial, parkingItems);

  // Distant skyline ring for depth at the horizon.
  // These are reachable parts of the world, not a 2D backdrop: give them
  // physical bounds and keep their footprints clear of every road corridor.
  const skylineBatch = new GeometryBatch();
  for (let i = 0; i < 44; i++) {
    const angle = (i / 44) * Math.PI * 2 + 0.17;
    const radius = 168 + (i % 4) * 9;
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;
    const bw = 12 + (i % 5) * 3;
    const bd = 12 + (i % 3) * 4;
    const bh = 18 + ((i * 7) % 9) * 6;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const halfX = Math.abs(cos) * bw / 2 + Math.abs(sin) * bd / 2;
    const halfZ = Math.abs(sin) * bw / 2 + Math.abs(cos) * bd / 2;
    const roadClearance = ROAD_HALF + 0.75;
    const overlapsRoadX = ROAD_LINES.some(line =>
      bx + halfX > line - roadClearance && bx - halfX < line + roadClearance
    );
    const overlapsRoadZ = ROAD_LINES.some(line =>
      bz + halfZ > line - roadClearance && bz - halfZ < line + roadClearance
    );
    if (overlapsRoadX || overlapsRoadZ) continue;

    colliders.push({
      minX: bx - halfX - 0.28,
      maxX: bx + halfX + 0.28,
      minZ: bz - halfZ - 0.28,
      maxZ: bz + halfZ + 0.28,
      type: 'building',
      source: 'skyline',
      height: bh
    });

    const geometry = new THREE.BoxGeometry(bw, bh, bd).toNonIndexed();
    scaleBoxUV(geometry, bw, bh, bd, 9);
    skylineBatch.add('skyline', geometry, composeMatrix(bx, bh / 2, bz, 1, 1, 1, 0, angle, 0), new THREE.Color().setHex(facadeColors[i % facadeColors.length]).multiplyScalar(0.9));
    geometry.dispose();
  }
  const skylineGroup = skylineBatch.build(materials, new Set());
  skylineGroup.name = 'city-skyline-background';
  scene.add(skylineGroup);

  const state = {
    night: false,
    wet: false,
    lodDistance: 120,
    lampIntensity: 0,
    towerInteriorMode: false
  };

  function applyLampState() {
    const night = state.night;
    materials.lamp.color.setHex(night ? 0xffd28a : 0x776a52);
    materials.windowLit.emissiveIntensity = night ? 1.45 : 0.02;
    materials.window.envMapIntensity = night ? 0.55 : 1.35;
    materials.sign.emissiveIntensity = night ? 0.55 : 0.02;
    if (animated.pools) {
      materials.pool.opacity = night ? 0.78 : 0;
      animated.pools.visible = night;
    }
  }
  applyLampState();

  return {
    colliders,
    materials,
    manholeSpots,
    loadRealTrees,
    get realTreesLoaded() { return realTreesLoaded; },
    get realTreeVariants() { return realTreeVariants; },
    get realTreeError() { return realTreeError; },
    // Per-instance tree culling: only trees inside `radius` (and not far behind the camera) are uploaded
    // and drawn. Each real tree is 4.5-13k triangles, so this is the largest triangle saving in the city.
    updateTreeLOD(px, pz, fx, fz, radius, force = false) {
      if (!treeLodRecords.length) return;
      const moved = Math.hypot(px - treeLodState.x, pz - treeLodState.z);
      const turned = Math.hypot(fx - treeLodState.fx, fz - treeLodState.fz);
      if (!force && moved < 1.5 && turned < 0.06) return;
      treeLodState.x = px; treeLodState.z = pz; treeLodState.fx = fx; treeLodState.fz = fz;
      const r2 = radius * radius;
      let drawn = 0, total = 0;
      for (const record of treeLodRecords) {
        const array = record.mesh.instanceMatrix.array;
        const farArray = record.farMesh.instanceMatrix.array;
        let n = 0, nf = 0;
        for (let i = 0; i < record.placements.length; i++) {
          const item = record.placements[i];
          const dx = item.x - px, dz = item.z - pz;
          const d2 = dx * dx + dz * dz;
          total++;
          if (d2 > r2) continue;
          if (d2 > 3600 && dx * fx + dz * fz < -0.25 * Math.sqrt(d2)) continue; // behind the camera beyond 60 m
          if (d2 > TREE_FAR_LOD2) {
            farArray.set(record.matrices.subarray(i * 16, i * 16 + 16), nf * 16);
            nf++;
            continue;
          }
          array.set(record.matrices.subarray(i * 16, i * 16 + 16), n * 16);
          n++;
        }
        record.mesh.count = n;
        record.mesh.instanceMatrix.needsUpdate = true;
        record.farMesh.count = nf;
        record.farMesh.instanceMatrix.needsUpdate = true;
        drawn += n + nf;
      }
      treeLodState.drawn = drawn;
      treeLodState.total = total;
    },
    get treeLodStats() { return { drawn: treeLodState.drawn, total: treeLodState.total }; },
    get treeReady() { return treeLoadPromise; },
    setWet(enabled) {
      state.wet = enabled;
      wetUniform.value = enabled ? 1 : 0;
      windUniforms.uStrength.value = enabled ? 0.9 : 0.35;
      materials.road.roughness = enabled ? 0.32 : 0.9;
      materials.road.metalness = enabled ? 0.24 : 0.04;
      materials.road.color.setHex(enabled ? 0x7f8991 : 0xffffff);
      materials.road.envMapIntensity = enabled ? 1.6 : 1;
      materials.sidewalk.roughness = enabled ? 0.38 : 0.9;
      materials.sidewalk.color.setHex(enabled ? 0xa8b0b6 : 0xffffff);
      materials.sidewalk.envMapIntensity = enabled ? 1.7 : 1;
      materials.blockPaving.roughness = enabled ? 0.58 : 0.93;
      materials.blockPaving.color.setHex(enabled ? 0xa3acb2 : 0xc9c6bd);
    },
    setNight(enabled) {
      state.night = enabled;
      applyLampState();
    },
    setQuality(level) {
      state.lodDistance = level === 0 ? 150 : level === 1 ? 190 : level === 2 ? 260 : 320;
      materials.window.roughness = level === 0 ? 0.2 : 0.12;
      for (const cell of cellGroups) {
        cell.farGroup.visible = false;
        cell.nearGroup.visible = !state.towerInteriorMode;
      }
    },
    setTowerInteriorMode(enabled) {
      const active = Boolean(enabled);
      state.towerInteriorMode = active;
      for (const cell of cellGroups) {
        // All city block buildings are hidden while inside the tower.
        cell.nearGroup.visible = !active;
        cell.farGroup.visible = false;
      }
      // The distant skyline uses a separate scene-level batch, so hide it too.
      // Otherwise background blocks can still read as houses through interior gaps.
      skylineGroup.visible = !active;
    },
    get towerInteriorVisibility() {
      return {
        active: state.towerInteriorMode,
        visibleBuildingCells: cellGroups.filter(cell => cell.nearGroup.visible || cell.farGroup.visible).length,
        skylineVisible: skylineGroup.visible
      };
    },
    updateLOD(cameraPosition) {
      for (const cell of cellGroups) {
        if (state.towerInteriorMode) {
          cell.nearGroup.visible = false;
          cell.farGroup.visible = false;
          continue;
        }
        const distance = Math.hypot(cell.center.x - cameraPosition.x, cell.center.z - cameraPosition.z);
        const far = distance > state.lodDistance;
        cell.farGroup.visible = far;
        cell.nearGroup.visible = !far;
      }
    },
    get drawStats() {
      return { cells: cellGroups.length, colliders: colliders.length, buildings: buildingIndex };
    }
  };
}
