// Counts consecutive real days played.
import { fa } from './kit.js';

export function create(game) {
  const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const last = game.save.get('streak-day', null);
  let streak = game.save.get('streak', 0);
  let announce = last !== today;
  if (announce) {
    streak = last === today - 1 ? streak + 1 : 1;
    game.save.set('streak', streak);
    game.save.set('streak-day', today);
  }
  return {
    update() {
      if (!announce || streak < 2) return;
      announce = false;
      game.toast(`🔥 ${fa(streak)} روز پشت سر هم`);
    }
  };
}
