// Mission chain with beacon, HUD tracker, cash, XP, levels and saved progress.
import { MISSIONS, levelFor, nextPoint, normalizeMissionIndex, normalizeCash, startMission, stepMission } from './mission-logic.js';
import { normalizeXp } from './rank-logic.js';

export function create(game) {
  const { THREE, scene, player, toast, hud, save, shared } = game;
  const box = document.createElement('div');
  box.dir = 'rtl';
  box.style.cssText = 'position:fixed;top:96px;left:24px;width:240px;padding:12px 14px;border-radius:14px;background:#101923cc;color:#fff;font-size:12px;line-height:1.9;border:1px solid #ffffff1f;pointer-events:none';
  hud.appendChild(box);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 14, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x8b6cff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  scene.add(beacon);
  shared.objects = { ...shared.objects, beacon };

  let index = normalizeMissionIndex(save.get('mission', 0));
  let cash = normalizeCash(save.get('cash', 0));
  let xp = normalizeXp(save.get('xp', 0));
  let run = MISSIONS[index] ? startMission(MISSIONS[index]) : null;
  // the single wallet: other features earn and spend through it
  shared.wallet = {
    get balance() { return cash; },
    add(amount) {
      const delta = Number(amount);
      if (!Number.isFinite(delta) || cash + delta < 0 || !Number.isFinite(cash + delta)) return false;
      save.set('cash', (cash += delta));
      shown = 0;
      return true;
    }
  };
  let open = true;
  let shown = 0;
  game.onKey('KeyJ', () => { open = !open; box.hidden = !open; });

  const position = () => (player.isDriving ? player.inVehicle.group.position : player.position);

  function render(target) {
    const mission = MISSIONS[index];
    const wallet = `<div style="opacity:.75">سطح ${levelFor(xp)} · ${xp} امتیاز · ${cash} سکه</div>`;
    if (!mission) {
      box.innerHTML = `<b>همه ماموریت‌ها تمام شد 🏆</b>${wallet}`;
      return;
    }
    const p = position();
    const metres = target ? Math.round(Math.hypot(target.x - p.x, target.z - p.z)) : 0;
    const time = run.time === null ? '' : ` · ⏱ ${Math.ceil(run.time)}`;
    box.innerHTML = `<b>${index + 1}. ${mission.title}</b><div>${mission.text}</div>
      <div style="color:#c9b8ff">${run.taken.length}/${mission.points.length} · ${metres} متر${time}</div>${wallet}`;
  }

  return {
    update(delta) {
      const mission = MISSIONS[index];
      if (!mission) {
        beacon.visible = false;
        shared.target = null;
        if (!shown++) render();
        return;
      }
      const p = position();
      const result = stepMission(mission, run, { x: p.x, z: p.z, driving: player.isDriving }, delta);
      if (result === 'picked') toast('گرفتی!');
      if (result === 'failed') {
        toast('وقت تمام شد. دوباره تلاش کن.');
        run = startMission(mission);
      }
      if (result === 'done') {
        const before = levelFor(xp);
        cash += mission.cash;
        xp += mission.xp;
        index++;
        save.set('mission', index);
        save.set('cash', cash);
        save.set('xp', xp);
        toast(`ماموریت انجام شد: +${mission.cash} سکه`);
        if (levelFor(xp) > before) toast(`سطح ${levelFor(xp)}!`);
        game.emit('mission:done', { id: mission.id });
        run = MISSIONS[index] ? startMission(MISSIONS[index]) : null;
        return;
      }
      const target = nextPoint(mission, run, p);
      shared.target = target;
      beacon.position.set(target.x, 7, target.z);
      // fade the light column when standing close so it does not wash out the screen
      beacon.material.opacity = Math.min(0.3, Math.max(0.04, (Math.hypot(target.x - p.x, target.z - p.z) - 3) / 60));
      shown -= delta;
      if (shown <= 0) {
        shown = 0.2;
        render(target);
      }
    }
  };
}
