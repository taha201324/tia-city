# TIA CITY

TIA CITY is a browser-based first-person 3D city exploration project built with JavaScript and Three.js. The playable camera stays at human eye level. Hands and a body model are not shown.

## Run locally

The project uses native JavaScript modules. Start a static server from the repository directory:

- Python: `python -m http.server 8000`
- Node: `npx serve .`

Then open `http://localhost:8000`. Opening `index.html` directly as a file may be blocked by browser module security rules.

For development and automated QA dependencies:

```bash
npm install
npm run build
npm run test:smoke
npm run test:visual
```

## Controls

On foot:

- **W A S D**: move
- **Mouse**: look around from eye level
- **Shift**: run
- **Space**: jump
- **Ctrl**: crouch
- **E**: greet a nearby pedestrian or flash a nearby car's lights
- **F**: enter or exit a nearby car
- **Esc**: pause, or close settings when settings are open

Driving:

- **W / S**: accelerate / reverse
- **A / D**: steer
- **Space**: brake
- **Mouse**: look around inside the cabin
- **F**: exit the car on foot
- **Esc**: pause

The pause menu freezes the player, traffic and pedestrians. The mouse-look uses pointer lock. If the browser refuses pointer lock, the game falls back to drag-look with the mouse and tells the player in the bottom hint. Both modes are available from the start screen and from the pause menu.

## Systems

- **First-person player**: eye-height camera, acceleration, walk/run, jump, crouch, head bob, building collision and a mouse sensitivity setting.
- **City**: two multi-lane avenues with sidewalks, curbs, crosswalks, lane markings, a park with paths and benches, bus stops, street lamps with light pools, bins, trees, parking bays, alleys and a distant skyline ring. Road and sidewalk segments stop at intersections. A decorative stream and bridge sit beside the TIA LAB plaza, and two courtyard shops have enterable interiors with walls, floor and counter.
- **Buildings**: six facade materials plus twelve window variants, tiled windows (some lit at night), storefront glass, signboards, awnings, balconies, air-conditioning units, parapets, roof clutter and per-cell LOD that hides far building detail.
- **Rendering**: WebGL2, PBR materials, procedural textures, PMREM environment maps for morning and noon, sunset and night, soft shadows, tone mapping, fog, sky shader, drifting clouds, stars and controlled SSAO/bloom at the two top presets. Geometry is merged per city cell and props are instanced, so each car takes about six draw calls and the economy preset stays well below 200 road-view draw calls.
- **Day/night cycle**: continuous time of day with morning, noon, sunset and night presets, a time slider, an optional automatic time flow, sun/moon lighting, lit windows, lamp color and night environment reflections.
- **Weather**: clear, cloudy, rain, fog and snow. Rain adds streak particles, wet reflective roads and sidewalks, and hides stars. Fog adds near distance fog. Snow adds flakes and lightens the road, sidewalk and grass surfaces. Weather can change from the HUD button or the settings screen.
- **Pedestrians**: 22 real rigged human models from the bundled CC0 GLB (`assets/people/quaternius-human.glb`, one skinned mesh, walk and idle animation clips). Skin, hair, shirt, pants and shoes are painted per person with vertex colors. Walkers use sidewalk lanes between intersections; idle people stand near shops and stops. Density depends on the graphics preset.
- **Traffic**: sedans, hatchbacks, vans and one bus, built from an extruded side profile with glass cabin, pillars, roof, dashboard, steering wheel, plates and lamps. Each car uses merged meshes plus one instanced wheel mesh. Cars follow lane direction, keep distance, stop at red lights and loop. Six parked cars and the bus can be entered.
- **Driving**: first-person seat inside the cabin, steering wheel, acceleration, reverse, braking, steering, wheel spin, body roll and pitch, collision with buildings and other cars, free look with the mouse, headlight spotlight at night and re-enterable parked cars. Vehicles take collision damage (repair at the repair shop near -32, 32), consume fuel (refill at the gas station near 32, -32) and stall when empty. A parked motorcycle has its own physics and seat camera.
- **Extras**: full-screen map with M and the mission marker, three-step first-start tutorial, remappable keys saved under `tia-city-keys-v1`, Gamepad API support, touch joystick and buttons on mobile, generated car horn (Q) and radio (R), generated ambient music, and surface-aware footsteps on grass, asphalt and indoors.
- **Audio**: synthesized Web Audio for city hum, wind, rain, nearby traffic, footsteps (surface-aware), brake squeal, engine, horn, radio, ambient music and menu clicks, with a sound toggle and volume slider.
- **Interface**: start screen, loading screen, HUD with clock, weather and quality buttons, right-side control panel that highlights pressed keys and switches to vehicle controls while driving, pause menu, settings screen with five tabs (graphics, audio, controls, environment, guide), settings saved in `localStorage` under `tia-city-settings-v1`, and responsive layouts down to narrow phone-width viewports.
- **Quality presets** (settings → گرافیک):
  - **اقتصادی (Low)**: 0.75 render scale, no shadows, 320 m fog distance, no post effects, lower traffic and pedestrian density. Automatically selected on software renderers (SwiftShader/llvmpipe).
  - **متعادل (Medium)**: native render scale, 1536 shadow maps, 520 m view distance. Default on Intel integrated graphics and the initial preset for other GPUs.
  - **فوق‌العاده (High)**: 1.5 render scale, 3072 shadow maps, 800 m view distance, SSAO and bloom, full density.
  - **حداکثر (Ultra)**: 2.0 render scale, 4096 shadow maps, 1000 m view distance, SSAO, bloom and full rain density.

