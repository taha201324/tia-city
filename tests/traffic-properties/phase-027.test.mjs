import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 027', () => {
  assert.equal(signalStateAt(22.78, 'z'), 'green');
  assert.equal(signalStateAt(22.78, 'x'), 'red');
});
