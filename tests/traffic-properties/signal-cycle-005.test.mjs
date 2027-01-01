import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 6 full cycles at sample 005', () => {
  assert.equal(signalStateAt(0.935, 'z'), signalStateAt(0.935+20*6, 'z'));
  assert.equal(signalStateAt(0.935, 'x'), signalStateAt(0.935+20*6, 'x'));
});
