import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FirstPersonPlayer } from '../src/player.js';

test('entering a vehicle resets walking camera state and seeds vehicle speed history', () => {
  const player = new FirstPersonPlayer(new THREE.PerspectiveCamera(), []);
  player.cameraBob = 0.04;
  player.landDip = 0.08;
  player.gait = 3;
  player.speed = 7;
  player.isRunning = true;
  const vehicle = {
    group: new THREE.Group(),
    halfWidth: 1,
    halfLength: 2,
    driveSpeed: 12
  };
  assert.equal(player.enterVehicle(vehicle), true);
  assert.equal(player.lastDriveSpeed, 12);
  assert.equal(player.cameraBob, 0);
  assert.equal(player.landDip, 0);
  assert.equal(player.gait, 0);
  assert.equal(player.speed, 0);
  assert.equal(player.isRunning, false);
  assert.equal(player.cockpitPitch, 0);
  assert.equal(player.cockpitRoll, 0);
});

test('exiting a vehicle clears stale cockpit motion before walking resumes', () => {
  const player = new FirstPersonPlayer(new THREE.PerspectiveCamera(), []);
  const vehicle = {
    group: new THREE.Group(),
    halfWidth: 1,
    halfLength: 2,
    driveSpeed: 18
  };
  assert.equal(player.enterVehicle(vehicle), true);
  player.cockpitPitch = 0.03;
  player.cockpitRoll = -0.04;
  player.lastDriveSpeed = 18;
  player.cameraBob = 0.03;
  player.landDip = 0.04;
  player.gait = 9;
  player.speed = 10;
  player.isRunning = true;
  assert.equal(player.exitVehicle(), true);
  assert.equal(player.isDriving, false);
  assert.equal(player.lastDriveSpeed, 0);
  assert.equal(player.cockpitPitch, 0);
  assert.equal(player.cockpitRoll, 0);
  assert.equal(player.cameraBob, 0);
  assert.equal(player.landDip, 0);
  assert.equal(player.gait, 0);
  assert.equal(player.speed, 0);
  assert.equal(player.isRunning, false);
});
