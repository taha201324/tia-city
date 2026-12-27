// Soft halo around street lamps and a pool of light on the ground at night.
export function create({ THREE, group, city }) {
  const lamps = city.colliders.filter((c) => c.type === 'street-light')
    .map((c) => [(c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2]);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  const additive = { map, color: 0xffc677, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ ...additive, opacity: 0.22, polygonOffset: true, polygonOffsetFactor: -2 }), lamps.length);
  const matrix = new THREE.Matrix4();
  lamps.forEach(([x, z], i) => pool.setMatrixAt(i, matrix.makeTranslation(x, 0.24, z)));
  pool.computeBoundingSphere();
  group.add(pool);

  const positions = new Float32Array(lamps.flatMap(([x, z]) => [x, 5.6, z]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ ...additive, opacity: 0.55, size: 3.2 })));

  return {
    update(delta, { night }) {
      group.visible = night;
    }
  };
}
