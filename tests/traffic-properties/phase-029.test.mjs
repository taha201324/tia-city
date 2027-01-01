import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 029', () => {
  assert.equal(signalStateAt(24.44, 'z'), 'green');
  assert.equal(signalStateAt(24.44, 'x'), 'red');
});
