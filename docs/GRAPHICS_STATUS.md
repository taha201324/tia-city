# TIA CITY graphics overhaul: status of the 65 tasks

DONE = implemented and seen working in CI screenshots/tests. PART = partly done, limit stated. DEFERRED = not done, reason stated.
All numbers come from software rendering in CI (swiftshader), not a real GPU. Screenshots: branches `qa-screenshots` (Tower QA, city showcase) and `qa-visual-screenshots` (Visual QA).

## Lighting and rendering (1-10)
| # | Task | Status | Notes |
|---|------|--------|-------|
| 1 | Physical lighting | PART | Sun intensity/colour/ambient follow elevation and a golden-hour term; no photometric units. |
| 2 | Ambient light | DONE | Hemisphere + PMREM environment per time of day; dusk tint added. |
| 3 | Global illumination | DEFERRED | No affordable real-time GI in this Three.js setup; approximated by hemisphere + env map + SSAO at quality >= 2. |
| 4 | Sun path | DONE | Continuous elevation/azimuth (pre-existing); visible sun lowered at golden hour. |
| 5 | Shadows | DONE (pre-existing) | Directional shadow map at quality >= 1. |
| 6 | Contact shadows | DONE | `updateContactShadows` in life.js: one instanced draw call under every visible car and pedestrian. |
| 7 | AO | PART | SSAO exists at quality >= 2; roughness maps added, no baked AO maps (needs a second UV set). |
| 8 | Interior lighting | PART | Window atlas now shows rooms (curtains, blinds, furniture, lamp glow); tower lobby/labs got ceiling lights. |
| 9, 19 | Reflections, glass | PART | Puddles/wet road reflect the env map; car glass is MeshPhysical (pre-existing). No screen-space reflections. |
| 10 | Exposure / white balance | PART | Dusk fog/hemisphere/sun tint tuned; sky and fog share one horizon colour. |

## Materials (11-20)
| 11-12 | PBR, roughness maps | PART | Road/sidewalk/paving have normal + derived roughness maps (`makeRoughnessMapFromCanvas`). Facades, cars not yet. |
| 13 | Normal maps | PART | Pre-existing, derived from canvases. |
| 14 | AO maps | DEFERRED | Need uv2 on merged geometry. |
| 15, 20 | Weathering, road wear | DONE | Asphalt patches/cracks/oil, slab tones/stains, facade streaks; dusty car paint. |
| 16, 35 | Building material/architecture variety | DEFERRED | Four facade variants already exist; new building typologies need geometry work and collider updates. |
| 17 | Non-repeating textures | PART | Larger blotches reduce visible tiling; no triplanar/detail blending yet. |
| 18 | Bevels | DEFERRED | Merged box geometry; would raise triangle count in every building. |

## Sky and weather (21-30)
| 21, 25, 26, 53 | Sky, scattering, fog | DONE | `src/sky-shader.js` (GLSL): zenith/horizon gradient, horizon = fog colour, sun side warm band, glow, weather greying. |
| 22 | Sunset facing-sun test | DONE | showcase views 06b/06c with sky/frame RGB stats. Result: violet-to-peach horizon; the sun disc is hidden by buildings in the chosen view. |
| 23 | Sunrise | PART | Views exist (06d/06e); palette shared with sunset. |
| 24 | Clouds | DONE | fbm cloud layer in the sky shader, drifting, sun-lit edges, coverage per weather; frozen in capture mode. |
| 27 | Volumetric light | DEFERRED | Needs a depth-aware post pass; sky glow gives the cheap version. |
| 28 | Rain | PART | Existing rain points; wind strength rises in rain. |
| 29, 30, 54 | Wet ground, puddles | PART | `src/wet-shader.js` (GLSL): world-space puddle mask, dark mirror-smooth patches; visible but subtle in city-09b. |

## City (31-40)
| 31 | Terrain | DEFERRED | Height changes would break flat colliders, tower floor and traffic. |
| 32 | Sidewalks | PART | Raised kerb already present; unchanged. |
| 33, 34 | Asphalt, road markings | PART | Asphalt upgraded; markings unchanged. |
| 36 | Window interiors | DONE | See task 8. |
| 37 | Urban details | PART | 40 manhole covers (one draw call); signs/lamps already existed. |
| 38, 40 | Trees, vegetation | PART | Three species (pre-existing); no new species. |
| 39 | Wind | DONE | `src/wind-shader.js` (GLSL vertex sway) on all instanced trees; strength 0.35, 0.9 in rain. |

## Vehicles, people, camera (41-50)
| 41, 45 | Car detail, lights | DONE | Five-spoke alloy wheels with brake discs; brake lights brighten while slowing. |
| 42 | Worn cars | DONE | Deterministic 0-30% dust tint per vehicle. |
| 43 | Pedestrian detail | PART | Per-person clothing tint on shared models. No new meshes (no DCC tools). Original note: Uses licensed rigged GLBs (13-15k triangles each). |
| 44 | Pedestrian animation | DONE | Per-pedestrian phase offsets and idle speeds; walking speed already varied per person. |
| 46-47 | Camera, AA | DEFERRED | Unchanged. |
| 48 | Post processing | DONE | Added lens pass (vignette, chromatic aberration, grain) after tone mapping, frozen in capture mode. |
| 49 | Performance and LOD | DONE | Pedestrian frustum culling (avenue 793 to 614 draw calls, intersection 739 to 345 in CI), walkers culled at 105 m, animation LOD (full rate < 35 m, every 3rd frame to 95 m). |
| 50 | Visual QA suite | PART | 19 showcase views with colour/draw-call/memory stats, facade and tower suites, Visual QA with baselines; no automatic before/after diff yet. |

