import test from 'node:test';
import assert from 'node:assert/strict';
import { junctionBlocked } from '../../src/traffic.js';

test('junction occupancy boundary sample 088', () => {
  const vehicle = { axis: 'z', roadLine: 0, pos: 60, dir: 1 };
  const crossing = { axis: 'x', roadLine: 70, pos: 20.8, dir: 1 };
  assert.equal(junctionBlocked(vehicle, [crossing], 70), false);
});
