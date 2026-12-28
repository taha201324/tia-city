// Energy readout (display only): drains while running, only shown when not full.
export function create(game) {
  const box = game.chip();
  box.hidden = true;
  let value = 100;
  let shown = 100;
  return {
    update(delta) {
      const speed = game.player.isDriving ? 0 : game.player.speed;
      if (speed > 5) value = Math.max(0, value - 15 * delta);
      else if (speed <= 3) value = Math.min(100, value + 20 * delta);
      const next = Math.round(value);
      if (next === shown) return;
      shown = next;
      box.hidden = next === 100;
      box.textContent = `⚡ انرژی ${next.toLocaleString('fa-IR')}٪`;
    }
  };
}
