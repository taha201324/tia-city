# TIA CITY

A browser-based first-person 3D city walking experience built with JavaScript and Three.js.

## Run locally

The project uses native JavaScript modules. Start a local static server from the project directory:

- Python: \`python -m http.server 8000\`
- Node: \`npx serve .\`

Then open \`http://localhost:8000\`.

Opening \`index.html\` directly as a file may be blocked by browser module security rules.

## Controls

- **W A S D** or arrow keys: walk
- **Mouse**: look around
- **Shift**: run
- **Esc**: release the mouse
- On-screen controls: toggle rain, day/night, and ambient sound

## Features

- First-person camera with pointer lock
- Procedurally assembled city blocks, roads, sidewalks, buildings, trees and streetlights
- Walkable collision boundaries around buildings
- Moving road traffic, a bus, pedestrians and traffic signals
- Rain toggle, wet road material and day/night lighting
- Responsive HUD and start screen

Three.js is loaded from jsDelivr, so an internet connection is required.