import test from 'node:test';
import assert from 'node:assert/strict';
import { signalStateAt } from '../../src/traffic.js';

test('traffic signal cycle remains stable across 1 full cycles at sample 009', () => {
  assert.equal(signalStateAt(1.483, 'z'), signalStateAt(1.483+20*1, 'z'));
  assert.equal(signalStateAt(1.483, 'x'), signalStateAt(1.483+20*1, 'x'));
});
