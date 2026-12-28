# Graphics modules

Each file here adds one visual feature without touching the rest of the game.
The AI organisation works only in this folder; Freebuff works everywhere else.

## Contract

```js
export function create({ THREE, group, city, camera, random }) {
  // build meshes once and add them to `group` (never to the scene)
  return { update(delta, { night, hour, weather, quality, elapsed, camera }) {} }; // optional
}
```

Then add the file name (without `.js`) to `ENABLED` in `enabled.js`.

## Rules
- Import nothing except what `create` receives and the helpers in `./kit.js`. No new assets, no network, no external code.
- At most 6 drawable objects and 40,000 triangles per module. Use InstancedMesh or Points.
- Use `random()`, not `Math.random()`. Allocate nothing inside `update`.
- Visual only: no colliders, no input, no HTML.
- Original designs only: no real brands, logos or copies from other games.
- `city.colliders` holds `{minX,maxX,minZ,maxZ,type}`; `type` is `building` (has `height`),
  `street-light`, `tree`, `bench`, `traffic-light`, `trash-bin`, `bus-stop`.
- Roads run along x or z = -140, -70, 0, 70, 140 (half width 7, sidewalk centre 8.7 from the line;
  sidewalk top is y = 0.2). TIA LAB stands in x 82..128, z 82..128: keep that area clear.
