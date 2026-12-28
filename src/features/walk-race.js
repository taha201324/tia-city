// Persian walk race feature: repeatable foot race along sidewalk.
// Key 'G' toggles race start/stop. Race starts when standing on marked spot (61.3, 80).
// Race ends when returning to start or reaching finish marker (-8.7, -80).
// Shows current lap time and best time in Persian RTL UI (upper-right).
// No allocation per frame.

export function create(game) {
  const { player, hud, save, shared, onKey, toast } = game;

  // Initialize shared state
  if (!shared.walkRace) {
    shared.walkRace = {
      started: false,
      lapTime: 0,
      bestTime: Infinity,
      startPos: { x: 61.3, z: 80 },
      finishPos: { x: -8.7, z: -80 },
      raceActive: false,
      lastUpdate: 0
    };
  }
  const state = shared.walkRace;

  // Create Persian RTL UI div
  const ui = document.createElement('div');
  ui.style.cssText = `
    position: fixed;
    top: 24px;
    right: 24px;
    background: #101923cc;
    border: 2px solid #ffffff33;
    border-radius: 8px;
    padding: 12px 16px;
    color: #fff;
    font-family: system-ui, sans-serif;
    font-size: 14px;
    text-align: right;
    direction: rtl;
    pointer-events: none;
    user-select: none;
    z-index: 1000;
  `;
  hud.appendChild(ui);

  // Key 'G' toggles race
  onKey('KeyG', () => {
    if (state.raceActive) {
      // Stop race
      state.raceActive = false;
      state.lapTime = 0;
      toast('رایه متوقف شد');
    } else {
      // Start race if on start marker
      const dist = Math.hypot(player.position.x - state.startPos.x, player.position.z - state.startPos.z);
      if (dist < 1.5) {
        state.raceActive = true;
        state.lastUpdate = performance.now();
        toast('رایه شروع شد');
      } else {
        toast('برای شروع، روی نقطه شروع بایستید');
      }
    }
  });

  return {
    update(delta, { playing }) {
      if (!playing) return;

      const now = performance.now();
      const elapsed = (now - (state.lastUpdate || now)) / 1000;
      state.lastUpdate = now;

      if (state.raceActive) {
        state.lapTime += elapsed;

        // Check if player reached finish
        const distToFinish = Math.hypot(player.position.x - state.finishPos.x, player.position.z - state.finishPos.z);
        const distToStart = Math.hypot(player.position.x - state.startPos.x, player.position.z - state.startPos.z);

        if (distToFinish < 2.5 || distToStart < 1.5) {
          // Race completed
          state.raceActive = false;
          if (state.lapTime < state.bestTime) {
            state.bestTime = state.lapTime;
            save.set('walkRaceBest', state.bestTime);
            toast('زمان جدید بهترین رکورد!');
          } else {
            toast('رایه تموم شد');
          }
        }
      }

      // Update UI (no allocation)
      const lapTimeStr = state.lapTime >= 0 ? state.lapTime.toFixed(2) : '0.00';
      const bestTimeStr = state.bestTime < Infinity ? state.bestTime.toFixed(2) : '--';
      ui.textContent = `رایه پیاده: ${lapTimeStr}s / ${bestTimeStr}s`;
      ui.style.display = state.raceActive || state.lapTime > 0 ? 'block' : 'none';
    }
  };
}