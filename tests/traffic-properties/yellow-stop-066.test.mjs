import test from 'node:test';
import assert from 'node:assert/strict';
import { redLightDecision } from '../../src/traffic.js';

test('yellow signal permits a measured stop at sample 066', () => {
  const decision = redLightDecision({ ahead: -12.75, axis: 'z', dir: 1, elapsed: 6.3, speed: 2 });
  assert.ok(decision);
  assert.equal(decision.mustStop, true);
  assert.ok(decision.targetSpeed <= 5);
});
