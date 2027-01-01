// Pure traffic-signal helpers, shared by the traffic simulation and unit tests.
export const SIGNAL_CYCLE = 20;
export const SIGNAL_OFFSET = 2.5;
export const INTERSECTION_SPACING = 70;
export const STOP_LINE_CLEARANCE = 8.6;
export const JUNCTION_HALF_SPAN = 9.5;

export function normalizeDensityFactor(value, fallback = 0.65) {
  const factor = Number(value);
  const defaultFactor = Number(fallback);
  const safeFallback = Number.isFinite(defaultFactor) ? Math.min(1, Math.max(0, defaultFactor)) : 0.65;
  return Number.isFinite(factor) ? Math.min(1, Math.max(0, factor)) : safeFallback;
}

// Keep player-driven vehicles active when traffic density is changed.
export function activeAfterDensity(vehicle, isTrafficVehicle, inActiveSet, trafficFactor) {
  if (!vehicle) return false;
  if (vehicle.driven) return true;
  if (vehicle.parked) return !vehicle.parkedExtra || normalizeDensityFactor(trafficFactor) >= 0.6;
  if (isTrafficVehicle) return Boolean(inActiveSet);
  return vehicle.active;
}

// Build lane occupancy for following-distance checks. Inactive, parked and
// player-driven vehicles are managed by separate simulation paths.
export function groupVehiclesByLane(vehicles) {
  const groups = new Map();
  for (const vehicle of vehicles) {
    if (!vehicle || vehicle.active === false || vehicle.driven || vehicle.parked) continue;
    const key = vehicle.axis + ':' + vehicle.lane + ':' + vehicle.dir;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(vehicle);
  }
  return groups;
}

// 20 second cycle: z green 7.5s, z yellow 1.5s, all-red 1s, x green 7s, x yellow 1.5s, all-red 1.5s.
// Every direction change is separated by an all-red phase so the junction can clear.
export function signalStateAt(elapsed, axis) {
  const cycle = (((elapsed + SIGNAL_OFFSET) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  if (cycle < 7.5) return axis === 'z' ? 'green' : 'red';
  if (cycle < 9) return axis === 'z' ? 'yellow' : 'red';
  if (cycle < 10) return 'red';
  if (cycle < 17) return axis === 'x' ? 'green' : 'red';
  if (cycle < 18.5) return axis === 'x' ? 'yellow' : 'red';
  return 'red';
}

// The next junction ahead of a vehicle on its road. Keep the current junction selected
// until the vehicle is more than 5m beyond it, so intersection occupancy checks do not
// switch to the following junction while the vehicle is still clearing the current one.
export function nextIntersectionAlong(ahead, dir, spacing = INTERSECTION_SPACING) {
  return dir > 0
    ? Math.ceil((ahead - 5) / spacing) * spacing
    : Math.floor((ahead + 5) / spacing) * spacing;
}

// Decide whether a vehicle approaching a junction must stop behind the stop line.
// Returns null when the vehicle can proceed (green, far away, or already clearing the junction).
export function redLightDecision({ ahead, axis, dir, elapsed, speed = 0, spacing = INTERSECTION_SPACING, clearance = STOP_LINE_CLEARANCE }) {
  const intersection = nextIntersectionAlong(ahead, dir, spacing);
  if (Math.abs(intersection) > 140) return null;
  const stopLine = intersection - dir * clearance;
  const distanceToStop = (stopLine - ahead) * dir;
  if (distanceToStop < -1.2 || distanceToStop > 18) return null;
  const state = signalStateAt(elapsed, axis);
  if (state === 'green') return null;
  // A car that has already crossed the line at speed must clear the junction, not stop on the tracks.
  if (distanceToStop < 0) {
    return speed > 1.2 ? null : { intersection, stopLine, distanceToStop, mustStop: true, targetSpeed: 0 };
  }
  if (state === 'yellow') {
    // Dilemma zone: stop only if a normal 4.5 m/s² stop fits before the line; otherwise drive through.
    const brakingDistance = (speed * speed) / (2 * 4.5);
    if (distanceToStop < brakingDistance + 0.5) return null;
    return { intersection, stopLine, distanceToStop, mustStop: true, targetSpeed: Math.max(0, Math.min(speed, (distanceToStop - 0.7) * 2.2)) };
  }
  return { intersection, stopLine, distanceToStop, mustStop: true, targetSpeed: distanceToStop <= 0.8 ? 0 : Math.min(speed, (distanceToStop - 0.7) * 1.8) };
}

// True when a crossing vehicle (other axis on the crossing road) currently occupies the junction box.
export function junctionBlocked(vehicle, others, intersection, halfSpan = JUNCTION_HALF_SPAN) {
  for (const other of others) {
    if (!other || other === vehicle || other.active === false || other.axis === vehicle.axis) continue;
    if (other.roadLine !== intersection) continue;
    if (Math.abs(other.pos - vehicle.roadLine) < halfSpan) return true;
  }
  return false;
}
