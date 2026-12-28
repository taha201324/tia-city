// Steps per minute and walking pace display.
export function create(game) {
  const { player, hud } = game;
  const panel = document.createElement('div');
  panel.dir = 'rtl';
  panel.style.cssText = 'position:fixed;left:224px;bottom:24px;width:120px;height:40px;background:rgba(0,0,0,0.7);color:#ffffff;border-radius:4px;padding:4px 8px;font-family:sans-serif;font-size:14px;line-height:1.2;display:flex;flex-direction:column;justify-content:center;z-index:1000;pointer-events:none';
  panel.hidden = true;
  hud.appendChild(panel);
  
  // Track horizontal displacement for steps per minute
  let displacement = 0;
  let lastX = null;
  let lastTime = 0;
  let stepsPerMinute = 0;
  let pace = 0;
  let lastPaceUpdate = 0;
  
  // Constants
  const STRIDE_LENGTH = 0.762; // meters (average stride)
  const THROTTLE_INTERVAL = 0.5; // seconds
  
  // Bind toggle key (Key6)
  game.onKey('Key6', () => {
    panel.hidden = !panel.hidden;
  });
  
  return {
    update(delta, { playing }) {
      if (!playing) {
        panel.hidden = true;
        return;
      }
      
      const now = performance.now() / 1000;
      
      // Get player position
      const me = player.isDriving ? player.inVehicle.group.position : player.position;
      
      // Track horizontal displacement for steps calculation
      if (lastX !== null) {
        const dx = me.x - lastX;
        displacement += Math.abs(dx);
      }
      lastX = me.x;
      
      // Calculate steps per minute (rolling 60-second window)
      if (lastTime > 0) {
        const timeDiff = now - lastTime;
        if (timeDiff > 0) {
          const distance = displacement;
          const speed = distance / timeDiff; // meters per second
          stepsPerMinute = (speed / STRIDE_LENGTH) * 60; // steps per minute
          
          // Calculate walking pace (km/h)
          pace = speed * 3.6; // km/h
        }
      }
      lastTime = now;
      
      // Throttle updates to avoid per-frame DOM updates
      if (now - lastPaceUpdate >= THROTTLE_INTERVAL) {
        // Update panel only when values change
        const stepsText = Math.round(stepsPerMinute).toLocaleString('fa-IR');
        const paceText = Math.round(pace).toLocaleString('fa-IR');
        
        panel.innerHTML = `
          <div style="display:flex;justify-content:space-between">
            <span>گام/دقیقه:</span>
            <span>${stepsText}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:2px">
            <span>کیلومتر بر ساعت:</span>
            <span>${paceText}</span>
          </div>
        `;
        panel.hidden = false;
        lastPaceUpdate = now;
      }
    }
  };
}