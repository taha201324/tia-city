// Small ground lights at crossroad crossings; they glow only at night.
// One InstancedMesh, rebuilt once. The Persian RTL status block sits above
// the bottom-left minimap, clear of the mission box (top left) and the
// control panel (right); the DOM is touched only when night changes, well
// below five HTML updates per second. No allocation inside update.
export function create({ THREE, group, city }) {
  const ROADS = [-140, -70, 0, 70, 140];
  const SIDEWALK = 8.7; // sidewalk centre from the road line (see gfx/README.md)
  const spots = [];
  for (const x of ROADS) {
    for (const z of ROADS) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = x + sx * SIDEWALK;
          const pz = z + sz * SIDEWALK;
          let clear = true;
          for (let i = 0; i < city.colliders.length; i++) {
            const col = city.colliders[i];
            if (px > col.minX - 1.5 && px < col.maxX + 1.5 &&
                pz > col.minZ - 1.5 && pz < col.maxZ + 1.5) {
              clear = false;
              break;
            }
          }
          if (clear) spots.push([px, 0.09, pz]);
        }
      }
    }
  }
  const matrix = new THREE.Matrix4();
  const material = new THREE.MeshStandardMaterial({
    color: 0x8cc9ff, emissive: 0x144a8c, emissiveIntensity: 0,
    roughness: 0.95, metalness: 0.1
  });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, Math.max(1, spots.length));
  mesh.count = spots.length;
  spots.forEach(([x, y, z], i) => mesh.setMatrixAt(i, matrix.makeScale(0.24, 0.18, 0.24).setPosition(x, y, z)));
  mesh.computeBoundingSphere();
  group.add(mesh);

  const hud = document.querySelector('#hud') || document.body;
  const status = document.createElement('div');
  status.dir = 'rtl';
  status.style.cssText =
    'position:fixed;left:24px;bottom:200px;width:210px;direction:rtl;text-align:right;' +
    'padding:6px 10px;font-family:Vazirmatn,system-ui,sans-serif;font-size:12px;' +
    'color:#dbe7f3;background:#0b1524c0;border:1px solid #ffffff22;border-radius:10px;' +
    'pointer-events:none;user-select:none;white-space:nowrap;z-index:14';
  status.textContent = 'چراغ‌های چهارراه: خاموش';
  // no on-screen label: graphics modules are visual only

  let previousNight = false;
  let lastHtml = 0;

  return {
    update(delta, { night, elapsed }) {
      if (night !== previousNight) {
        previousNight = night;
        material.emissiveIntensity = night ? 2 : 0;
        if (elapsed - lastHtml > 0.2) {
          lastHtml = elapsed;
          status.textContent = 'چراغ‌های چهارراه: ' + (night ? 'روشن' : 'خاموش');
        }
      }
    }
  };
}
