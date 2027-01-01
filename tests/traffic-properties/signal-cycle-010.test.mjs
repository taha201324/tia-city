import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 2 full cycles at sample 010', () => {
  assert.equal(signalStateAt(1.620, 'z'), signalStateAt(1.620+20*2, 'z'));
  assert.equal(signalStateAt(1.620, 'x'), signalStateAt(1.620+20*2, 'x'));
});
