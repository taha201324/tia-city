# Game features

Each file adds one gameplay feature. The AI organisation may write only `src/features/` and `src/gfx/`.

```js
export function create(game) {
  // game: THREE, scene, player, city, life, toast(text), hud (DOM container),
  //       save.get(key, fallback) / save.set(key, value), shared (objects shared by features),
  //       onKey(code, handler), on(event, handler), emit(event, detail)
  return { update(delta, { playing, night, weather, hour, indoors }) {} }; // optional
}
```

Add the file name to `ENABLED` in `enabled.js`.

## Rules
- Import only pure files from this folder. No new assets, no network, no external code.
- Small readouts: use `const box = game.chip()`; it goes into one shared column. Never give it `position`, and hide it
  when it has nothing to say. Only full panels go in `game.hud` directly; panels stay hidden until a key opens them.
- `game.shared.objects` is an object `{ name: Object3D }`: add yours with spread, never replace it. The loader controls
  the visibility of those objects, so hide your own children, not the registered object.
- Persian text, right to left. No `innerHTML` with data from storage or input.
- Keys already used: W A S D, E, F, H, P, J, M, N, B, C, G, I, K, L, O, Q, R, T, U, V, X, Y, Z, 0-5, 7-9, -, =, ', \, [, ], ., Space, Shift, Ctrl, Esc.
- Do not change the player, traffic or other features' state; listen to events (`mission:done`).
- Keep rules that can be tested in a pure file with a test in `tests/<name>.test.mjs`.
- On foot `player.position` (x, z, metres) and `player.yaw`; in a car `player.inVehicle.group.position`.
- Roads run at x or z = -140, -70, 0, 70, 140 (half width 7, sidewalk centre 8.7 from the line).
