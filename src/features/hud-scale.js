// Bigger or smaller readouts (keys - and =).
import { savedNumber } from './kit.js';

export function normalizeHudScale(value) {
  const scale = Number(value);
  if (!Number.isFinite(scale)) return 1;
  return Math.round(Math.min(1.5, Math.max(0.8, scale)) * 10) / 10;
}

export function create(game) {
  const style = document.createElement('style');
  game.hud.appendChild(style);
  const storedScale = game.save.get('hud-scale', 1);
  let scale = normalizeHudScale(savedNumber(game.save, 'hud-scale', 1));
  if (storedScale !== scale) game.save.set('hud-scale', scale);
  const apply = () => { style.textContent = `.feature-chip{zoom:${scale}}`; };
  const change = (step) => {
    scale = Math.round(Math.min(1.5, Math.max(0.8, scale + step)) * 10) / 10;
    game.save.set('hud-scale', scale);
    apply();
  };
  game.onKey('Minus', () => change(-0.1));
  game.onKey('Equal', () => change(0.1));
  apply();
}
