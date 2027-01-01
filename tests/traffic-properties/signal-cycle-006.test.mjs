import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 7 full cycles at sample 006', () => {
  assert.equal(signalStateAt(1.072, 'z'), signalStateAt(1.072+20*7, 'z'));
  assert.equal(signalStateAt(1.072, 'x'), signalStateAt(1.072+20*7, 'x'));
});
