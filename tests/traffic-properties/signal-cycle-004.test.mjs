import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 5 full cycles at sample 004', () => {
  assert.equal(signalStateAt(0.798, 'z'), signalStateAt(0.798+20*5, 'z'));
  assert.equal(signalStateAt(0.798, 'x'), signalStateAt(0.798+20*5, 'x'));
});
