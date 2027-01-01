import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 9 full cycles at sample 008', () => {
  assert.equal(signalStateAt(1.346, 'z'), signalStateAt(1.346+20*9, 'z'));
  assert.equal(signalStateAt(1.346, 'x'), signalStateAt(1.346+20*9, 'x'));
});
