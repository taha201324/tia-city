// Original Persian billboards on a few roofs.
import { instanced, lit, buildings, pick } from './kit.js';

export function create({ THREE, group, city, random }) {
  const words = ['تیا سیتی', 'آزمایشگاه', 'کتاب بخوانیم', 'شهر سبز', 'لبخند بزن'];
  const roofs = pick(random, buildings(city).filter((b) => b.maxX - b.minX >= 9 && b.height < 40), words.length);
  const posts = [];
  roofs.forEach((b, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 192;
    const c = canvas.getContext('2d');
    c.fillStyle = ['#2d1e5f', '#0f4c5c', '#5f0f40', '#1b4332', '#7f3b00'][i];
    c.fillRect(0, 0, 512, 192);
    c.fillStyle = '#fff';
    c.font = 'bold 76px Tahoma, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.fillText(words[i], 256, 100);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
    const x = (b.minX + b.maxX) / 2, z = b.maxZ - 0.6;
    board.position.set(x, b.height + 2.4, z);
    group.add(board);
    posts.push({ p: [x - 2.8, b.height + 0.6, z - 0.1] }, { p: [x + 2.8, b.height + 0.6, z - 0.1] });
  });
  instanced(THREE, group, new THREE.BoxGeometry(0.15, 1.2, 0.15), lit(THREE, 0x42474d), posts);
  return {};
}
