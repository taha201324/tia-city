// Stamina bar: display-only horizontal bar that drains while player.speed > 5 units/s and recovers when ≤3 units/s.
// No per-frame allocations; HTML updated at most 5 times per second (≤200ms interval).
// Persian label, right-to-left, positioned at top-right of UI container (top:96px;right:24px) to avoid overlapping mission box (top-left), minimap (bottom-left) and control panel (right).

const STAMINA_MAX = 100;
const DRAIN_RATE = 15; // stamina per second when speed > 5
const RECOVER_RATE = 20; // stamina per second when speed <= 3
const UPDATE_INTERVAL = 200; // ms between updates (5 fps max)

export function create(game) {
  const { hud, player } = game;

  let stamina = STAMINA_MAX;
  let throttle = 0;

  const container = document.createElement('div');
  container.dir = 'rtl';
  container.style.cssText =
    'position:fixed;top:96px;right:24px;width:120px;height:20px;' +
    'border:2px solid #333;background:#222;color:#fff;font-size:11px;' +
    'display:flex;align-items:center;padding:0 6px;border-radius:4px;pointer-events:none';
  hud.appendChild(container);

  const label = document.createElement('div');
  label.textContent = 'مصرف انرژی';
  label.style.cssText = 'margin-left:auto;font-weight:500;';
  container.appendChild(label);

  const barBg = document.createElement('div');
  barBg.style.cssText =
    'flex:1;height:16px;background:#222;border:1px solid #444;border-radius:2px;margin:0 6px;overflow:hidden';
  container.appendChild(barBg);

  const barFill = document.createElement('div');
  barFill.style.cssText =
    'height:100%;background:#0f0;width:100%;transition:width 0.1s linear';
  barBg.appendChild(barFill);

  const value = document.createElement('div');
  value.style.cssText = 'font-family:monospace;font-size:10px;opacity:0.8;';
  container.appendChild(value);

  function render() {
    const percent = (stamina / STAMINA_MAX) * 100;
    barFill.style.width = percent + '%';
    value.textContent = Math.round(stamina) + '%';
    value.style.color = stamina < 30 ? '#f00' : stamina < 60 ? '#ff0' : '#0f0';
  }

  return {
    update(delta, context) {
      if (!context || !context.playing) return;
      
      const speed = player.speed;
      if (speed > 5) {
        stamina = Math.max(0, stamina - DRAIN_RATE * delta);
      } else if (speed <= 3) {
        stamina = Math.min(STAMINA_MAX, stamina + RECOVER_RATE * delta);
      }

      throttle += delta * 1000;
      if (throttle >= UPDATE_INTERVAL) {
        throttle -= UPDATE_INTERVAL;
        render();
      }
    }
  };
}
