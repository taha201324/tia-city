import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 025', () => {
  assert.equal(signalStateAt(21.12, 'z'), 'green');
  assert.equal(signalStateAt(21.12, 'x'), 'red');
});
