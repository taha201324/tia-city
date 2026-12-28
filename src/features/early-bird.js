// Badge for watching an in-game sunrise.
import { badge } from './kit.js';

export function create(game) {
  const count = badge(game, 'badge-sunrise', 1, 'سحرخیز');
  let last = null;
  return {
    update(delta, { hour }) {
      if (last !== null && last < 6 && hour >= 6) count(1);
      last = hour;
    }
  };
}
