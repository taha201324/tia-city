import assert from 'node:assert/strict';
import {
  buildSpatialGrid,
  querySpatialGrid,
  circleIntersectsAABB,
  circleIntersectsOBB,
  resolveCircleAgainstBoxes,
  resolveCircleAgainstCircles
} from '../src/collision.js';

const wall = { minX: 0, maxX: 2, minZ: 0, maxZ: 2 };
const grid = buildSpatialGrid([wall], 4);
assert.equal(querySpatialGrid(grid, 1, 1, 0.5).length, 1, 'spatial grid should return nearby colliders');
assert.equal(circleIntersectsAABB(2.2, 1, 0.3, wall), true, 'circle should overlap the AABB');
assert.equal(circleIntersectsAABB(2.5, 1, 0.3, wall), false, 'circle outside the AABB should not overlap');

const pushed = { x: 1.9, z: 1 };
resolveCircleAgainstBoxes(pushed, 0.5, grid);
assert.equal(circleIntersectsAABB(pushed.x, pushed.z, 0.5, wall), false, 'box resolution should push the circle clear');

assert.equal(circleIntersectsOBB(1.2, 0, 0.3, 0, 0, 1, 2, 0), true, 'circle should overlap a vehicle-sized OBB');
assert.equal(circleIntersectsOBB(1.5, 0, 0.3, 0, 0, 1, 2, 0), false, 'circle should clear the vehicle side');
assert.equal(circleIntersectsOBB(0, 1.2, 0.3, 0, 0, 1, 2, Math.PI / 2), true, 'rotated OBB should preserve world-space bounds');

const largeBox = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
const largeGrid = buildSpatialGrid([largeBox], 12);
for (const [label, start] of [
  ['left face', { x: -8, z: 0 }],
  ['right face', { x: 8, z: 0 }],
  ['near face', { x: 0, z: -8 }],
  ['far face', { x: 0, z: 8 }]
]) {
  const position = { ...start };
  resolveCircleAgainstBoxes(position, 0.5, largeGrid);
  assert.equal(circleIntersectsAABB(position.x, position.z, 0.5, largeBox), false,
    'circle embedded near the ' + label + ' must be fully expelled');
}
const deepInside = { x: 0, z: 0 };
resolveCircleAgainstBoxes(deepInside, 0.5, largeGrid);
assert.equal(circleIntersectsAABB(deepInside.x, deepInside.z, 0.5, largeBox), false,
  'circle at the centre of a large box must escape in one resolution pass');

const coincident = { x: 0, z: 0 };
resolveCircleAgainstCircles(coincident, 0.5, [{ x: 0, z: 0, radius: 0.5 }]);
assert.ok(Math.hypot(coincident.x, coincident.z) >= 1, 'coincident dynamic circles must be separated');

console.log('Collision unit tests: 13/13 passed');

import { normalizeGridCellSize } from '../src/collision.js';

test('spatial grid rejects invalid cell sizes and keeps queries finite', () => {
  assert.equal(normalizeGridCellSize(0), 12);
  assert.equal(normalizeGridCellSize(-4), 12);
  assert.equal(normalizeGridCellSize(NaN), 12);
  assert.equal(normalizeGridCellSize(Infinity, 24), 24);
  assert.equal(normalizeGridCellSize(1000), 256);

  const grid = buildSpatialGrid([{ minX: -2, maxX: 2, minZ: -2, maxZ: 2 }], 0);
  assert.equal(grid.cellSize, 12);
  assert.equal(querySpatialGrid(grid, NaN, 0).length, 0);
  assert.equal(querySpatialGrid(grid, 0, 0, Infinity).length, 1);
});

test('dynamic circle collisions ignore malformed colliders instead of poisoning the player position', () => {
  const position = { x: 0, z: 0 };
  resolveCircleAgainstCircles(position, 0.5, [
    { x: NaN, z: 0, radius: 10 },
    { x: 0, z: Infinity, radius: 10 },
    { x: 0, z: 0, radius: -100 },
    { x: 0, z: 0, radius: Infinity }
  ]);
  assert.equal(Number.isFinite(position.x), true);
  assert.equal(Number.isFinite(position.z), true);
});
