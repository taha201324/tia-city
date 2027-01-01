// Unit tests for traffic signals, stop lines and junction clearing.
// Run: node tests/traffic.mjs
import { signalStateAt, nextIntersectionAlong, redLightDecision, junctionBlocked, groupVehiclesByLane, activeAfterDensity, normalizeDensityFactor, STOP_LINE_CLEARANCE } from '../src/traffic.js';

let passed = 0, total = 0;
function check(name, condition, detail = '') {
  total++;
  if (!condition) {
    console.error(`[FAIL] ${name}${detail ? ' — ' + detail : ''}`);
    process.exitCode = 1;
  } else {
    passed++;
    console.log(`[PASS] ${name}${detail ? ' — ' + detail : ''}`);
  }
}
const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));

// 1. The cycle alternates with an all-red clearance between directions and never shows green on both axes.
let bothGreen = 0, bothYellow = 0, allRedSamples = 0;
const seen = new Set();
for (let t = 0; t < 20; t += 0.05) {
  const z = signalStateAt(t, 'z');
  const x = signalStateAt(t, 'x');
  seen.add(`${z}/${x}`);
  if (z === 'green' && x === 'green') bothGreen++;
  if (z === 'yellow' && x === 'yellow') bothYellow++;
  if (z === 'red' && x === 'red') allRedSamples++;
}
check('Traffic signal cycle is periodic (20s)', signalStateAt(0, 'z') === signalStateAt(20, 'z') && signalStateAt(3, 'x') === signalStateAt(23, 'x'));
check('Signals never show green or yellow on both axes at once', bothGreen === 0 && bothYellow === 0, `${bothGreen} green conflicts, ${bothYellow} yellow conflicts`);
check('Both directions get green and yellow phases', seen.has('green/red') && seen.has('yellow/red') && seen.has('red/green') && seen.has('red/yellow'));
check('All-red clearance exists between directions', allRedSamples >= 40, `${(allRedSamples * 0.05).toFixed(2)}s all-red per cycle`);
check('Negative elapsed time stays valid', ['green', 'yellow', 'red'].includes(signalStateAt(-3.2, 'z')));

// 2. Next junction search picks the right crossing in both driving directions.
check('Next junction forward', nextIntersectionAlong(-30, 1) === 0 && nextIntersectionAlong(60, 1) === 70);
check('Next junction backward', nextIntersectionAlong(30, -1) === 0 && nextIntersectionAlong(-60, -1) === -70);
// Keep the current junction selected through the 5m clearance margin in both directions.
check('Forward lookup retains a junction until 5m beyond it',
  nextIntersectionAlong(65, 1) === 70 && nextIntersectionAlong(75, 1) === 70 && nextIntersectionAlong(75.01, 1) === 140);
check('Reverse lookup retains a junction until 5m beyond it',
  nextIntersectionAlong(75, -1) === 70 && nextIntersectionAlong(65, -1) === 70 && nextIntersectionAlong(64.99, -1) === 0);
check('Negative-coordinate junction clearance is directionally symmetric',
  nextIntersectionAlong(-75, 1) === -70 && nextIntersectionAlong(-64.99, 1) === 0 &&
  nextIntersectionAlong(-65, -1) === -70 && nextIntersectionAlong(-75.01, -1) === -140);

