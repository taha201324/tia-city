// Achievements for distance walked, distance driven and missions completed.
// Values persist through game.save; toasts on unlock; a KeyY-toggled RTL list.
// No per-frame allocations; HTML is updated at most 5 times per second.
const UPDATE_INTERVAL = 200; // ms between HTML updates (5 fps max)
const PERSIST_INTERVAL = 1; // seconds between distance save flushes

const WALK = [
  { metres: 100, name: 'اولین گام‌ها' },
  { metres: 500, name: 'پیاده‌روی شهری' },
  { metres: 1000, name: 'شهرگرد' },
  { metres: 5000, name: 'ماراتن خیابان‌ها' },
  { metres: 10000, name: 'پیاده‌روی افسانه‌ای' }
];

const DRIVE = [
  { metres: 100, name: 'آغاز رانندگی' },
  { metres: 500, name: 'راننده محله' },
  { metres: 1000, name: 'راننده شهر' },
  { metres: 5000, name: 'جاده‌نورد' },
  { metres: 10000, name: 'استاد رانندگی' }
];

const MISSIONS = [
  { count: 1, name: 'نخستین ماموریت' },
  { count: 3, name: 'ماموریت‌شناس' },
  { count: 5, name: 'پیک حرفه‌ای' },
  { count: 10, name: 'قهرمان شهر' },
  { count: 25, name: 'اسطوره تیا سیتی' }
];

