// Clock alarms: Persian toasts at morning, noon, sunset and night.
// Toasts go through game.toast(), which renders #toast at top centre —
// clear of the mission box (top left), minimap (bottom left) and
// control panel (right). No per-frame allocations; DOM updates are
// throttled to at most 5 per second.

const COOLDOWN = 200; // ms → max 5 HTML updates per second

const PERIOD_TEXT = {
  morning: 'صبح بخیر',
  noon: 'ظهر بخیر',
  sunset: 'غروب بخیر',
  night: 'شب بخیر'
};

function periodOf(hour) {
  if (hour >= 5 && hour <= 9) return 'morning';
  if (hour >= 11 && hour <= 15) return 'noon';
  if (hour >= 16 && hour <= 20) return 'sunset';
  return 'night'; // 20:01–24:00 and 00:00–04:00
}

export function create(game) {
  const { toast } = game;
  const element = document.querySelector('#toast');
  if (element) element.dir = 'rtl';

  let lastUpdate = 0;
  let currentPeriod = null;

  return {
    update(delta, { hour }) {
      const now = performance.now();
      const period = periodOf(hour);
      if (period === currentPeriod) return;
      if (now - lastUpdate < COOLDOWN) return;
      lastUpdate = now;
      currentPeriod = period;
      toast(PERIOD_TEXT[period]);
    }
  };
}
