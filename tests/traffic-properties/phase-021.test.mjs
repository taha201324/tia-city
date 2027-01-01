import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 021', () => {
  assert.equal(signalStateAt(17.8, 'z'), 'green');
  assert.equal(signalStateAt(17.8, 'x'), 'red');
});
