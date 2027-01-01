// Foot race: stand on the green ring, press KeyG, run to the gold ring.
export const START = { x: 61.3, z: 80 };
export const FINISH = { x: -8.7, z: -80 };

export function normalizeBestTime(value) {
  if (value === null || value === undefined || value === '') return null;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

export function create(game) {
  const { THREE, scene, player, chip, save, shared, onKey, toast } = game;
  const group = new THREE.Group();
  for (const [point, color] of [[START, 0x3ddc84], [FINISH, 0xffc531]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 32), new THREE.MeshBasicMaterial({ color }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(point.x, 0.25, point.z);
    group.add(ring);
  }
  scene.add(group);
  shared.objects = { ...shared.objects, race: group };
  const box = chip();
  box.hidden = true;
  let best = normalizeBestTime(save.get('walkRaceBest', null));
  let time = null;
  const stop = (message) => {
    time = null;
    box.hidden = true;
    toast(message);
  };
  const near = (point, radius) => Math.hypot(player.position.x - point.x, player.position.z - point.z) < radius;
  onKey('KeyG', () => {
    if (time !== null) return stop('مسابقه متوقف شد');
    if (player.isDriving || !near(START, 2.5)) return toast('برای شروع، پیاده روی حلقه سبز بایست');
    time = 0;
    box.hidden = false;
    toast('مسابقه شروع شد! تا حلقه طلایی بدو');
  });
  return {
    update(delta) {
      if (time === null || !Number.isFinite(delta) || delta <= 0) return;
      if (player.isDriving) return stop('در مسابقه پیاده نمی‌شود سوار ماشین شد');
      time += delta;
      if (near(FINISH, 2.5)) {
        const record = best === null || time < best;
        if (record) save.set('walkRaceBest', (best = time));
        return stop(record ? `رکورد تازه: ${time.toFixed(1)} ثانیه 🏆` : `پایان: ${time.toFixed(1)} ثانیه`);
      }
      box.textContent = `🏃 ${time.toFixed(1)}s · رکورد ${best === null ? '--' : best.toFixed(1) + 's'}`;
    }
  };
}
