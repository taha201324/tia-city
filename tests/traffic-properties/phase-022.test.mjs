import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 022', () => {
  assert.equal(signalStateAt(18.63, 'z'), 'green');
  assert.equal(signalStateAt(18.63, 'x'), 'red');
});
