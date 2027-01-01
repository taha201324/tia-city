// Weekly walking distance goal with a progress bar.
import { walker, savedNumber } from './kit.js';

const GOAL = 3000;

// Keep the existing Sunday week boundary, but calculate it from local calendar dates.
export function localWeekKey(date = new Date()) {
  const localDay = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return Math.floor((localDay + 4) / 7);
}

export function isNewLocalWeek(previousWeek, date = new Date()) {
  return previousWeek !== localWeekKey(date);
}

export function create(game) {
  const { save, toast } = game;
  let week = localWeekKey();
  let metres = save.get('week', 0) === week ? savedNumber(save, 'week-metres', 0, 0, GOAL) : 0;
  let saved = metres;
  const box = game.chip();
  const label = document.createElement('div');
  const bar = document.createElement('progress');
  bar.max = GOAL;
  bar.style.cssText = 'width:150px;height:6px;display:block';
  box.append(label, bar);
  box.hidden = true;
  const moved = walker(game.player);
  let shown = -1;
  game.onKey('Quote', () => { box.hidden = !box.hidden; shown = -1; });
  return {
    update() {
      if (isNewLocalWeek(week)) {
        week = localWeekKey();
        metres = 0;
        saved = 0;
        shown = -1;
        save.set('week', week);
        save.set('week-metres', 0);
      }
      const before = metres;
      metres = Math.min(GOAL, metres + moved());
      if (before < GOAL && metres >= GOAL) toast('🎯 هدف پیاده‌روی هفته کامل شد!');
      if (metres - saved >= 25 || (metres >= GOAL && saved < GOAL)) {
        save.set('week', week);
        save.set('week-metres', (saved = metres));
      }
      if (box.hidden || Math.floor(metres) === shown) return;
      shown = Math.floor(metres);
      bar.value = shown;
      label.textContent = `هدف هفته: ${shown.toLocaleString('fa-IR')} از ${GOAL.toLocaleString('fa-IR')} متر`;
    }
  };
}
