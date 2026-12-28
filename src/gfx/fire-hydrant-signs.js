// Small Persian direction signposts on free sidewalk corners (NW, NE, SW, SE).
// Faces are pre-rendered once onto 32x32 canvases; poles use one InstancedMesh.
import { instanced } from './kit.js';

const SIDEWALK_Y = 0.2;
const POLE_HEIGHT = 2.5;
const POLE_RADIUS = 0.05;
const SIGN_SIZE = 0.95;
const SIGN_Y = SIDEWALK_Y + 2.0;
const LAB_MIN = 80;
const LAB_MAX = 130;

const inLab = (x, z) => x > LAB_MIN && x < LAB_MAX && z > LAB_MIN && z < LAB_MAX;
const free = (city, x, z, clearance) => !city.colliders.some((c) =>
  x > c.minX - clearance && x < c.maxX + clearance && z > c.minZ - clearance && z < c.maxZ + clearance);

// Candidate sidewalk spots per corner: [x, z, yaw]. Yaw faces the adjacent road.
// Offsets are 8.7 m from a road centreline, at least 18 m from a crossroad.
const CORNERS = [
  {
    lines: ['شمال', 'غرب'],
    candidates: [
      [-78.7, -48, Math.PI / 2],
      [-61.3, -48, -Math.PI / 2],
      [-48, -78.7, 0],
      [-48, -61.3, Math.PI],
      [-8.7, -48, Math.PI / 2],
      [-48, -8.7, 0],
      [-148.7, -48, Math.PI / 2],
      [-48, -148.7, 0]
    ]
  },
  {
    lines: ['شمال', 'شرق'],
    candidates: [
      [78.7, -48, -Math.PI / 2],
      [61.3, -48, Math.PI / 2],
      [48, -78.7, 0],
      [48, -61.3, Math.PI],
      [8.7, -48, -Math.PI / 2],
      [48, -8.7, 0],
      [148.7, -48, -Math.PI / 2],
      [48, -148.7, 0]
    ]
  },
  {
    lines: ['جنوب', 'غرب'],
    candidates: [
      [-78.7, 48, Math.PI / 2],
      [-61.3, 48, -Math.PI / 2],
      [-48, 78.7, Math.PI],
      [-48, 61.3, 0],
      [-8.7, 48, Math.PI / 2],
      [-48, 8.7, Math.PI],
      [-148.7, 48, Math.PI / 2],
      [-48, 148.7, Math.PI]
    ]
  },
  {
    lines: ['جنوب', 'شرق'],
    candidates: [
      [78.7, 48, -Math.PI / 2],
      [61.3, 48, Math.PI / 2],
      [48, 78.7, Math.PI],
      [48, 61.3, 0],
      [8.7, 48, -Math.PI / 2],
      [48, 8.7, Math.PI],
      [148.7, 48, -Math.PI / 2],
      [48, 148.7, Math.PI]
    ]
  }
];

function makeSignTexture(THREE, lines) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#F8F8F8';
  ctx.fillRect(0, 0, 32, 32);
  ctx.strokeStyle = '#202020';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 10px Vazirmatn, Arial, sans-serif';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lines[0], 16, 11);
  ctx.fillText(lines[1], 16, 22);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function create({ THREE, group, city }) {
  // Pick one free, deterministic sidewalk spot per corner.
  const spots = [];
  for (const corner of CORNERS) {
    let chosen = null;
    for (const [x, z, yaw] of corner.candidates) {
      if (inLab(x, z) || !free(city, x, z, 1.2)) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 4)) continue;
      chosen = { x, z, yaw };
      break;
    }
    if (chosen) {
      chosen.lines = corner.lines;
      spots.push(chosen);
    }
  }

  // Pre-render each sign face once and reuse it every frame.
  const signGeometry = new THREE.PlaneGeometry(SIGN_SIZE, SIGN_SIZE);
  for (const spot of spots) {
    const texture = makeSignTexture(THREE, spot.lines);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.FrontSide,
      toneMapped: false
    });
    const sign = new THREE.Mesh(signGeometry, material);
    sign.position.set(
      spot.x + Math.sin(spot.yaw) * (POLE_RADIUS + 0.02),
      SIGN_Y,
      spot.z + Math.cos(spot.yaw) * (POLE_RADIUS + 0.02)
    );
    sign.rotation.y = spot.yaw;
    sign.name = 'fire-hydrant-sign';
    group.add(sign);
  }

  // All poles share one InstancedMesh (5 drawables total, ~40 triangles).
  const poleGeometry = new THREE.CylinderGeometry(POLE_RADIUS, POLE_RADIUS, POLE_HEIGHT, 6);
  const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x5b6066, roughness: 0.7, metalness: 0.35 });
  instanced(
    THREE,
    group,
    poleGeometry,
    poleMaterial,
    spots.map((spot) => ({
      p: [spot.x, SIDEWALK_Y + POLE_HEIGHT / 2, spot.z]
    })),
    'fire-hydrant-sign-poles'
  );

  return {};
}
