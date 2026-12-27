// Copy the web game into desktop/game with Three.js and the font bundled, so it runs offline.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
rmSync(at('game'), { recursive: true, force: true });
for (const item of ['index.html', 'style.css', 'src', 'assets', 'CREDITS.md']) cpSync(at('../' + item), at('game/' + item), { recursive: true });
for (const dir of ['build', 'examples/jsm']) cpSync(at('node_modules/three/' + dir), at('game/vendor/three/' + dir), { recursive: true });
cpSync(at('node_modules/three/LICENSE'), at('game/vendor/three/LICENSE'));
cpSync(at('node_modules/@fontsource/vazirmatn'), at('game/vendor/vazirmatn'), { recursive: true });

const edit = (file, from, to) => {
  const text = readFileSync(at(file), 'utf8');
  if (!text.includes(from)) throw new Error(`${file}: expected "${from}"`);
  writeFileSync(at(file), text.replaceAll(from, to));
};
edit('game/index.html', 'https://cdn.jsdelivr.net/npm/three@0.170.0/', './vendor/three/');
const fonts = [400, 500, 600, 700, 800, 900].map((w) => `@import url('./vendor/vazirmatn/${w}.css');`).join('\n');
const css = readFileSync(at('game/style.css'), 'utf8').replace(/@import url\('https:\/\/fonts\.googleapis\.com[^']*'\);/, fonts);
writeFileSync(at('game/style.css'), css);
console.log('game prepared');