function readTotal(save, key) {
  const value = Number(save.get(key, 0));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function countReached(defs, field, total) {
  let count = 0;
  while (count < defs.length && total >= defs[count][field]) count++;
  return count;
}

export function create(game) {
  const { hud, save, onKey, on, player } = game;

  let totalWalk = readTotal(save, 'achievement.walk');
  let totalDrive = readTotal(save, 'achievement.drive');
  let totalMission = readTotal(save, 'achievement.mission');

  // Thresholds already reached in previous sessions: never re-toast on load.
  let walkIndex = countReached(WALK, 'metres', totalWalk);
  let driveIndex = countReached(DRIVE, 'metres', totalDrive);
  let missionIndex = countReached(MISSIONS, 'count', totalMission);

  let dirtyWalk = false;
  let dirtyDrive = false;
  let dirtyMission = false;
  let persistTimer = 0;

  let prevX = 0;
  let prevZ = 0;
  let havePrev = false;
  let prevDriving = false;

  let listVisible = false;
  let needsRender = true;
  let renderTimer = 0;

  // Toast region: top-right, clear of mission box, minimap and control panel.
  const toastRegion = document.createElement('div');
  toastRegion.dir = 'rtl';
  toastRegion.style.cssText =
    'position:fixed;top:80px;right:20px;display:flex;flex-direction:column;' +
    'align-items:flex-end;gap:8px;max-width:240px;pointer-events:none;direction:rtl';
  hud.appendChild(toastRegion);

  // Achievements list: left side below mission box, above bottom-left minimap.
  const panel = document.createElement('div');
  panel.dir = 'rtl';
  panel.style.cssText =
    'position:fixed;top:260px;left:24px;bottom:214px;width:200px;overflow-y:auto;' +
    'background:rgba(0,0,0,0.8);color:#fff;font-family:Tahoma,sans-serif;font-size:12px;' +
    'direction:rtl;text-align:right;padding:10px 12px;border-radius:8px;' +
    'pointer-events:none;user-select:none;box-sizing:border-box;';
  panel.hidden = true;
  hud.appendChild(panel);

  const heading = document.createElement('div');
  heading.textContent = 'دستاوردها';
  heading.style.cssText = 'font-weight:bold;margin-bottom:6px;border-bottom:1px solid #ffffff33;padding-bottom:4px';
  panel.appendChild(heading);

  const rows = [];

  function addRows(defs, field, type, unit) {
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const line = document.createElement('div');
      line.style.cssText = 'margin:3px 0;line-height:1.6';
      panel.appendChild(line);
      rows.push({ type, threshold: def[field], label: def.name, unit, line });
    }
  }

  addRows(WALK, 'metres', 0, 'متر');
  addRows(DRIVE, 'metres', 1, 'متر');
  addRows(MISSIONS, 'count', 2, 'ماموریت');

  function showToast(name) {
    const item = document.createElement('div');
    item.dir = 'rtl';
    item.style.cssText =
      'background:rgba(0,0,0,0.8);color:#fff;font-family:Tahoma,sans-serif;font-size:13px;' +
      'padding:8px 12px;border-radius:8px;border:1px solid #ffd27a88;text-align:right;' +
      'direction:rtl;box-shadow:0 6px 20px #0006';
    item.textContent = '🏆 دستاورد باز شد: ' + name;
    toastRegion.appendChild(item);
    setTimeout(() => {
      if (item.parentNode === toastRegion) toastRegion.removeChild(item);
    }, 3000);
  }

  function renderList() {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const total = row.type === 0 ? totalWalk : row.type === 1 ? totalDrive : totalMission;
      if (total >= row.threshold) {
        row.line.textContent = '🏆 ' + row.label + ' — باز شد';
      } else {
        row.line.textContent =
          row.label + ' — ' + Math.round(total).toLocaleString('fa-IR') +
          ' از ' + row.threshold.toLocaleString('fa-IR') + ' ' + row.unit;
      }
    }
  }

  function persistChanged() {
    if (dirtyWalk) {
      save.set('achievement.walk', totalWalk);
      dirtyWalk = false;
    }
    if (dirtyDrive) {
      save.set('achievement.drive', totalDrive);
      dirtyDrive = false;
    }
    if (dirtyMission) {
      save.set('achievement.mission', totalMission);
      dirtyMission = false;
    }
  }

  function checkWalk() {
    let unlocked = false;
    while (walkIndex < WALK.length && totalWalk >= WALK[walkIndex].metres) {
      showToast(WALK[walkIndex].name);
      walkIndex++;
      unlocked = true;
    }
    return unlocked;
  }

  function checkDrive() {
    let unlocked = false;
    while (driveIndex < DRIVE.length && totalDrive >= DRIVE[driveIndex].metres) {
      showToast(DRIVE[driveIndex].name);
      driveIndex++;
      unlocked = true;
    }
    return unlocked;
  }

  function checkMission() {
    let unlocked = false;
    while (missionIndex < MISSIONS.length && totalMission >= MISSIONS[missionIndex].count) {
      showToast(MISSIONS[missionIndex].name);
      missionIndex++;
      unlocked = true;
    }
    return unlocked;
  }

  onKey('KeyY', () => {
    listVisible = !listVisible;
    panel.hidden = !listVisible;
    if (listVisible) {
      renderList();
      needsRender = false;
      renderTimer = 0;
    }
  });

  on('mission:done', () => {
    totalMission++;
    dirtyMission = true;
    needsRender = true;
    checkMission();
    // Mission completion (and any unlock) is saved immediately.
    persistTimer = 0;
    persistChanged();
  });

  return {
    update(delta, context) {
      if (!context || !context.playing) return;

      const driving = player.isDriving;
      const p = driving ? player.inVehicle.group.position : player.position;
      let moved = 0;
      if (havePrev && driving === prevDriving) {
        const dx = p.x - prevX;
        const dz = p.z - prevZ;
        moved = Math.hypot(dx, dz);
      } else if (!havePrev) {
        havePrev = true;
      }
      prevDriving = driving;
      prevX = p.x;
      prevZ = p.z;

      let unlocked = false;
      if (moved > 0 && Number.isFinite(moved)) {
        if (driving) {
          totalDrive += moved;
          dirtyDrive = true;
          if (checkDrive()) unlocked = true;
        } else {
          totalWalk += moved;
          dirtyWalk = true;
          if (checkWalk()) unlocked = true;
        }
        needsRender = true;
      }

      if (unlocked) {
        persistTimer = 0;
        persistChanged();
      } else {
        persistTimer += delta;
        if (persistTimer >= PERSIST_INTERVAL) {
          persistTimer = 0;
          persistChanged();
        }
      }

      if (listVisible) {
        renderTimer += delta * 1000;
        if (renderTimer >= UPDATE_INTERVAL) {
          renderTimer = 0;
          if (needsRender) {
            renderList();
            needsRender = false;
          }
        }
      }
    }
  };
}
