// Photo mode: a thin screen frame with position and in-game time, toggled with KeyI.
export function create(game) {
  const { player, hud, chip, onKey } = game;
  const frame = document.createElement('div');
  frame.style.cssText = 'position:fixed;inset:10px;border:2px solid #ffffffb0;border-radius:6px;pointer-events:none';
  frame.hidden = true;
  hud.appendChild(frame);
  const box = chip();
  box.hidden = true;
  let text = '';
  onKey('KeyI', () => {
    frame.hidden = box.hidden = !frame.hidden;
  });
  return {
    update(delta, { hour }) {
      if (frame.hidden) return;
      const p = player.isDriving ? player.inVehicle.group.position : player.position;
      const fa = (n) => Math.round(n).toLocaleString('fa-IR', { useGrouping: false });
      const next = `📷 ${fa(p.x)} ، ${fa(p.z)} · ساعت ${fa(Math.floor(hour))}`;
      if (next !== text) box.textContent = text = next;
    }
  };
}
