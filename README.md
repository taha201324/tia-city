# TIA CITY

TIA CITY is a browser-based first-person city exploration project built with JavaScript and Three.js.

## Run locally

The project uses native JavaScript modules. Start a static server from the repository directory:

- Python: `python -m http.server 8000`
- Node: `npx serve .`

Then open `http://localhost:8000`. Opening `index.html` directly as a file may be blocked by browser module security rules.

## Controls

- **W A S D** or arrow keys: walk
- **Mouse**: look around from eye level
- **Shift**: run
- **Space**: jump
- **Esc**: release the mouse so the HUD buttons can be clicked
- **Click the 3D view**: capture the mouse again

The lower-right HUD buttons control graphics quality, weather, day/night and ambient sound. Press **Esc**, click the desired button, then click the game view to continue.

## Current systems

- First-person camera at human eye height with visible forearms and hands
- Smooth walking/running acceleration, jump gravity and building collision
- High-detail rigged pedestrian asset with walk animation, plus local fallback people while it loads
- Connected multi-road city layout with sidewalks, lane markings and crossings
- Procedural building facades with glass, shop signs, roof details and distance-based building LOD
- Physically based materials, procedural surface maps, environment reflections and atmospheric sky
- Instanced street furniture, lamps and vegetation
- Park, fountain, benches, bus shelters, parking markings and street bins
- Moving road traffic, pedestrians and traffic signals
- Rain toggle, wet surfaces, day/night lighting and ambient sound
- Four graphics presets, including an RTX 5090 preset with higher render scale, 4K shadow maps, SSAO and subtle bloom

## Performance notes

The high-end preset is aimed at powerful desktop GPUs. Actual frame rate depends on monitor resolution, browser, drivers, scene visibility and GPU. The RTX 5090 preset is a graphics profile, not a guarantee of any specific frame rate. The game uses WebGL and does not implement hardware ray tracing.

## Third-party asset

The realistic rigged pedestrian model is sourced from Grab3D's CC0 model library. The source asset is the *Man in T-Shirt and Jeans* rigged GLB, with PBR textures and walk/run clips:
https://grab3d.com/models/characters/man-in-t-shirt/

The model is loaded from its published download endpoint at runtime, so the first load requires an internet connection and availability of that host.

## Validation

GitHub Actions runs JavaScript syntax checks and Playwright browser tests for scene startup, first-person camera height, walking, running, mouse look, jumping, landing and wall collision. The real pedestrian asset is also checked in the browser test.
