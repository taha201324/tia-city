# TIA CITY

TIA CITY is a browser-based first-person 3D city exploration project built with JavaScript and Three.js. The playable camera remains at human eye level. Third-person gameplay is not used.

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

## First-person controls

- **W A S D**: move
- **Mouse**: look around from eye level
- **Shift**: run
- **Space**: jump
- **Ctrl**: crouch
- **E**: interact with a nearby pedestrian or vehicle
- **F**: enter or exit a nearby car
- **Esc**: open the pause menu
- **Resume**: click "ادامه شهر" or press Esc again to return to first-person control

The lower-right key panel highlights pressed keys. The pause menu freezes movement and traffic until resumed. When driving, the panel switches to vehicle controls: **W/S** accelerate/reverse, **A/D** steer, **Space** brake and **F** exit.

## Current systems

- First-person camera at human eye height, with foreground-rendered hands, torso and legs when looking down
- Smooth walking/running acceleration, jump gravity, crouch height and building collision
- Rigged pedestrian crowd with walk/run clips, normalized to human-scale height from the bundled GLB bounds
- The CC0 rigged GLB model is stored locally under `assets/people/`, so the crowd does not depend on a third-party download endpoint
- Connected multi-road city layout with sidewalks, lane markings and crossings
- Procedural building facades with glass, shop signs, roof details and distance-based building LOD
- Physically based materials, procedural surface maps, environment reflections and atmospheric sky
- Instanced street furniture, lamps and vegetation
- Park, fountain, benches, bus shelters, parking markings and street bins
- Moving road traffic, detailed low-poly vehicles, animated wheels, headlights, pedestrians and traffic signals
- Enterable first-person vehicles with acceleration, steering, braking, animated wheels, cockpit steering-wheel view model and synthesized speed-responsive engine audio
- Rain toggle, wet surfaces, day/night lighting and ambient sound
- Four graphics presets, including an RTX 5090 profile with higher render scale, 4K shadow maps, SSAO and subtle bloom

## Rendering and performance

The current renderer uses Three.js WebGL2 for broad browser compatibility. The high-end preset increases render resolution, shadow resolution and post-processing cost. Actual frame rate depends on monitor resolution, browser, drivers, scene visibility and GPU. The RTX 5090 preset is a graphics profile, not a guarantee of any specific frame rate. WebGL rendering does not provide hardware ray tracing.

## Third-party asset

The pedestrian GLB is bundled in `assets/people/quaternius-human.glb` and is distributed under the CC0 license. The accompanying license text is in `assets/people/CC0-1.0.txt`.

## Automated visual QA

The dedicated workflow is `.github/workflows/tia-city-visual-qa.yml`. It runs on pushes to `main`, pull requests to `main`, and manual dispatch.

Playwright runs the browser, exercises first-person movement and vehicle controls, and saves scenario screenshots under `artifacts/screenshots/`. The 21-scenario suite covers the homepage, first-person view and body, city overview, movement, running, crouching, jumping, mouse look, pedestrian interaction, buildings, rigged pedestrians, traffic, vehicle interior/driving and engine audio, night, rain, right-side controls and the ESC pause menu.

The inspection stage checks image dimensions, near-black coverage, color variation, luminance variance, DOM layout, WebGL context health and console errors. Gameplay movement and vehicle scenarios use fixed-step simulation after real Playwright key events so slow software rendering does not invalidate movement assertions.

Pixel regression baselines are stored in a branch-scoped GitHub Actions cache. The first successful run captures reviewed scenario images as the reference; later runs compare new screenshots against the previous successful baseline with per-pixel difference thresholds. To intentionally refresh the reference after a planned visual redesign, use **Actions → TIA CITY Visual QA → Run workflow → refresh_visual_baseline**. Baselines are saved only after the visual suite succeeds. The HTML report states whether the baseline was initialized, compared or refreshed.

Every workflow uploads the screenshot folder and HTML/JSON report as the `tia-city-visual-qa` artifact, including failure screenshots when a scenario fails.
