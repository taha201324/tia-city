// A chest that gives one star per real day.
import { fa, distance, savedNumber } from './kit.js';

export function create(game) {
  const { THREE, scene, shared, player, save } = game;
  const spot = { x: -61.3, z: 12 };
  const group = new THREE.Group();
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1, 0.65, 0.65), new THREE.MeshBasicMaterial({ color: 0xb5782a }));
  chest.position.set(spot.x, 0.55, spot.z);
  group.add(chest);
  scene.add(group);
  shared.objects = { ...shared.objects, chest: group };
  const today = () => new Date().toDateString();
  return {
    update() {
      chest.visible = save.get('chest-day', '') !== today();
      if (!chest.visible || player.isDriving || distance(player.position, spot) > 1.8) return;
      save.set('chest-day', today());
      const stars = savedNumber(save, 'chest-stars', 0) + 1;
      save.set('chest-stars', stars);
      game.toast(`🎁 جایزه روزانه! ستاره ${fa(stars)}`);
    }
  };
}
