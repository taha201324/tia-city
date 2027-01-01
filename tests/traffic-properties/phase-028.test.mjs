import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 028', () => {
  assert.equal(signalStateAt(23.61, 'z'), 'green');
  assert.equal(signalStateAt(23.61, 'x'), 'red');
});
