// Odometer: total metres walked and driven, persisted to localStorage,
// shown in a KeyK-toggled right-to-left panel in the top-right safe zone.
// No per-frame allocations; HTML updated at most 5 times per second.

const UPDATE_INTERVAL = 200; // ms between HTML updates (5 fps max)

export function create(game) {
  const { hud, save, onKey, player } = game;

  let totalWalk = save.get('odometer_walk', 0);
  let totalDrive = save.get('odometer_drive', 0);

  let prevX = 0;
  let prevZ = 0;
  let havePrev = false;

  const panel = document.createElement('div');
  panel.dir = 'rtl';
  panel.style.cssText =
    'position:fixed;top:125px;right:24px;width:120px;height:60px;' +
    'background:rgba(0,0,0,0.7);color:#fff;font-size:16px;text-align:right;' +
    'padding:7px 8px;border-radius:8px;pointer-events:none;user-select:none';
  panel.hidden = true;
  hud.appendChild(panel);

  const walkLine = document.createElement('div');
  const driveLine = document.createElement('div');
  panel.appendChild(walkLine);
  panel.appendChild(driveLine);

  let visible = false;
  let throttle = 0;

  function persist() {
    save.set('odometer_walk', totalWalk);
    save.set('odometer_drive', totalDrive);
  }

  function render() {
    walkLine.textContent = 'پیاده ' + Math.round(totalWalk).toLocaleString('fa-IR') + ' متر';
    driveLine.textContent = 'رانندگی ' + Math.round(totalDrive).toLocaleString('fa-IR') + ' متر';
  }

  onKey('KeyK', () => {
    visible = !visible;
    panel.hidden = !visible;
    if (visible) render();
  });

  return {
    update(delta, context) {
      if (!context || !context.playing) return;
      const p = player.isDriving ? player.inVehicle.group.position : player.position;
      let moved = 0;
      if (havePrev) {
        const dx = p.x - prevX;
        const dz = p.z - prevZ;
        moved = Math.hypot(dx, dz);
      } else {
        havePrev = true;
      }
      prevX = p.x;
      prevZ = p.z;

      if (moved > 0) {
        if (player.isDriving) totalDrive += moved;
        else totalWalk += moved;
        persist();
        throttle += delta * 1000;
        if (throttle >= UPDATE_INTERVAL && visible) {
          throttle -= UPDATE_INTERVAL;
          render();
        }
      }
    }
  };
}
