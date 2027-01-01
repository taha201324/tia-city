import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 030', () => {
  assert.equal(signalStateAt(25.27, 'z'), 'yellow');
  assert.equal(signalStateAt(25.27, 'x'), 'red');
});
