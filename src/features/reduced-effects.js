// Respects the system "reduce motion" setting for HUD animations.
export function create(game) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const style = document.createElement('style');
  style.textContent = '#features *{transition:none!important;animation:none!important}';
  game.hud.appendChild(style);
}
