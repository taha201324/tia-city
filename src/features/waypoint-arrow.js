// A small arrow ahead of the player pointing to the mission.
import { distance } from './kit.js';

export function create(game) {
  const { THREE, scene, player, shared } = game;
  const group = new THREE.Group();
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8b6cff, depthTest: false, transparent: true, opacity: 0.85 }));
  arrow.renderOrder = 20;
  group.add(arrow);
  scene.add(group);
  shared.objects = { ...shared.objects, arrow: group };
  return {
    update() {
      const target = shared.target;
      arrow.visible = Boolean(target) && !player.isDriving && distance(player.position, target) > 12;
      if (!arrow.visible) return;
      arrow.position.set(player.position.x - Math.sin(player.yaw) * 2.2, 0.75, player.position.z - Math.cos(player.yaw) * 2.2);
      arrow.rotation.y = Math.atan2(target.x - arrow.position.x, target.z - arrow.position.z);
    }
  };
}
