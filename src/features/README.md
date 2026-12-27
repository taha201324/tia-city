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
- Put HTML inside `game.hud`, Persian text, right to left. No `innerHTML` with data from storage or input.
- Keys already used: W A S D, E, F, H, P, J, N, Space, Shift, Ctrl, Esc.
- Do not change the player, traffic or other features' state; listen to events (`mission:done`).
- Keep rules that can be tested in a pure file with a test in `tests/<name>.test.mjs`.
- On foot `player.position` (x, z, metres) and `player.yaw`; in a car `player.inVehicle.group.position`.
- Roads run at x or z = -140, -70, 0, 70, 140 (half width 7, sidewalk centre 8.7 from the line).
