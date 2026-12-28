// FPS meter: shows current FPS in the top-right corner, toggled with KeyO.
// Measures frame time each frame, maintains a circular buffer of the last 500ms,
// computes FPS = 1000 / average frame time, updates display every 0.5s.
// Persian RTL text "FPS: X", semi-transparent dark background (80% opacity),
// white text with thin black outline, font size ~12px.
// Positioned at top-right avoiding mission box (top-left), minimap (bottom-left),
// and control panel (right). No per-frame allocations.

export function create(game) {
  const { hud, onKey } = game;
  
  // Circular buffer for last 500ms of frame times
  const FRAME_WINDOW_MS = 500;
  const MAX_FRAMES = 60; // 60 frames at 60fps = 1s, using 60 for 500ms
  const frameDeltas = new Float32Array(MAX_FRAMES);
  let bufferIndex = 0;
  let bufferCount = 0;
  let lastUpdate = 0;
  let updateInterval = 0.5; // 0.5s update
  
  // Toggle visibility with KeyO
  let isVisible = true;
  onKey('KeyO', () => {
    isVisible = !isVisible;
    const el = document.getElementById('fps-meter');
    if (el) el.style.display = isVisible ? 'block' : 'none';
  });
  
  // Create DOM element for FPS display
  const el = document.createElement('div');
  el.id = 'fps-meter';
  el.dir = 'rtl'; // Persian RTL text
  el.style.cssText = `
    position:fixed;
    top:20px;
    right:20px;
    text-align:right;
    font-family:sans-serif;
    font-size:12px;
    color:white;
    background:rgba(0,0,0,0.8);
    padding:4px 8px;
    border-radius:4px;
    border:1px solid rgba(0,0,0,0.5);
    pointer-events:none;
    z-index:1000;
    text-shadow:-0.5px -0.5px 0 #000, 0.5px -0.5px 0 #000, 0.5px 0.5px 0 #000, -0.5px 0.5px 0 #000;
  `;
  el.textContent = 'FPS: 0';
  hud.appendChild(el);
  
  return {
    update(delta, { playing, night, weather, hour, indoors }) {
      if (!playing) return;
      
      // Store frame time in circular buffer
      frameDeltas[bufferIndex] = delta;
      bufferIndex = (bufferIndex + 1) % MAX_FRAMES;
      if (bufferCount < MAX_FRAMES) bufferCount++;
      
      // Update display every 0.5 seconds
      lastUpdate += delta;
      if (lastUpdate >= updateInterval) {
        lastUpdate = 0;
        
        // Calculate average frame time
        let totalDelta = 0;
        for (let i = 0; i < bufferCount; i++) {
          totalDelta += frameDeltas[i];
        }
        const avgDelta = totalDelta / bufferCount;
        
        // Calculate FPS
        const fps = Math.round(1000 / avgDelta);
        
        // Update display with Persian text
        el.textContent = 'FPS: ' + fps;
      }
    }
  };
}