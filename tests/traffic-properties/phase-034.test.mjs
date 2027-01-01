import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 034', () => {
  assert.equal(signalStateAt(28.59, 'z'), 'red');
  assert.equal(signalStateAt(28.59, 'x'), 'green');
});
