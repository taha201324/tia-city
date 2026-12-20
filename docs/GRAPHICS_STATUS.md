# TIA CITY graphics overhaul: status of the 65 tasks

Legend: DONE = changed and seen in CI screenshots; PART = partly done or not yet verified; TODO = not started.
Measured numbers come from software rendering in CI (swiftshader), not from a real GPU.

| # | Task | Status | Notes |
|---|------|--------|-------|
| 1-5 | Physical light, ambient, GI, sun path, shadows | PART | Sun path and shadows already existed; golden-hour colour/intensity strengthened (118566f, 60b9636). No GI yet. |
| 6-7 | Contact shadows, AO | TODO | SSAO exists only at quality >= 2. |
| 8 | Interior lighting | PART | Lobby and lab corridors got ceiling panels, sconces, floor strips. Building windows unchanged. |
| 9, 19 | Reflections, glass | TODO | |
| 10 | Exposure / white balance | PART | Dusk fog/hemisphere/sun tint tuned. Evening still reads grey in screenshots. |
| 11-14 | PBR, roughness, normal, AO maps | TODO | Only procedural colour maps so far. |
| 15, 17, 20 | Weathering, non-repeating textures, road wear | PART | Asphalt patches/cracks/stains, slab tones, facade streaks (118566f). Tiling still visible. |
| 16, 18 | Material variety, bevels | TODO | |
| 21, 53 | Sky shader | DONE | Custom GLSL sky `src/sky-shader.js` (7d258d6): zenith/horizon gradient, horizon colour = fog colour (no seam), warm band on the sun side, sun glow and disc, weather greying. three.js Sky kept only for the PMREM env maps. Seen in CI screenshots: day blue gradient, sunset violet-to-peach. |
| 22 | Sunset facing-sun test | DONE (test) | `tests/city-showcase.mjs` now takes sunset/sunrise facing and back-to-sun shots with sky/frame mean RGB. After the GLSL sky the sunset reads violet to peach; the sun disc is hidden behind buildings in the chosen view. |
| 23 | Sunrise | PART | Test views exist; look not tuned. |
| 24-27 | Clouds, scattering, fog, volumetrics | TODO | |
| 29, 30, 54 | Wet ground, puddles | PART | GLSL puddle patch `src/wet-shader.js` (deb457e) on road/sidewalk/paving; compiles and runs in CI. Wet vs dry views (city-09b vs city-09d) differ clearly (dark glossy road), but separate puddle shapes are not visible yet: the global wet darkening hides the mask. Needs a stronger puddle/dry contrast. |
| 28 | Rain particles | TODO | Existing rain points unchanged. |
| 31-40 | Terrain, kerbs, roads, markings, architecture, interiors, props, trees, wind, vegetation | TODO | |
| 41-45 | Cars, pedestrians, animation, lights | TODO | Crowd density raised earlier (72 people, 112 vehicles). |
| 46-49 | Camera, AA, post, LOD | PART | Distance culling for vehicles/pedestrians added (876b4e2). |
| 50 | Visual QA suite | PART | Showcase (13 views), facade (10) and tower tests run in CI; no pixel-diff yet. |
| 51 | Shader architecture | PART | Sky is its own module; PBR/asphalt shaders not yet. |
| 56-58 | Rust simulation module | PART | `rust/tia-sim` (radius test, LOD bands), built to `assets/wasm/tia_sim.wasm` by the `Rust WASM module` workflow, JS fallback in `src/sim-wasm.js`. Measured in CI: n=184 js 0.0005 ms vs wasm 0.0003 ms (no benefit at game scale); n=200000 js 1.50 ms vs wasm 0.32 ms. NOT wired into life.js because at 184 entities the saving is below measurement noise. Pathfinding/traffic not ported. |
| 59-61 | Asset tools | PART | `tools/glb_report.py` (stdlib only) validates GLBs; CI enforces <=1.2 MB and <=20k triangles. Finding: each rigged pedestrian is 13-15k triangles (the low-poly fallback is 1.6k), so 72 people are about 1M triangles: biggest LOD target. No Blender/decimation (Blender not installed). |
| 52, 54, 55 | PBR / water / GPU particle shaders | TODO | |
| 62, 65 | WebGPU prototype, hybrid renderer | TODO | |
| 63 | Web Workers | TODO | |
| 64 | Profiling | PART | Showcase stats record draw calls and triangles per view. |
| 51-65 other | TypeScript migration | TODO | |

Environment notes: rustc/cargo 1.97 are installed but the wasm32 target is not (it was only listed as available), so WASM is built in GitHub Actions. wasm-pack, emcc, Blender, trimesh are missing and network installs are blocked locally.
Visual QA baseline was refreshed after the sky change (intentional full-frame colour change, reviewed in screenshots).
