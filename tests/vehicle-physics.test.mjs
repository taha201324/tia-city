import test from 'node:test';
import assert from 'node:assert/strict';
import { collisionDamageForSpeed } from '../src/vehicle-physics.js';

test('low-speed contact does not damage the vehicle', () => {
  assert.equal(collisionDamageForSpeed(0), 0);
  assert.equal(collisionDamageForSpeed(3), 0);
  assert.equal(collisionDamageForSpeed(-2.5), 0);
});

test('impact damage scales with speed and is direction independent', () => {
  assert.equal(collisionDamageForSpeed(8), collisionDamageForSpeed(-8));
  assert.ok(collisionDamageForSpeed(12) > collisionDamageForSpeed(6));
});

test('impact damage is capped and invalid values are ignored', () => {
  assert.equal(collisionDamageForSpeed(100), 8);
  assert.equal(collisionDamageForSpeed(24, true), 0, 'a pedestrian yielding before contact must not damage the vehicle');
  assert.equal(collisionDamageForSpeed(NaN), 0);
  assert.equal(collisionDamageForSpeed(Infinity), 0);
});
