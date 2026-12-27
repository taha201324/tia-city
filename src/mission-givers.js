// Fixed mission-giver NPCs with floating markers. Talking to one (E) shows a short Persian line.
import * as THREE from 'three';

const GIVER_DATA = [
  { id: 'librarian', name: 'کتابدار شهر', x: 8.7, z: 30, lines: ['سلام! به کتابخانه شهر خوش آمدی.', 'برای کتاب‌های علمی به TIA LAB سر بزن.'] },
  { id: 'postman', name: 'پستچی', x: -8.7, z: -30, lines: ['سلام، بسته‌ای برای تو دارم.', 'سه بسته را در محله جمع کن.'] },
  { id: 'guide', name: 'راهنمای شهر', x: 8.7, z: -100, lines: ['خوش آمدی به شهر TIA.', 'نقشه را با M ببین.'] },
  { id: 'scientist', name: 'دانشمند', x: -8.7, z: 70, lines: ['سلام، من در TIA LAB پژوهش می‌کنم.', 'به آزمایشگاه‌ها سر بزن.'] }
];

const INTERACT_RADIUS = 3.0;

export function getGiverData() {
  return GIVER_DATA.map((item) => ({ ...item, lines: [...item.lines] }));
}

export function nearestGiver(givers, position, radius = INTERACT_RADIUS) {
  let best = null;
  let bestDistance = radius;
  for (const giver of givers) {
    const distance = Math.hypot(giver.x - position.x, giver.z - position.z);
    if (distance < bestDistance) {
      best = giver;
      bestDistance = distance;
    }
  }
  return best ? { giver: best, distance: bestDistance } : null;
}

export class MissionGivers {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'mission-givers';
    scene.add(this.group);
    this.givers = [];
    this.elapsed = 0;
    for (const data of GIVER_DATA) {
      const holder = new THREE.Group();
      holder.position.set(data.x, 0, data.z);
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.45, 1.5, 12),
        new THREE.MeshStandardMaterial({ color: 0x5a7fb8, roughness: 0.7 })
      );
      body.position.y = 0.75;
      body.castShadow = true;
      holder.add(body);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xf0d9c0, roughness: 0.6 })
      );
      head.position.y = 1.75;
      head.castShadow = true;
      holder.add(head);
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0x8b6cff, transparent: true, opacity: 0.9 })
      );
      marker.position.y = 2.6;
      holder.add(marker);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.05, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xc9b8ff, transparent: true, opacity: 0.7 })
      );
      ring.position.y = 2.6;
      ring.rotation.x = Math.PI / 2;
      holder.add(ring);

      this.group.add(holder);
      this.givers.push({
        id: data.id,
        name: data.name,
        x: data.x,
        z: data.z,
        lines: [...data.lines],
        lineIndex: 0,
        group: holder,
        marker,
        ring
      });
    }
  }

  update(delta) {
    this.elapsed += delta;
    for (const giver of this.givers) {
      giver.marker.position.y = 2.6 + Math.sin(this.elapsed * 2 + giver.x) * 0.15;
      giver.ring.rotation.z += delta * 1.5;
      giver.group.rotation.y = Math.sin(this.elapsed * 0.6 + giver.z) * 0.15;
    }
  }

  interact(position) {
    const found = nearestGiver(this.givers, position, INTERACT_RADIUS);
    if (!found) return null;
    const giver = found.giver;
    const line = giver.lines[giver.lineIndex % giver.lines.length];
    giver.lineIndex = (giver.lineIndex + 1) % giver.lines.length;
    return { type: 'mission-giver', giver: giver.id, name: giver.name, message: giver.name + ': ' + line };
  }
}
