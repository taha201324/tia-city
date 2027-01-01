import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 033', () => {
  assert.equal(signalStateAt(27.76, 'z'), 'red');
  assert.equal(signalStateAt(27.76, 'x'), 'green');
});
