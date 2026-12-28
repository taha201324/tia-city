import { access, readFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const required = [
  'index.html',
  'style.css',
  'src/main.js',
  'src/player.js',
  'src/world.js',
  'src/life.js',
  'src/sky-shader.js',
  'src/lod.js',
  'src/gpu-rain.js',
  'src/atmosphere-fx.js',
  'src/wet-shader.js',
  'src/wind-shader.js',
  'src/renderer-select.js',
  'src/tower.js',
  'assets/people/quaternius-human.glb',
  'assets/people/CC0-1.0.txt',
  'assets/textures/surface-detail.png',
  'tests/visual/run.mjs',
  'tests/traffic.mjs'
];

for (const file of required) {
  await access(path.join(root, file));
}

const html = await readFile(path.join(root, 'index.html'), 'utf8');
if (!html.includes('./src/main.js')) throw new Error('The browser entry point is not linked from index.html');
if (!html.includes('three/addons/')) throw new Error('The Three.js addons import map is missing');

const glb = await stat(path.join(root, 'assets/people/quaternius-human.glb'));
if (glb.size < 100_000) throw new Error('The bundled rigged human asset is missing or unexpectedly small');

const jsFiles = ['src/main.js', 'src/player.js', 'src/world.js', 'src/life.js', 'src/sky-shader.js', 'src/lod.js', 'src/gpu-rain.js', 'src/atmosphere-fx.js', 'src/wet-shader.js', 'src/wind-shader.js', 'src/renderer-select.js', 'src/traffic.js', 'src/tower.js', 'src/mission-givers.js', 'src/dialog.js', 'tests/smoke.mjs', 'tests/tower.mjs', 'tests/traffic.mjs', 'tests/visual/run.mjs', 'tests/visual/inspect.mjs', 'tests/visual/report.mjs'];
for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || `Syntax validation failed: ${file}`);
}

console.log('TIA CITY static build verification passed.');
console.log(`Verified ${required.length} required files, ${jsFiles.length} JavaScript modules and ${glb.size.toLocaleString()} bundled GLB bytes.`);
