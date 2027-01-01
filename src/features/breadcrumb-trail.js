// Glowing dots showing the last 60 m walked (key U).

export function isTrailStep(distanceMoved) {
  return Number.isFinite(distanceMoved) && distanceMoved >= 2 && distanceMoved <= 3;
}

export function create(game) {
  const { THREE, scene, player, shared } = game;
  const COUNT = 30;
  const group = new THREE.Group();
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 6, 4), new THREE.MeshBasicMaterial({ color: 0x7ee0ff }), COUNT);
  dots.count = 0;
  dots.frustumCulled = false;
  dots.visible = false;
  group.add(dots);
  scene.add(group);
  shared.objects = { ...shared.objects, trail: group };
  const matrix = new THREE.Matrix4();
  let next = 0, lx = Infinity, lz = Infinity;
  game.onKey('KeyU', () => {
    dots.visible = !dots.visible;
    game.toast(dots.visible ? 'رد پا روشن شد' : 'رد پا خاموش شد');
  });
  return {
    update() {
      const p = player.isDriving ? player.inVehicle.group.position : player.position;
      if (player.isDriving) {
        lx = p.x;
        lz = p.z;
        return;
      }
      const moved = Math.hypot(p.x - lx, p.z - lz);
      if (!isTrailStep(moved)) {
        if (!Number.isFinite(moved) || moved > 3) { lx = p.x; lz = p.z; }
        return;
      }
      lx = p.x;
      lz = p.z;
      dots.setMatrixAt(next, matrix.makeTranslation(lx, 0.3, lz));
      next = (next + 1) % COUNT;
      dots.count = Math.min(COUNT, dots.count + 1);
      dots.instanceMatrix.needsUpdate = true;
    }
  };
}
