import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 040', () => {
  assert.equal(signalStateAt(33.57, 'z'), 'red');
  assert.equal(signalStateAt(33.57, 'x'), 'green');
});