## Multi-language work (51-65)
| 51-52 | Shader architecture, PBR upgrade | PART | Each GLSL feature is a separate module (sky, wet, wind). |
| 55 | GPU particles | DEFERRED | Needs WebGPU compute; no WebGPU in CI to verify. |
| 56-58 | Rust simulation | PART | `rust/tia-sim` WASM (radius + LOD bands), built by CI to `assets/wasm`. Measured: n=184 js 0.0004 ms vs wasm 0.0003 ms; n=200000 js 1.29 ms vs wasm 0.45 ms. Not wired into the game because at 184 entities the gain is below noise. Pathfinding/traffic remain JS. |
| 59-61 | Geometry/asset tools | PART | `tools/glb_report.py` validates GLBs; CI enforces <= 1.2 MB, <= 20k triangles. No decimation/Blender (not installed). |
| 62, 65 | WebGPU prototype, hybrid selector | DONE (prototype) | `src/renderer-select.js`, `webgpu-prototype.html`, `tests/renderer-select.mjs`; CI result: WebGPU unavailable, WebGL2 fallback renders 30 frames at 2.0 ms/frame. Game stays WebGL2. |
| 63 | Web Workers | DEFERRED | Measured simulation cost (`lifeUpdateMs`) is 0.2-1.2 ms per frame in CI; the budget gate fails above 25 ms. Nothing heavy enough to justify a worker, and the simulation mutates Three.js objects directly. |
| 64 | Profiling | DONE | Showcase stats: draw calls, triangles, geometries, textures, animation updates, trees drawn, culled pedestrians, simulation ms. `tools/check_budgets.py` gates draw calls <1000, triangles <2.8M, sim <25 ms in Tower QA. |
| TS | TypeScript | PART | `tsconfig.json` + `@ts-check` JSDoc: `tsc` runs in CI on `renderer-select.js` and `sim-wasm.js`. The site is served as raw ES modules, so `.ts` files would need a build step; not adopted. |
| C++ | C++/WASM | NOT USED | No capability Rust does not already cover; emscripten not installed. |

Environment notes: wasm32 target is not installed locally, so WASM is built by the `Rust WASM module` workflow. Visual QA baselines were refreshed deliberately after the sky, cloud and culling changes (screenshots reviewed first).


## Added after the first status pass
- Tree LOD (`city.updateTreeLOD`): triangles avenue 2.49M to 2.11M, intersection 2.36M to 1.31M (CI, software render).
- God rays: radial-blur ShaderPass after SSAO, multisampled (4x) HalfFloat composer target.
- Facade roughness maps, architecture variety (cornices, piers, plinths, roof tanks, balconies), ripple/Fresnel puddles, wet car paint.
- Render budget gate (Python) in Tower QA. Last verified commit: `9762cfc` (Validate, Visual QA, Tower QA, Pages all green).

Still open: terrain (collider risk), car/pedestrian model upgrades (no DCC tools available offline), camera head-bob, AO maps (needs uv2), mid-distance low-poly tree crowns.

## LOD batch (commit 19107e9, CI green)
- `src/lod.js`: vertex-clustering decimation (JS, load time). Far trees (>75 m, no shadows) and a skinned low-poly twin of every pedestrian (>32 m).
- Measured in CI showcase: triangles avenue 2.11M to 0.80M, intersection 1.31M to 0.66M, park 2.05M to 0.84M. Draw calls +7 on avenue (615 to 622).
- Per-person clothing tint; alloy wheels; brake lights; lens pass.

## Lens and surface batch (not yet CI-verified when written)
- GLSL lens pass extended: rain drops with refraction, sun flare ghosts (only when the sun pixel is bright, so buildings occlude it), golden-hour/night split-tone grade.
- Python `tools/gen_detail_texture.py` (numpy FFT, tileable) generates `assets/textures/surface-detail.png`; GLSL grain on asphalt/sidewalk in `src/wet-shader.js` (two octaves, fades out beyond 30 m).

## WebGPU / WGSL rain (item 55, optional path)
- `src/gpu-rain.js`: WGSL compute shader simulates up to 120k raindrops; a WGSL vertex/fragment pipeline draws them as streaks on a transparent overlay canvas. Used only when `navigator.gpu` exists, not inside the tower, and while it is raining; otherwise (and in CI, which has no WebGPU) the WebGL rain is unchanged.
- NOT verified on real WebGPU hardware (none available here). Known limitation: the overlay has no depth test, so streaks are faint and can show in front of nearby walls; fade by distance limits this.

## Atmosphere batch (src/atmosphere-fx.js; not CI-verified when written)
Birds (26, instanced), falling leaves, lightning flashes in rain, passing cloud shadows (sun dimming), street steam from nearest manholes, blinking aircraft beacon on the tower mast, high cirrus layer in the sky shader, photo looks (P: cinematic/noir/vivid, quality >= 2), H hides the HUD, speed blur while driving fast (quality >= 2). Economy preset hides the particle/bird/beacon effects to keep the draw-call cap.
