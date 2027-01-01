import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 023', () => {
  assert.equal(signalStateAt(19.46, 'z'), 'green');
  assert.equal(signalStateAt(19.46, 'x'), 'red');
});
