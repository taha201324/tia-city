import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal phase matches the cycle window at sample 032', () => {
  assert.equal(signalStateAt(26.93, 'z'), 'red');
  assert.equal(signalStateAt(26.93, 'x'), 'red');
});
