// Crouch at five quiet scenic spots around the central park to earn saved stars.
// There is no crouch event in the engine yet, so update() watches the crouch state and
// only checks the spots on a standing -> crouching edge.
import { fa } from './kit.js';

export const SPOTS = Object.freeze([
  { id: 'park-east', name: 'چمن شرقی پارک', x: 41, z: 35 },
  { id: 'park-west', name: 'چمن غربی پارک', x: 29, z: 35 },
  { id: 'park-north', name: 'چمن شمالی پارک', x: 35, z: 29 },
  { id: 'park-south', name: 'چمن جنوبی پارک', x: 35, z: 41 },
  { id: 'park-fountain', name: 'کنار فواره پارک', x: 40, z: 40 }
]);
export const SPOT_RADIUS = 2.5;
export const SAVE_STARS = 'crouch-explorer.stars';
export const SAVE_VISITED = 'crouch-explorer.visited';

export function parseVisited(value) {
  if (!value) return [];
  if (typeof value === 'string') return value.split(',').filter(Boolean);
  if (Array.isArray(value)) return value.filter((id) => typeof id === 'string' && id);
  if (typeof value[Symbol.iterator] === 'function') return [...value];
  return [];
}

function hasVisited(visited, id) {
  if (!visited) return false;
  if (typeof visited.has === 'function') return visited.has(id);
  if (Array.isArray(visited)) return visited.includes(id);
  return parseVisited(visited).includes(id);
}

export function spotAt(x, z, spots = SPOTS, radius = SPOT_RADIUS) {
  if (x && typeof x === 'object') {
    const point = x;
    x = point.x;
    z = point.z;
  }
  if (typeof spots === 'number') {
    const r = spots;
    spots = Array.isArray(radius) ? radius : SPOTS;
    radius = r;
  }
  const r2 = radius * radius;
  for (let i = 0; i < spots.length; i++) {
    const spot = spots[i];
    const dx = x - spot.x;
    const dz = z - spot.z;
    if (dx * dx + dz * dz <= r2) return spot;
  }
  return null;
}

export const findSpot = spotAt;

// Returns the spot to reward, or null when out of range or already visited.
export function claimSpot(x, z, visited, spots = SPOTS, radius = SPOT_RADIUS) {
  if (x && typeof x === 'object') {
    const point = x;
    x = point.x;
    z = point.z;
  }
  if (typeof spots === 'number') {
    const r = spots;
    spots = Array.isArray(radius) ? radius : SPOTS;
    radius = r;
  }
  const spot = spotAt(x, z, spots, radius);
  return spot && !hasVisited(visited, spot.id) ? spot : null;
}

export const rewardAt = claimSpot;
export const rewardForSpot = claimSpot;
export const MAX_STARS = SPOTS.length;
export const KEY = 'F2';

export function normalizeProgress(starValue, visitedValue) {
  const validIds = new Set(SPOTS.map((spot) => spot.id));
  const visited = [...new Set(parseVisited(visitedValue).filter((id) => validIds.has(id)))];
  // Visited spot IDs are the source of truth. A saved star count without
  // matching discoveries must not grant extra rewards or exceed the total.
  return {
    stars: Math.min(MAX_STARS, visited.length),
    visited
  };
}

export function create(game) {
  const { player, save, toast, chip } = game;
  const box = chip();
  const rawStars = save.get(SAVE_STARS, 0);
  const rawVisited = save.get(SAVE_VISITED, '');
  const progress = normalizeProgress(rawStars, rawVisited);
  let stars = progress.stars;
  const visited = new Set(progress.visited);
  if (stars !== rawStars) save.set(SAVE_STARS, stars);
  const normalizedVisited = progress.visited.join(',');
  if (rawVisited !== normalizedVisited) save.set(SAVE_VISITED, normalizedVisited);
  let wasCrouching = false;

  const label = () => `⭐ کاوشگر خمیده: ${fa(stars)} از ${fa(SPOTS.length)} ستاره`;
  box.hidden = stars === 0 && visited.size === 0;
  if (!box.hidden) box.textContent = label();

  // F2 is not bound by any other enabled feature (README key list only reserves letters,
  // digits 0-5 and 7-9, -, = and modifier keys; Digit6 is taken by unit-converter-speed).
  game.onKey(KEY, () => {
    if (stars === 0 && visited.size === 0) {
      toast('⭐ در پنج جای زیبای پارک خم شو تا ستاره بگیری');
      return;
    }
    const next = SPOTS.find((spot) => !visited.has(spot.id));
    toast(next
      ? `⭐ ${fa(stars)} از ${fa(SPOTS.length)} ستاره · جای بعدی: ${next.name}`
      : '⭐ هر پنج جای پارک را کشف کردی!');
  });

  return {
    update(delta, state) {
      const crouching = state && typeof state.crouching === 'boolean' ? state.crouching : player.isCrouching;
      if (!crouching) {
        wasCrouching = false;
        return;
      }
      if (wasCrouching) return;
      wasCrouching = true;
      if (player.isDriving || (state && state.driving)) return;
      const spot = claimSpot(player.position.x, player.position.z, visited);
      if (!spot) return;
      visited.add(spot.id);
      stars += 1;
      save.set(SAVE_VISITED, [...visited].join(','));
      save.set(SAVE_STARS, stars);
      box.hidden = false;
      box.textContent = label();
      toast(`⭐ ${spot.name}: ستاره ${fa(stars)} از ${fa(SPOTS.length)}`);
    }
  };
}
