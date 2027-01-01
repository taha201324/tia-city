// List of missions and which are done (key 9).
import { panel } from './kit.js';

import { MISSIONS, normalizeMissionIndex } from './mission-logic.js';

export function create(game) {
  const box = panel(game);
  game.onKey('Digit9', () => {
    box.hidden = !box.hidden;
    const done = normalizeMissionIndex(game.save.get('mission', 0));
    box.textContent = 'مأموریت‌ها\n' + MISSIONS.map((m, i) => `${i < done ? '✅' : i === done ? '▶️' : '🔒'} ${m.title}`).join('\n');
  });
}
