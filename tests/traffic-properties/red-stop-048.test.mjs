import test from 'node:test';
import assert from 'node:assert/strict';
import { redLightDecision } from '../../src/traffic.js';

test('red signal requests a safe stop at approach sample 048', () => {
  const decision = redLightDecision({ ahead: -20.75, axis: 'z', dir: 1, elapsed: 11.3, speed: 8 });
  assert.ok(decision);
  assert.equal(decision.mustStop, true);
  assert.ok(decision.targetSpeed >= 0);
});
