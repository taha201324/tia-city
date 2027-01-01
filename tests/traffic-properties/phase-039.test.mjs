import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 039', () => {
  assert.equal(signalStateAt(32.74, 'z'), 'red');
  assert.equal(signalStateAt(32.74, 'x'), 'green');
});
