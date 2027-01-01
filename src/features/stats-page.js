// All saved statistics on one sheet (key 8).
import { fa, panel, savedNumber } from './kit.js';

export function create(game) {
  const box = panel(game);
  game.onKey('Digit8', () => {
    box.hidden = !box.hidden;
    const get = (key) => savedNumber(game.save, key, 0);
    box.textContent = ['📊 آمار من', `مأموریت: ${fa(get('mission'))}`, `سکه: ${fa(get('cash'))}`, `امتیاز: ${fa(get('xp'))}`,
      `قدم: ${fa(get('stepGoal.currentSteps'))}`, `متر پیاده: ${fa(get('odometer_walk'))}`, `متر رانندگی: ${fa(get('odometer_drive'))}`,
      `پرش: ${fa(get('jumps'))}`, `امتیاز کیوسک: ${fa(get('quiz-score'))}`, `روزهای پشت هم: ${fa(get('streak'))}`].join('\n');
  });
}
