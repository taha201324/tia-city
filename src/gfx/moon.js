// Textured moon with a soft additive halo, visible only at night and following the camera.
export function create({ THREE, group, camera, random }) {
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = moonCanvas.height = 256;
  const moonCtx = moonCanvas.getContext('2d');
  const base = moonCtx.createRadialGradient(104, 96, 12, 128, 128, 156);
  base.addColorStop(0, '#f5f4ec');
  base.addColorStop(0.68, '#cdd1d6');
  base.addColorStop(1, '#9aa1ab');
  moonCtx.fillStyle = base;
  moonCtx.fillRect(0, 0, 256, 256);

  // Dark maria patches.
  for (let i = 0; i < 10; i++) {
    const x = 30 + random() * 196;
    const y = 30 + random() * 196;
    const r = 16 + random() * 34;
    const patch = moonCtx.createRadialGradient(x, y, 0, x, y, r);
    patch.addColorStop(0, 'rgba(86,95,112,0.55)');
    patch.addColorStop(0.6, 'rgba(98,106,122,0.30)');
    patch.addColorStop(1, 'rgba(112,120,136,0)');
    moonCtx.fillStyle = patch;
    moonCtx.beginPath();
    moonCtx.arc(x, y, r, 0, Math.PI * 2);
    moonCtx.fill();
  }

  // Craters with darker bowls and lighter rims.
  for (let i = 0; i < 22; i++) {
    const x = 12 + random() * 232;
    const y = 12 + random() * 232;
    const r = 2 + random() * 8;
    moonCtx.fillStyle = 'rgba(88,96,110,0.30)';
    moonCtx.beginPath();
    moonCtx.arc(x, y, r, 0, Math.PI * 2);
    moonCtx.fill();
    moonCtx.strokeStyle = 'rgba(250,250,244,0.35)';
    moonCtx.lineWidth = 1 + random() * 1.5;
    moonCtx.beginPath();
    moonCtx.arc(x - r * 0.18, y - r * 0.18, r, 0, Math.PI * 2);
    moonCtx.stroke();
  }

  const moonTexture = new THREE.CanvasTexture(moonCanvas);
  moonTexture.colorSpace = THREE.SRGBColorSpace;

  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 128;
  const haloCtx = haloCanvas.getContext('2d');
  const glow = haloCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgba(210,225,255,1)');
  glow.addColorStop(0.28, 'rgba(170,200,255,0.48)');
  glow.addColorStop(0.6, 'rgba(130,170,255,0.14)');
  glow.addColorStop(1, 'rgba(110,150,255,0)');
  haloCtx.fillStyle = glow;
  haloCtx.fillRect(0, 0, 128, 128);

  const haloTexture = new THREE.CanvasTexture(haloCanvas);
  haloTexture.colorSpace = THREE.SRGBColorSpace;

  const pivot = new THREE.Group();
  pivot.name = 'moon-pivot';
  group.add(pivot);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(14, 24, 16),
    new THREE.MeshBasicMaterial({ map: moonTexture, fog: false, toneMapped: false })
  );
  moon.name = 'moon';
  pivot.add(moon);

  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(86, 86),
    new THREE.MeshBasicMaterial({
      map: haloTexture,
      color: 0xb8d2ff,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false
    })
  );
  halo.name = 'moon-halo';
  halo.position.z = -18;
  pivot.add(halo);

  const OFFSET = new THREE.Vector3(-118, 244, -151);
  pivot.position.copy(camera.position).add(OFFSET);
  pivot.lookAt(camera.position);
  group.visible = false;

  return {
    update(delta, { night, camera: activeCamera = camera } = {}) {
      pivot.position.copy(activeCamera.position).add(OFFSET);
      pivot.lookAt(activeCamera.position);
      group.visible = Boolean(night);
    }
  };
}
