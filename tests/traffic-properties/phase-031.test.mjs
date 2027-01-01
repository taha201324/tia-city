import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 031', () => {
  assert.equal(signalStateAt(26.1, 'z'), 'yellow');
  assert.equal(signalStateAt(26.1, 'x'), 'red');
});
