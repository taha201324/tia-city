// Step-goal: circular walking goal ring that fills as the player walks and rewards XP-like stars saved separately.
export function create(game) {
  const { player, hud, save } = game;
  
  // Get saved state
  let currentSteps = save.get('stepGoal.currentSteps', 0);
  let stars = save.get('stepGoal.stars', 0);
  let lastX = save.get('stepGoal.lastPosition', { x: 0, z: 0 });
  
  // Create DOM container
  const container = document.createElement('div');
  container.style.cssText = `
    position: fixed;
    top: 24px;
    right: 24px;
    width: 80px;
    height: 80px;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.7);
    border: 2px solid #333;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    direction: rtl;
  `;
  hud.appendChild(container);
  
  // Create ring element
  const ring = document.createElement('div');
  ring.style.cssText = `
    width: 80px;
    height: 80px;
    border-radius: 50%;
    position: relative;
    direction: rtl;
  `;
  container.appendChild(ring);
  
  // Create inner circle for gradient fill
  const innerCircle = document.createElement('div');
  innerCircle.style.cssText = `
    width: 64px;
    height: 64px;
    border-radius: 50%;
    position: absolute;
    top: 8px;
    left: 8px;
    background: conic-gradient(from 0deg at 50% 50%, #90EE90 0%, #006400 100%);
    transform: rotate(270deg);
    transform-origin: center;
  `;
  ring.appendChild(innerCircle);
  
  // Create border for ring thickness
  const border = document.createElement('div');
  border.style.cssText = `
    width: 72px;
    height: 72px;
    border-radius: 50%;
    position: absolute;
    top: 4px;
    left: 4px;
    border: 8px solid transparent;
    border-top-color: #FFD700;
    border-right-color: #FFD700;
    box-sizing: border-box;
    transform: rotate(270deg);
    transform-origin: center;
    transition: border-top-color 0.3s;
  `;
  ring.appendChild(border);
  
  // Create Persian text element for step count
  const stepText = document.createElement('div');
  stepText.style.cssText = `
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    color: white;
    font-family: Arial, sans-serif;
    font-size: 14px;
    font-weight: bold;
    text-align: center;
    direction: rtl;
    white-space: nowrap;
  `;
  stepText.textContent = '۰';
  ring.appendChild(stepText);
  
  // Create star counter element
  const starCounter = document.createElement('div');
  starCounter.style.cssText = `
    position: absolute;
    top: 90px;
    right: 0;
    color: #FFD700;
    font-family: Arial, sans-serif;
    font-size: 12px;
    font-weight: bold;
    text-align: center;
    direction: rtl;
    white-space: nowrap;
  `;
  starCounter.textContent = '★ ۰';
  container.appendChild(starCounter);
  
  // Performance throttling
  const UPDATE_INTERVAL = 200; // 5fps
  let lastUpdateTime = 0;
  let lastSteps = currentSteps;
  let lastStars = stars;
  
  // Helper function to update HTML
  function updateHTML() {
    const now = performance.now();
    if (now - lastUpdateTime < UPDATE_INTERVAL) return;
    
    // Only update if values changed
    if (currentSteps !== lastSteps || stars !== lastStars) {
      // Update step text with Persian digits
      stepText.textContent = currentSteps.toString().replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
      
      // Update star counter
      starCounter.textContent = `★ ${stars.toString().replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d])}`;
      
      // Update ring fill based on progress
      // Assuming max steps for full ring is 1000 (adjust as needed)
      const progress = Math.min(currentSteps / 1000, 1);
      const rotation = 270 + (progress * 360);
      innerCircle.style.transform = `rotate(${rotation}deg)`;
      
      // Update border color when full
      if (progress >= 1) {
        border.style.borderTopColor = '#FFD700';
        border.style.borderRightColor = '#FFD700';
      } else {
        border.style.borderTopColor = 'transparent';
        border.style.borderRightColor = 'transparent';
      }
      
      lastUpdateTime = now;
      lastSteps = currentSteps;
      lastStars = stars;
    }
  }
  
  return {
    update(delta, { playing }) {
      if (!playing) {
        // Update last position when not playing
        lastX = { x: player.position.x, z: player.position.z };
        save.set('stepGoal.lastPosition', lastX);
        return;
      }
      
      // Calculate distance from last position
      const currentX = player.position.x;
      const currentZ = player.position.z;
      const dx = currentX - lastX.x;
      const dz = currentZ - lastX.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      
      // Convert distance to steps (10 meters = 1 step)
      const stepsGained = Math.floor(distance * 10);
      
      if (stepsGained > 0) {
        currentSteps += stepsGained;
        save.set('stepGoal.currentSteps', currentSteps);
        
        // Award stars every 100 steps
        const newStars = Math.floor(currentSteps / 100);
        if (newStars > stars) {
          stars = newStars;
          save.set('stepGoal.stars', stars);
        }
        
        // Update last position
        lastX = { x: currentX, z: currentZ };
        save.set('stepGoal.lastPosition', lastX);
        
        // Trigger updateHTML
        updateHTML();
      }
    }
  };
}