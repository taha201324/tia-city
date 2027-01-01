// Counts consecutive local calendar days played, including sessions that cross midnight.
import { fa, savedNumber } from './kit.js';
import { localDayOrdinal } from './daily-challenge.js';

export function advanceStreak(lastDay, streak, today) {
  const previous = Number(lastDay);
  const count = Number(streak);
  const day = Number(today);
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  if (!Number.isFinite(day)) return { lastDay, streak: safeCount, changed: false };
  if (previous === day) return { lastDay: day, streak: safeCount, changed: false };
  return {
    lastDay: day,
    streak: previous === day - 1 ? safeCount + 1 : 1,
    changed: true
  };
}

export function create(game) {
  let today = localDayOrdinal();
  let last = game.save.get('streak-day', null);
  let streak = savedNumber(game.save, 'streak', 0);
  let announce = false;

  const syncDay = () => {
    const next = advanceStreak(last, streak, today);
    if (!next.changed) return;
    last = next.lastDay;
    streak = next.streak;
    game.save.set('streak', streak);
    game.save.set('streak-day', today);
    announce = true;
  };

  syncDay();
  return {
    update() {
      const currentDay = localDayOrdinal();
      if (currentDay !== today) {
        today = currentDay;
        syncDay();
      }
      if (!announce || streak < 2) return;
      announce = false;
      game.toast(`🔥 ${fa(streak)} روز پشت سر هم`);
    }
  };
}
