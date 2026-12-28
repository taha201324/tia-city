// A personal marker: KeyB drops it where you are, KeyB again removes it.
export function create(game) {
  const { THREE, scene, player, chip, shared, onKey, toast } = game;
  // the group is shown and hidden by the loader; the pole inside is ours
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 7, 8),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.7 })
  );
  pole.position.y = 3.5;
  pole.visible = false;
  group.add(pole);
  scene.add(group);
  shared.objects = { ...shared.objects, waypoint: group };
  const box = chip();
  box.hidden = true;
  let shown = -1;
  const position = () => (player.isDriving ? player.inVehicle.group.position : player.position);
  onKey('KeyB', () => {
    pole.visible = !pole.visible;
    box.hidden = !pole.visible;
    shown = -1;
    if (pole.visible) group.position.set(position().x, 0, position().z);
    toast(pole.visible ? 'نقطه شخصی گذاشته شد' : 'نقطه شخصی برداشته شد');
  });
  return {
    update() {
      if (!pole.visible) return;
      const metres = Math.round(Math.hypot(position().x - group.position.x, position().z - group.position.z));
      if (metres === shown) return;
      shown = metres;
      box.textContent = `📍 نقطه من: ${metres.toLocaleString('fa-IR')} متر`;
    }
  };
}
