import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 036', () => {
  assert.equal(signalStateAt(30.25, 'z'), 'red');
  assert.equal(signalStateAt(30.25, 'x'), 'green');
});
