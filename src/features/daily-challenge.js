// One challenge per calendar day.
import { fa, walker } from './kit.js';

const CHALLENGES = [['۳۰۰ متر پیاده برو', 'walk', 300], ['۵۰۰ متر رانندگی کن', 'drive', 500], ['۱۵ بار بپر', 'jump', 15]];

export function create(game) {
  const { player, save } = game;
  const day = Math.floor(Date.now() / 86400000);
  const [text, kind, goal] = CHALLENGES[day % CHALLENGES.length];
  let done = save.get('daily-day', 0) === day ? save.get('daily-progress', 0) : 0;
  const box = game.chip();
  const moved = walker(player);
  let ground = true, x = null, z = null, shown = -1, saved = done;
  return {
    update() {
      const walked = moved();
      let driven = 0;
      if (player.isDriving) {
        const p = player.inVehicle.group.position;
        if (x !== null) driven = Math.min(3, Math.hypot(p.x - x, p.z - z));
        x = p.x; z = p.z;
      } else x = null;
      const jumped = ground && !player.onGround ? 1 : 0;
      ground = player.onGround;
      if (done < goal) {
        done = Math.min(goal, done + (kind === 'walk' ? walked : kind === 'drive' ? driven : jumped));
        if (done >= goal) game.toast('🌟 چالش امروز انجام شد!');
        if (done >= goal || done - saved >= goal / 20) { save.set('daily-day', day); save.set('daily-progress', (saved = done)); }
      }
      if (Math.floor(done) === shown) return;
      shown = Math.floor(done);
      box.textContent = done >= goal ? '🌟 چالش امروز ✅' : `🌟 ${text}: ${fa(shown)}/${fa(goal)}`;
    }
  };
}
