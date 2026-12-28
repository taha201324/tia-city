// Bigger or smaller readouts (keys - and =).

export function create(game) {
  const style = document.createElement('style');
  game.hud.appendChild(style);
  let scale = game.save.get('hud-scale', 1);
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
