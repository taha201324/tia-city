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

const coincident = { x: 0, z: 0 };
resolveCircleAgainstCircles(coincident, 0.5, [{ x: 0, z: 0, radius: 0.5 }]);
assert.ok(Math.hypot(coincident.x, coincident.z) >= 1, 'coincident dynamic circles must be separated');

console.log('Collision unit tests: 8/8 passed');
