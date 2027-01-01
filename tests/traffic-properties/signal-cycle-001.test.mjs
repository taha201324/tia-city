import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 2 full cycles at sample 001', () => {
  assert.equal(signalStateAt(0.387, 'z'), signalStateAt(0.387+20*2, 'z'));
  assert.equal(signalStateAt(0.387, 'x'), signalStateAt(0.387+20*2, 'x'));
});
