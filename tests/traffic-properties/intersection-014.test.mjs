import test from 'node:test';
import assert from 'node:assert/strict';
import { nextIntersectionAlong } from '../../src/traffic.js';

test('intersection lookup handles forward and reverse travel sample 014', () => {
  assert.equal(nextIntersectionAlong(194.2, 1), 210);
  assert.equal(nextIntersectionAlong(194.2, -1), 140);
});
