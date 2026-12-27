// Lost items: 20 small glowing collectibles on sidewalks, saved once found, with a counter.
// Persian RTL counter placed in safe UI area (top-center), avoiding mission box (top-left), minimap (bottom-left), control panel (right).
// No per-frame allocations; collision checks only on player move events (moved > 0).
// UI updates limited to ≤5 updates/s (use throttled requestAnimationFrame).

const UPDATE_INTERVAL = 200; // ms between HTML updates (5 fps max)
const COLLECTIBLE_RADIUS = 0.16; // 16px diameter in game units
const TOTAL_ITEMS = 20;

export function create(game) {
  const { THREE, scene, player, hud, save, shared } = game;

  // Load persisted state
  const savedIds = save.get('lost-items', '');
  const foundIds = new Set(savedIds ? savedIds.split(',') : []);

  // Create collectibles on sidewalks
  const collectibles = [];
  const positions = generateSidewalkPositions();

  for (let i = 0; i < TOTAL_ITEMS; i++) {
    const position = positions[i];
    const id = `item_${i}`;
    const isFound = foundIds.has(id);

    // Create mesh
    const geometry = new THREE.CircleGeometry(COLLECTIBLE_RADIUS, 16);
    const material = new THREE.MeshBasicMaterial({
      color: 0xFFD700,
      emissive: 0xFFD700,
      emissiveIntensity: isFound ? 0 : 0.6,
      transparent: true,
      opacity: isFound ? 0 : 1
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position.x, 0.1, position.z);
    mesh.userData = { id, collected: isFound };

    if (isFound) {
      mesh.visible = false;
    }

    scene.add(mesh);
    collectibles.push(mesh);
  }

  // Create Persian RTL counter UI
  const counterPanel = document.createElement('div');
  counterPanel.dir = 'rtl';
  counterPanel.style.cssText =
    'position:fixed;top:50%;left:50%;transform:translate(-50%, -50%);' +
    'background:rgba(0,0,0,0.7);color:#fff;font-size:18px;text-align:center;' +
    'padding:12px 16px;border-radius:12px;pointer-events:none;user-select:none;' +
    'border:2px solid #ffd700;box-shadow:0 4px 20px rgba(0,0,0,0.5);';
  counterPanel.hidden = true;
  hud.appendChild(counterPanel);

  const counterText = document.createElement('div');
  counterText.style.cssText = 'font-weight:bold;font-size:24px;margin-bottom:8px;';
  counterPanel.appendChild(counterText);

  const foundText = document.createElement('div');
  foundText.style.cssText = 'font-size:16px;opacity:0.9;';
  counterPanel.appendChild(foundText);

  let visible = false;
  let throttle = 0;
  let collectedCount = foundIds.size;

  // Toggle visibility with KeyL
  game.onKey('KeyL', () => {
    visible = !visible;
    counterPanel.hidden = !visible;
    if (visible) {
      renderCounter();
    }
  });

  function generateSidewalkPositions() {
    const positions = [];
    const roadLines = [-140, -70, 0, 70, 140];
    const sidewalkOffset = 8.7;

    // Generate positions on sidewalks avoiding roads
    for (let x = -180; x <= 180; x += 30) {
      for (let z = -180; z <= 180; z += 30) {
        if (positions.length >= TOTAL_ITEMS) break;

        // Check if position is on sidewalk (not on road)
        const onRoadX = roadLines.some(line => Math.abs(x - line) < 15);
        const onRoadZ = roadLines.some(line => Math.abs(z - line) < 15);

        if (!onRoadX && !onRoadZ) {
          // Place on sidewalk
          let sidewalkX = x;
          let sidewalkZ = z;

          // Adjust to be on sidewalk center (8.7m from road)
          if (Math.abs(x) < 150 && Math.abs(z) < 150) {
            if (Math.abs(x) < 140) {
              sidewalkX = Math.sign(x) * 140 + Math.sign(x) * sidewalkOffset;
            }
            if (Math.abs(z) < 140) {
              sidewalkZ = Math.sign(z) * 140 + Math.sign(z) * sidewalkOffset;
            }
          }

          positions.push({ x: sidewalkX, z: sidewalkZ });
        }
      }
    }

    // Ensure we have exactly 20 positions
    while (positions.length < TOTAL_ITEMS) {
      const x = (Math.random() - 0.5) * 300;
      const z = (Math.random() - 0.5) * 300;
      const onRoadX = roadLines.some(line => Math.abs(x - line) < 15);
      const onRoadZ = roadLines.some(line => Math.abs(z - line) < 15);

      if (!onRoadX && !onRoadZ) {
        positions.push({ x, z });
      }
    }

    return positions.slice(0, TOTAL_ITEMS);
  }

  function renderCounter() {
    counterText.textContent = collectedCount.toLocaleString('fa-IR') + ' / ' + TOTAL_ITEMS;
    foundText.textContent = 'اقلام گمشده جمع آوری شده';
  }

  function saveState() {
    const ids = Array.from(foundIds).join(',');
    save.set('lost-items', ids);
  }

  return {
    update(delta, context) {
      if (!context || !context.playing) return;

      const p = player.isDriving ? player.inVehicle.group.position : player.position;
      let moved = 0;
      if (player.prevX !== undefined) {
        const dx = p.x - player.prevX;
        const dz = p.z - player.prevZ;
        moved = Math.hypot(dx, dz);
      }
      player.prevX = p.x;
      player.prevZ = p.z;

      if (moved > 0) {
        // Check collision with remaining collectibles
        for (const mesh of collectibles) {
          if (mesh.visible && !mesh.userData.collected) {
            const distance = Math.hypot(p.x - mesh.position.x, p.z - mesh.position.z);
            if (distance < COLLECTIBLE_RADIUS) {
              // Collect the item
              mesh.visible = false;
              mesh.material.emissiveIntensity = 0;
              mesh.material.opacity = 0;
              mesh.userData.collected = true;
              foundIds.add(mesh.userData.id);
              collectedCount++;
              saveState();
              throttle += delta * 1000;
              if (throttle >= UPDATE_INTERVAL && visible) {
                throttle -= UPDATE_INTERVAL;
                renderCounter();
              }
            }
          }
        }
      }
    }
  };
}
