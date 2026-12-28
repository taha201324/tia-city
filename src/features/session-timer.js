export function create(game) {
  const { hud, save, emit } = game;
  const div = document.createElement('div');
  div.id = 'session-timer';
  div.dir = 'rtl';
  div.style.cssText =
    'position:fixed;top:10px;left:calc(var(--mission-box-width)+10px);' +
    'padding:4px 8px;background:#0008;color:#fff;font:14px/1 sans-serif;' +
    'border-radius:4px;pointer-events:none';
  hud.appendChild(div);

  let totalMs = save.get('session-time', 0);
  const updateDisplay = () => {
    const sec = Math.floor(totalMs / 1000) % 60;
    const min = Math.floor(totalMs / 60000) % 60;
    const hr  = Math.floor(totalMs / 3600000);
    div.textContent = `${hr.toString().padStart(2,'0')}:${min
      .toString()
      .padStart(2,'0')}:${sec.toString().padStart(2,'0')}`;
  };
  updateDisplay();

  const interval = setInterval(() => {
    totalMs += 200;
    save.set('session-time', totalMs);
    updateDisplay();

    if (totalMs % 1800000 === 0) {
      emit('break-reminder', {});
      div.style.transition = 'background 0.5s';
      div.style.background = '#ff0a';
      setTimeout(() => (div.style.background = '#0008'), 500);
    }
  }, 200);

  return {
    destroy() {
      clearInterval(interval);
      div.remove();
    }
  };
}