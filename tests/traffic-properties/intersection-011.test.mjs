import test from 'node:test';
import assert from 'node:assert/strict';
import { nextIntersectionAlong } from '../../src/traffic.js';

test('intersection lookup handles forward and reverse travel sample 011', () => {
  assert.equal(nextIntersectionAlong(154.3, 1), 210);
  assert.equal(nextIntersectionAlong(154.3, -1), 140);
});
