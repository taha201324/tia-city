// Custom waypoint feature: Key B toggles a personal waypoint beacon at player position.
// First press creates a beacon at player's current position; second press removes it.
// Beacon appears in shared.objects and as a 3D glowing cyan sphere with pulse animation.
// Persian UI label "نقطهٔ شخصی" displayed right-to-left, positioned to avoid mission box (top-left), minimap (bottom-left) and control panel (right).

export function create(game) {
  const { THREE, scene, player, hud, shared, onKey } = game;
  
  // State: track if beacon is active
  let beaconActive = false;
  let beaconMesh = null;
  
  // Create the beacon mesh
  function createBeaconMesh() {
    const geometry = new THREE.SphereGeometry(0.5, 16, 16);
    const material = new THREE.MeshBasicMaterial({
      color: 0x00ffff, // cyan
      emissive: 0x00ffff,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.8
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  }
  
  // Pulse animation for the beacon
  function animatePulse(mesh, time) {
    const scale = 1 + Math.sin(time * 2) * 0.2;
    mesh.scale.setScalar(scale);
  }
  
  // Position the beacon at player's current position
  function updateBeaconPosition() {
    if (!beaconMesh) return;
    const pos = player.isDriving ? player.inVehicle.group.position : player.position;
    beaconMesh.position.set(pos.x, 0.5, pos.z);
  }
  
  // Create beacon in shared.objects
  function createBeacon() {
    const pos = player.isDriving ? player.inVehicle.group.position : player.position;
    const beaconId = 'waypoint-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    const beacon = {
      id: beaconId,
      type: 'waypoint',
      pos: { x: pos.x, y: 0, z: pos.z },
      owner: player.id || 'player'
    };
    
    // Add to shared.objects (use array push/splice as per contract)
    if (!Array.isArray(shared.objects)) shared.objects = [];
    shared.objects.push(beacon);
    
    // Create the 3D mesh
    beaconMesh = createBeaconMesh();
    beaconMesh.visible = true;
    updateBeaconPosition();
    
    // Set player flag
    player.waypointActive = true;
    
    return beacon;
  }
  
  // Remove beacon
  function removeBeacon() {
    if (!beaconMesh) return;
    
    // Remove from shared.objects
    if (Array.isArray(shared.objects)) {
      shared.objects = shared.objects.filter(o => o.type !== 'waypoint' || o.owner !== (player.id || 'player'));
    }
    
    // Remove the mesh
    scene.remove(beaconMesh);
    beaconMesh.geometry.dispose();
    beaconMesh.material.dispose();
    beaconMesh = null;
    
    // Clear player flag
    player.waypointActive = false;
  }
  
  // Toggle beacon on/off
  function toggleBeacon() {
    if (beaconActive) {
      removeBeacon();
    } else {
      createBeacon();
    }
    beaconActive = !beaconActive;
  }
  
  // Create Persian UI element
  const ui = document.createElement('div');
  ui.dir = 'rtl';
  ui.textContent = 'نقطهٔ شخصی';
  ui.style.cssText = 
    'position:fixed;' +
    'top:96px;' +  // Below mission box (top:96px)
    'left:268px;' +  // Right of mission box (width:240px, left:24px) + 4px padding
    'padding:8px 12px;' +
    'border-radius:8px;' +
    'background:#101923cc;' +
    'color:#00ffff;' +
    'font-size:12px;' +
    'font-weight:bold;' +
    'border:1px solid #00ffff66;' +
    'pointer-events:none;' +
    'opacity:0.8;' +
    'display:none;';
  hud.appendChild(ui);
  
  // Update UI visibility
  function updateUI() {
    if (beaconActive) {
      ui.style.display = 'block';
      updateBeaconPosition();
    } else {
      ui.style.display = 'none';
    }
  }
  
  // Handle Key B press
  onKey('KeyB', toggleBeacon);
  
  // Initialize player waypoint flag if not exists
  if (!player.waypointActive) {
    player.waypointActive = false;
  }
  
  return {
    update(delta, context) {
      // No per-frame allocations - only update position and animation
      if (beaconMesh && beaconActive) {
        updateBeaconPosition();
        animatePulse(beaconMesh, performance.now() / 1000);
      }
      updateUI();
    }
  };
}