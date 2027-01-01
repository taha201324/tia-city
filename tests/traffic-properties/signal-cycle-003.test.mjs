import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 4 full cycles at sample 003', () => {
  assert.equal(signalStateAt(0.661, 'z'), signalStateAt(0.661+20*4, 'z'));
  assert.equal(signalStateAt(0.661, 'x'), signalStateAt(0.661+20*4, 'x'));
});
