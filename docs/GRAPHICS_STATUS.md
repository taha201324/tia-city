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
| 21 | Sky redesign | PART | Sky box now follows the camera (c14c83d). Note: Sky's vertex shader pins depth to the far plane, so it was never clipped; this was not the cause of the grey sunset. |
| 22 | Sunset facing-sun test | DONE (test) | `tests/city-showcase.mjs` now takes sunset/sunrise facing and back-to-sun shots with sky/frame mean RGB. Result: the sunset is NOT yet orange. Open problem. |
| 23 | Sunrise | PART | Test views exist; look not tuned. |
| 24-27 | Clouds, scattering, fog, volumetrics | TODO | |
| 28-30 | Rain, wet ground, puddles | TODO | Basic wetness already existed. |
| 31-40 | Terrain, kerbs, roads, markings, architecture, interiors, props, trees, wind, vegetation | TODO | |
| 41-45 | Cars, pedestrians, animation, lights | TODO | Crowd density raised earlier (72 people, 112 vehicles). |
| 46-49 | Camera, AA, post, LOD | PART | Distance culling for vehicles/pedestrians added (876b4e2). |
| 50 | Visual QA suite | PART | Showcase (13 views), facade (10) and tower tests run in CI; no pixel-diff yet. |
| 51-65 | Multi-language work (TS, GLSL, WebGPU, Rust/WASM, C++, Python) | TODO | Toolchain check: rustc 1.97 and wasm32-unknown-unknown present; wasm-pack, emcc, Blender, trimesh missing; network installs blocked. |
