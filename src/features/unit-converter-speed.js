// Speed readout in km/h or mph (Key6 toggles), shown only while driving.
// The chosen unit is saved with the game save. No per-frame allocations.

const KM_PER_MPH = 1.609344;
const UPDATE_INTERVAL = 0.25; // seconds between readout updates

export function create(game) {
  const { player, save } = game;
  const box = game.chip();
  box.hidden = true;

  let unit = save.get('unit-converter-speed-unit', 'kmh') === 'mph' ? 'mph' : 'kmh';
  let lastX = 0;
  let lastZ = 0;
  let haveLast = false;
  let distance = 0;
  let time = 0;
  let shownSpeed = -1;
  let shownUnit = '';

  const render = (rawSpeed) => {
    const speed = Math.round(rawSpeed);
    if (speed === shownSpeed && unit === shownUnit) return;
    shownSpeed = speed;
    shownUnit = unit;
    box.hidden = false;
    box.textContent = `${speed.toLocaleString('fa-IR')} ${unit === 'mph' ? 'مایل بر ساعت' : 'کیلومتر بر ساعت'}`;
  };

  // KeyU is already used by breadcrumb-trail, so Digit6 is used instead.
  game.onKey('Digit6', () => {
    unit = unit === 'mph' ? 'kmh' : 'mph';
    save.set('unit-converter-speed-unit', unit);
    shownSpeed = -1;
    if (player.isDriving && haveLast && time > 0) {
      const metresPerSecond = distance / time;
      render(unit === 'mph' ? (metresPerSecond * 3.6) / KM_PER_MPH : metresPerSecond * 3.6);
    }
  });

  return {
    update(delta) {
      if (!player.isDriving) {
        box.hidden = true;
        haveLast = false;
        distance = 0;
        time = 0;
        shownSpeed = -1;
        return;
      }
      const p = player.inVehicle.group.position;
      if (haveLast) {
        distance += Math.hypot(p.x - lastX, p.z - lastZ);
      } else {
        haveLast = true;
        distance = 0;
        time = 0;
      }
      lastX = p.x;
      lastZ = p.z;
      time += delta;
      if (time < UPDATE_INTERVAL) return;
      const metresPerSecond = distance / time;
      distance = 0;
      time = 0;
      const speedKmh = metresPerSecond * 3.6;
      render(unit === 'mph' ? speedKmh / KM_PER_MPH : speedKmh);
    }
  };
}
