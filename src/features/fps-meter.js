// Frames per second, hidden until KeyO.
export function create(game) {
  const box = game.chip();
  box.hidden = true;
  let frames = 0;
  let time = 0;
  game.onKey('KeyO', () => { box.hidden = !box.hidden; });
  return {
    update(delta) {
      frames++;
      time += delta;
      if (time < 0.5) return;
      box.textContent = 'FPS ' + Math.round(frames / time);
      frames = 0;
      time = 0;
    }
  };
}
