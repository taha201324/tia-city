// High contrast readouts (key 4).

export function create(game) {
  const style = document.createElement('style');
  style.textContent = '#features.contrast .feature-chip{background:#000;border-color:#fff;color:#ffff66}';
  game.hud.appendChild(style);
  const apply = () => game.hud.classList.toggle('contrast', game.save.get('contrast', false));
  game.onKey('Digit4', () => { game.save.set('contrast', !game.save.get('contrast', false)); apply(); });
  apply();
}
