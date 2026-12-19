# TIA CITY — Physics, AI & TIA LAB Tower

## City and gameplay
- Central collision system in `src/collision.js` with spatial-grid broad-phase.
- Player, vehicles and pedestrians use static and dynamic colliders.
- 32 rigged pedestrians with sidewalk navigation, avoidance and corrected facing.
- Dense traffic, signals, vehicle controls and speed-dependent steering.
- First-person controls, vehicles, day/night, weather and graphics settings are preserved.

## TIA LAB tower
- Added `src/tower.js` with a 137 m exterior tower at city block `(105, 105)`.
- Exterior: glass curtain wall, purple structural fins, illuminated signs, spire, beacon, plaza, planters, benches and collision walls.
- Lobby: reception, founder/history/vision/facilities kiosks, holographic TIA LAB mark, building map, elevators and stairs.
- Ten science floors: math, physics, biology, chemistry, earth, space, technology, data, AI, encyclopedia.
- Forty lab rooms, four per floor, based on Tia Lab sections from `assets/routes.js`.
- Elevator reaches all ten floors. Stairs move one floor up or down.
- Interactive lab panels include function plotting, geometry, prime sieve, sequences, gravity, projectile motion, circuits, optics, cells, body systems, genetics, atom builder, periodic table, pH, molecules, Earth layers, rocks, minerals, earthquakes, solar system, orbits, planets, light time, logic gates, robot arm, engineering, sorting, charts, regression, perceptron, classification, k-means, genetic algorithm, scientists, timeline, formulas and glossary.
- Floor content is shown only when that floor is active. Static tower geometry is merged per material to keep draw calls low.

## Tests
- `npm run test:smoke`: 60/60 passed, including real trees, pedestrians and the merged gameplay fixes.
- `npm run test:tower`: 13/13 passed.
- `npm run build`: passed.
- Tower visual captures: exterior, lobby, floor 1, floor 7, floor 10 and a lab panel.
- `npm run test:visual`: 33/34 scenarios captured before the environment crashes on scenario 34 (`setViewportSize` in SwiftShader Chromium). The same crash happens on the original code.

## Known limitations
- Responsive viewport resize crashes the SwiftShader Chromium process in this environment.
- Canvas text needs a system font in headless screenshots; normal browsers load the project font.
- The tower uses procedural geometry rather than imported architectural assets.