// 3. Red light stop: simulate a car approaching at 10 m/s that must stop behind the line and never cross it.
function simulate({ ahead, dir = 1, startTime, baseSpeed = 10, seconds = 8 }) {
  let pos = ahead, speed = baseSpeed, crossed = false;
  const dt = 1 / 60;
  for (let i = 0; i < seconds * 60; i++) {
    const elapsed = startTime + i * dt;
    const decision = redLightDecision({ ahead: pos, axis: 'z', dir, elapsed, speed });
    const target = decision ? Math.min(baseSpeed, decision.targetSpeed) : baseSpeed;
    speed = speed < target ? damp(speed, target, 0.9, dt) : damp(speed, target, decision ? 5.5 : 2.4, dt);
    if (target === 0 && speed < 0.12) speed = 0;
    const prev = pos;
    let next = prev + dir * speed * dt;
    if (decision && decision.mustStop) {
      const before = (decision.stopLine - prev) * dir >= -0.001;
      const past = (decision.stopLine - next) * dir < 0;
      if (before && past) { next = decision.stopLine; speed = 0; }
      if (before && (next - decision.stopLine) * dir > 0.05) crossed = true;
    }
    pos = next;
    if (decision && decision.targetSpeed === 0 && speed === 0 && Math.abs(pos - decision.stopLine) < 0.01) break;
  }
  return { pos, speed, crossed, stopLine: 0 - dir * STOP_LINE_CLEARANCE };
}
// elapsed = 11.3 → cycle 13.8 → x green, z red.
const red = simulate({ ahead: -30, startTime: 7.0 });
const behind = (red.stopLine - red.pos) * 1;
check('Car on red stops behind the stop line', red.speed === 0 && behind >= -0.06 && behind <= 0.85, `pos=${red.pos.toFixed(2)} stopLine=${red.stopLine.toFixed(2)} gap=${behind.toFixed(2)}m`);
check('Car on red never crosses the stop line', !red.crossed);
// Red for z, approaching in the negative direction (dir -1) toward junction at 0 from z=30.
const redReverse = simulate({ ahead: 30, dir: -1, startTime: 7.0 });
const behindReverse = (8.6 - redReverse.pos) * -1;
check('Red light also stops cars driving the other way', redReverse.speed === 0 && behindReverse >= -0.06 && behindReverse <= 0.85, `pos=${redReverse.pos.toFixed(2)} gap=${behindReverse.toFixed(2)}m`);

// 4. A red light 40m away does not brake the car yet; a car already inside the junction clears it.
check('Red light far away is ignored until the approach zone', redLightDecision({ ahead: -98, axis: 'z', dir: 1, elapsed: 7.0, speed: 10 }) === null);
check('Car already past the line clears the junction on red', redLightDecision({ ahead: -4, axis: 'z', dir: 1, elapsed: 11.3, speed: 8 }) === null);

// 5. Yellow dilemma zone: a fast car too close to stop safely proceeds, a far one stops.
const yellowTime = 8.0; // elapsed = 6.3 → cycle 8.8 → z yellow
check('Yellow phase for z at elapsed 6.3', signalStateAt(6.3, 'z') === 'yellow');
check('Yellow: close fast car proceeds instead of slamming the brakes', redLightDecision({ ahead: -11.5, axis: 'z', dir: 1, elapsed: 6.3, speed: 11 }) === null);
const yellowStop = redLightDecision({ ahead: -24, axis: 'z', dir: 1, elapsed: 6.3, speed: 11 });
check('Yellow: far car can stop and does', Boolean(yellowStop && yellowStop.mustStop));

// 6. Green phase does not stop traffic.
check('Green phase lets cars through', redLightDecision({ ahead: -12, axis: 'z', dir: 1, elapsed: 1.0, speed: 8 }) === null);

// 7. Junction box occupancy prevents cross traffic from blocking the intersection.
const zCar = { axis: 'z', roadLine: 0, pos: 60, dir: 1 };
const crossInside = { axis: 'x', roadLine: 70, pos: 5, dir: 1 };
const crossAway = { axis: 'x', roadLine: 70, pos: 30, dir: 1 };
const sameRoad = { axis: 'z', roadLine: 0, pos: 58, dir: 1 };
check('Cross traffic inside the junction blocks entry', junctionBlocked(zCar, [crossInside], 70));
check('Cross traffic outside the junction box does not block', !junctionBlocked(zCar, [crossAway, sameRoad], 70));
check('Cross traffic on another road does not block', !junctionBlocked(zCar, [{ axis: 'x', roadLine: 0, pos: 1, dir: 1 }], 70));
check('Inactive stale traffic does not hold the junction blocked',
  !junctionBlocked(zCar, [{ ...crossInside, active: false }], 70));
