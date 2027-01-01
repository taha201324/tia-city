import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 3 full cycles at sample 002', () => {
  assert.equal(signalStateAt(0.524, 'z'), signalStateAt(0.524+20*3, 'z'));
  assert.equal(signalStateAt(0.524, 'x'), signalStateAt(0.524+20*3, 'x'));
});
