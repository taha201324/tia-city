import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 037', () => {
  assert.equal(signalStateAt(31.08, 'z'), 'red');
  assert.equal(signalStateAt(31.08, 'x'), 'green');
});
