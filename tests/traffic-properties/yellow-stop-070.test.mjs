import test from 'node:test';
import assert from 'node:assert/strict';
import { redLightDecision } from '../../src/traffic.js';

test('yellow signal permits a measured stop at sample 070', () => {
  const decision = redLightDecision({ ahead: -14.95, axis: 'z', dir: 1, elapsed: 6.3, speed: 5 });
  assert.ok(decision);
  assert.equal(decision.mustStop, true);
  assert.ok(decision.targetSpeed <= 5);
});
