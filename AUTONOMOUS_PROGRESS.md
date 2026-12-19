# TIA CITY — Physics, AI & Living City Overhaul

## Summary
- Added central collision system in `src/collision.js` with spatial grid broad-phase.
- Updated `src/player.js` to use static grid + dynamic colliders.
- Added solid colliders for benches, trees, lamps, bus stops, trash bins, buildings in `src/world.js`.
- Rewrote pedestrian update/state machine in `src/life.js`: 32 rigged humans, sidewalk lanes, avoidance, yaw aligned with movement, animation speed matching movement.
- Updated `driveVehicle` with standard controls, stable steering, speed-dependent handling, collision with statics/vehicles/pedestrians.
- Added `getDynamicColliders` and wired it into `src/main.js`.
- Updated tests for 32 pedestrians and added backward-movement check.

## Tests
- `npm run test:smoke`: 46/46 passed.
- `npm run test:visual`: 33/34 scenarios captured and passed in this environment; scenario 34 (narrow viewport resize) crashes the Chromium GPU process during `setViewportSize` even on the original code, so it could not be verified here.
- `node --check src/*.js`: passed.

## Known limitations
- Responsive viewport resize crashes SwiftShader Chromium in this environment; not a game-code failure.
- Visual scenario 34 and final performance report not captured due to that crash.