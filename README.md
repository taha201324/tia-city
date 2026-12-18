# TIA CITY

TIA CITY is a browser-based third-person 3D city exploration project built with JavaScript and Three.js. This repository contains a scalable procedural city prototype and a lightweight character controller designed to be tested on mid-range desktop hardware.

## Run locally

The project uses native JavaScript modules. Start a static server from the repository directory:

- Python: `python -m http.server 8000`
- Node: `npx serve .`

Then open `http://localhost:8000`.

Opening `index.html` directly as a file may be blocked by browser module security rules.

## Controls

- **W A S D** or arrow keys: move
- **Mouse**: orbit the third-person camera
- **Shift**: run
- **Space**: jump
- **Esc**: release the mouse

The HUD also provides working controls for weather, day/night, ambient sound and three graphics presets.

## Current systems

- Third-person camera with smoothed follow and basic camera obstruction avoidance
- Procedural human character with walk/run cycle and jump motion
- Grounded movement, gravity, jump and axis-separated building collision
- Connected multi-road city layout with sidewalks, lane markings and crossings
- Procedural building facades, glass, shop signs, roof details and distance-based building LOD
- Instanced street furniture, lamps and vegetation
- Park, fountain, benches, bus shelters, parking markings and street bins
- Moving road traffic, a bus, pedestrians and traffic signals
- Procedural asphalt, concrete and grass surface textures
- Rain toggle, wet surfaces, day/night lighting and ambient sound
- Graphics presets that adjust render resolution, shadows and view distance

## Performance notes

The city uses instancing for repeated environment details, frustum culling, building LOD and fog to limit rendering cost. The graphics presets are provided for tuning. Actual frame rate depends on browser, drivers, resolution and hardware.

## Validation

GitHub Actions runs JavaScript syntax checks and a Playwright browser test covering scene startup, character presence, walking, jumping, landing and building collision.

Three.js is loaded from jsDelivr, so an internet connection is required.