## Third-party asset

The pedestrian GLB is bundled in `assets/people/quaternius-human.glb` and is distributed under the CC0 license. The license text is in `assets/people/CC0-1.0.txt`.

## Real browser tests

`npm run test:smoke` runs 45 gameplay checks in Chromium: start-up, HUD state, rigged pedestrians and their movement, traffic and signals, walking, running, jumping, crouching, camera look and sensitivity, wall collision, the start button and pointer lock/fallback, pause freezing, all settings tabs, time and weather, resume, entering a car, driving, steering, braking, engine audio, exiting and re-entering, and draw-call budget.

`npm run test:visual` runs 34 screenshot scenarios and writes them, with `report.json` and `index.html`, to `artifacts/screenshots/`. Each screenshot is checked for image health (size, color variation, luminance variance, black coverage). Scenarios cover the start screen, first-person views, movement keys, interactions, storefronts, park, building facades, rigged pedestrians and a close-up, traffic, vehicle cockpit, driving, exit, night, rain day/night, fog, noon, sunset, HUD key highlighting, the control panel, pause menu, settings tabs and quality switching, guide, resume, and a narrow mobile layout. Gameplay movement and driving use fixed-step simulation after real key events, because software rendering is slow in CI.

Both test scripts and the QA workflow use `.github/workflows/ci.yml` and `.github/workflows/tia-city-visual-qa.yml`. Visual baselines are kept in a branch-scoped GitHub Actions cache. Use **Actions → TIA CITY Visual QA → Run workflow → refresh_visual_baseline** to refresh them after a planned visual change. Every visual run uploads the screenshots and report as the `tia-city-visual-qa-<run>` artifact.

## Third-party 3D assets

The following game-ready assets are bundled locally in `assets/people-real/` and `assets/trees/`; the game does not request these models from a third-party host at runtime. The `Vendor licensed 3D assets` workflow downloads the original GLB files from the creator pages, validates their GLB headers, and commits them into the repository. If a bundled model cannot be loaded, the game keeps its original fallback assets visible.

### People

Six rigged civilian models by vinish.dev: Casual Man, Casual Woman, Business Man, Business Woman, Construction Worker and Doctor. The models include textured faces and clothing, a 17-bone humanoid rig, and Idle/Walk/Run clips.

Each model is credited under CC BY 4.0:
- "Casual Man" by vinish.dev, https://vinish.dev/free-3d-models/people
- "Casual Woman" by vinish.dev, https://vinish.dev/free-3d-models/people
- "Business Man" by vinish.dev, https://vinish.dev/free-3d-models/people
- "Business Woman" by vinish.dev, https://vinish.dev/free-3d-models/people
- "Construction Worker" by vinish.dev, https://vinish.dev/free-3d-models/people
- "Doctor" by vinish.dev, https://vinish.dev/free-3d-models/people

Licence: https://creativecommons.org/licenses/by/4.0/

### Trees

Three instanced tree models by vinish.dev: Oak Tree, Birch Tree and Italian Cypress. The original source includes separate trunk and leaf geometry and game-ready GLB files.

Credits under CC BY 4.0:
- "Oak Tree" by vinish.dev, https://vinish.dev/free-3d-models/trees
- "Birch Tree" by vinish.dev, https://vinish.dev/free-3d-models/trees
- "Italian Cypress" by vinish.dev, https://vinish.dev/free-3d-models/trees

Licence: https://creativecommons.org/licenses/by/4.0/

## Performance notes

The renderer uses Three.js WebGL2. GitHub Actions runs browser checks with SwiftShader software rendering, so its FPS results are diagnostic only and are not a hardware performance benchmark. Actual frame rate depends on resolution, browser, drivers, scene density and graphics preset. WebGL has no hardware ray tracing.
