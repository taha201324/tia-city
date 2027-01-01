// A telescope that tells night-sky facts, only after dark.
import { distance } from './kit.js';

export const SPOT = { x: -8.7, z: -35 };

export function shouldAnnounceSkyFact(near, wasNear, night, wasNight) {
  return Boolean(near && (!wasNear || (night && !wasNight)));
}
const FACTS = ['ماه هر سال کمی از زمین دورتر می‌شود.', 'نور خورشید حدود هشت دقیقه در راه است.', 'سیاره زهره از زمین بسیار درخشان دیده می‌شود.',
  'ستاره‌ها به خاطر جو زمین چشمک می‌زنند.', 'کهکشان ما راه شیری نام دارد.'];

export function create(game) {
  const { THREE, scene, player, shared, toast } = game;
  const group = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.1, 10), new THREE.MeshBasicMaterial({ color: 0x35507a }));
  tube.position.set(SPOT.x, 1.3, SPOT.z);
  tube.rotation.z = 0.8;
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.3, 1.1, 6), new THREE.MeshBasicMaterial({ color: 0x22262c }));
  stand.position.set(SPOT.x, 0.75, SPOT.z);
  group.add(tube, stand);
  scene.add(group);
  shared.objects = { ...shared.objects, telescope: group };
  let next = 0, inside = false, wasNight = false;
  return {
    update(delta, { night }) {
      const near = !player.isDriving && distance(player.position, SPOT) < 2;
      if (shouldAnnounceSkyFact(near, inside, night, wasNight)) {
        toast(night ? '🔭 ' + FACTS[next++ % FACTS.length] : '🔭 شب برگرد تا آسمان را ببینی');
      }
      inside = near;
      wasNight = night;
    }
  };
}
