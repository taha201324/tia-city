import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 026', () => {
  assert.equal(signalStateAt(21.95, 'z'), 'green');
  assert.equal(signalStateAt(21.95, 'x'), 'red');
});
