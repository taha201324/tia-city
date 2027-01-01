import test from 'node:test';
import assert from 'node:assert/strict';
import { junctionBlocked } from '../../src/traffic.js';

test('junction occupancy boundary sample 091', () => {
  const vehicle = { axis: 'z', roadLine: 0, pos: 60, dir: 1 };
  const crossing = { axis: 'x', roadLine: 70, pos: -3.60, dir: 1 };
  assert.equal(junctionBlocked(vehicle, [crossing], 70), true);
});
