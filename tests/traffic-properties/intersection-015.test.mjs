import test from 'node:test';
import assert from 'node:assert/strict';
import { nextIntersectionAlong } from '../../src/traffic.js';

test('intersection lookup handles forward and reverse travel sample 015', () => {
  assert.equal(nextIntersectionAlong(207.5, 1), 280);
  assert.equal(nextIntersectionAlong(207.5, -1), 140);
});
