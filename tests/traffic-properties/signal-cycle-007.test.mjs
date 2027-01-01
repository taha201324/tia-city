import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 8 full cycles at sample 007', () => {
  assert.equal(signalStateAt(1.209, 'z'), signalStateAt(1.209+20*8, 'z'));
  assert.equal(signalStateAt(1.209, 'x'), signalStateAt(1.209+20*8, 'x'));
});