check('A player-driven vehicle still physically occupies the junction',
  junctionBlocked(zCar, [{ ...crossInside, driven: true, active: true }], 70));
check('A parked vehicle inside the box remains a physical obstruction',
  junctionBlocked(zCar, [{ ...crossInside, parked: true, active: true }], 70));

// 8. A car that enters on green while the crossing is occupied must stop behind the line.
function stopsForBlockedJunction() {
  const car = { axis: 'z', roadLine: 0, pos: 60, dir: 1, speed: 8 };
  const other = [{ axis: 'x', roadLine: 70, pos: 4, dir: 1 }];
  const next = nextIntersectionAlong(car.pos, car.dir);
  const stopLine = next - car.dir * STOP_LINE_CLEARANCE;
  const distanceToStop = (stopLine - car.pos) * car.dir;
  const blocked = junctionBlocked(car, other, next);
  const decision = blocked && distanceToStop >= -1.2 && distanceToStop < 6
    ? { stopLine, mustStop: true, targetSpeed: Math.max(0, (distanceToStop - 0.7) * 2.2) }
    : null;
  return { blocked, stopLine, decision };
}
const box = stopsForBlockedJunction();
check('Car yields at the line when a crossing car is in the junction', box.blocked && box.decision && box.decision.stopLine === 61.4 && box.decision.mustStop);


// 9. Lane grouping excludes inactive, parked and player-driven vehicles.
const laneTraffic = [
  { id: 'active', axis: 'z', lane: 1, dir: 1, active: true },
  { id: 'inactive', axis: 'z', lane: 1, dir: 1, active: false },
  { id: 'driven', axis: 'z', lane: 1, dir: 1, active: true, driven: true },
  { id: 'parked', axis: 'z', lane: 1, dir: 1, active: true, parked: true },
  { id: 'other-lane', axis: 'z', lane: 2, dir: 1, active: true }
];
const groupedLanes = groupVehiclesByLane(laneTraffic);
const sameLane = groupedLanes.get('z:1:1') || [];
check('Lane grouping keeps active traffic exactly once',
  sameLane.length === 1 && sameLane[0].id === 'active');
check('Lane grouping ignores inactive, parked and player-driven vehicles',
  !sameLane.some(vehicle => ['inactive', 'driven', 'parked'].includes(vehicle.id)));
check('Lane grouping keeps separate lanes isolated',
  (groupedLanes.get('z:2:1') || []).length === 1);

console.log(`Traffic unit tests: ${passed}/${total} passed`);

const densitySet = new Set();
const drivenVehicle = { driven: true, parked: false, active: true };
const parkedExtra = { driven: false, parked: true, parkedExtra: true, active: true };
const regularTraffic = { driven: false, parked: false, active: true };
check('Density changes keep the player-driven vehicle active outside the traffic slice',
  activeAfterDensity(drivenVehicle, true, densitySet.has(drivenVehicle), 0.2));
check('Low traffic density still hides optional parked vehicles',
  !activeAfterDensity(parkedExtra, false, false, 0.2));
check('High traffic density restores optional parked vehicles',
  activeAfterDensity(parkedExtra, false, false, 0.8));
check('Traffic density follows the selected active traffic slice',
  !activeAfterDensity(regularTraffic, true, false, 0.2));
check('Non-traffic vehicles keep their existing active state',
  activeAfterDensity({ active: true }, false, false, 0.2));

check('Density factors clamp valid values and recover from invalid settings',
  normalizeDensityFactor(1.4) === 1 && normalizeDensityFactor(-0.2) === 0
    && normalizeDensityFactor('0.4') === 0.4 && normalizeDensityFactor(NaN) === 0.65
    && normalizeDensityFactor(Infinity, 0.2) === 0.2);
