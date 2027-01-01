// One challenge per calendar day.
import { fa, walker } from './kit.js';

const CHALLENGES = [['۳۰۰ متر پیاده برو', 'walk', 300], ['۵۰۰ متر رانندگی کن', 'drive', 500], ['۱۵ بار بپر', 'jump', 15]];

export function create(game) {
  const { player, save } = game;
  // Daily challenges follow the player's local calendar, not UTC midnight.
export function localDayKey(date = new Date()) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

const day = localDayKey();
  const [text, kind, goal] = CHALLENGES[day % CHALLENGES.length];
  const storedDay = save.get('daily-day', 0);
  const storedProgress = Number(save.get('daily-progress', 0));
  // Migrate legacy UTC progress only when the local and UTC dates match. When they differ,
  // the old day key cannot distinguish today's progress from yesterday's.
  const migrateLegacyProgress = canMigrateUtcDailyProgress(now, storedDay);
  let done = storedDay === day || migrateLegacyProgress
    ? Math.min(goal, Math.max(0, Number.isFinite(storedProgress) ? storedProgress : 0))
    : 0;
  if (migrateLegacyProgress && storedDay !== day && done > 0) save.set('daily-day', day);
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
