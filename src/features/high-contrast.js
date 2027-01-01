// High contrast readouts (key 4).

export function normalizeContrast(value) {
  return typeof value === 'boolean' ? value : false;
}

export function create(game) {
  const style = document.createElement('style');
  style.textContent = '#features.contrast .feature-chip{background:#000;border-color:#fff;color:#ffff66}';
  game.hud.appendChild(style);
  const stored = game.save.get('contrast', false);
  let enabled = normalizeContrast(stored);
  if (enabled !== stored) game.save.set('contrast', enabled);
  const apply = () => game.hud.classList.toggle('contrast', enabled);
  game.onKey('Digit4', () => { enabled = !enabled; game.save.set('contrast', enabled); apply(); });
  apply();
}
