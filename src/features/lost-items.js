// Twenty glowing gems on the sidewalks; found ones are saved. KeyL shows the count.
export const ITEMS = [-61.3, 78.7].flatMap((x) => [-105, -35, 35, 105].map((z) => [x, z]))
  .concat([-105, -35, 35, 105].map((x) => [x, -61.3]))
  .concat([-105, -35, 35, 105].map((x) => [x, 61.3]))
  .concat([-105, -35, 35, 105].map((z) => [8.7, z]))
  .map(([x, z]) => ({ x, z }))
  // two spots fall on street furniture: move them a few metres along the sidewalk
  .map((p) => (p.x === 78.7 && p.z === 105 ? { x: p.x, z: 109 } : p.x === 8.7 && p.z === -35 ? { x: p.x, z: -31 } : p));

export function create(game) {
  const { THREE, scene, player, chip, save, shared, onKey, toast } = game;
  const found = new Set(String(save.get('lost-items', '')).split(',').filter(Boolean));
  const geometry = new THREE.OctahedronGeometry(0.3);
  const material = new THREE.MeshBasicMaterial({ color: 0xffd54a });
  const group = new THREE.Group();
  const gems = ITEMS.map((point, i) => {
    const gem = new THREE.Mesh(geometry, material);
    gem.position.set(point.x, 0.7, point.z);
    gem.visible = !found.has('item_' + i);
    group.add(gem);
    return gem;
  });
  scene.add(group);
  shared.objects = { ...shared.objects, gems: group };
  const box = chip();
  box.hidden = true;
  const count = () => `💎 ${found.size.toLocaleString('fa-IR')} از ${ITEMS.length.toLocaleString('fa-IR')}`;
  box.textContent = count();
  onKey('KeyL', () => { box.hidden = !box.hidden; });
  return {
    update(delta) {
      const p = player.isDriving ? player.inVehicle.group.position : player.position;
      for (let i = 0; i < gems.length; i++) {
        const gem = gems[i];
        if (!gem.visible) continue;
        gem.rotation.y += delta * 2;
        if (Math.hypot(p.x - gem.position.x, p.z - gem.position.z) > 1.2) continue;
        gem.visible = false;
        found.add('item_' + i);
        save.set('lost-items', [...found].join(','));
        box.textContent = count();
        toast('گوهر گمشده پیدا شد! ' + count());
      }
    }
  };
}
