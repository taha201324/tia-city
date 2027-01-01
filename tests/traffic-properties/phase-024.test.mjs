import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 024', () => {
  assert.equal(signalStateAt(20.29, 'z'), 'green');
  assert.equal(signalStateAt(20.29, 'x'), 'red');
});
