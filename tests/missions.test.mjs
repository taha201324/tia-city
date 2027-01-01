import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, levelFor, normalizeCash, normalizeMissionIndex, startMission, stepMission } from '../src/features/mission-logic.js';

test('every mission can be completed by visiting its points', () => {
  for (const mission of MISSIONS) {
    const run = startMission(mission);
    let result;
    for (const p of mission.points) result = stepMission(mission, run, { ...p, driving: mission.type === 'drive' }, 1);
    assert.equal(result, 'done', mission.id);
  }
});

test('drive missions need a car and timed missions can fail', () => {
  const drive = MISSIONS.find((m) => m.type === 'drive');
  assert.equal(stepMission(drive, startMission(drive), { ...drive.points[0], driving: false }, 1), 'running');
  const timed = MISSIONS.find((m) => m.seconds);
  assert.equal(stepMission(timed, startMission(timed), { x: 999, z: 999, driving: false }, timed.seconds + 1), 'failed');
});

test('mission points are clear of building blocks and levels rise', () => {
  const roads = [-140, -70, 0, 70, 140];
  for (const m of MISSIONS) for (const p of m.points) assert.ok(roads.some((r) => Math.abs(p.x - r) <= 10 || Math.abs(p.z - r) <= 10), `${m.id} ${p.x},${p.z}`);
  assert.deepEqual([levelFor(0), levelFor(299), levelFor(300)], [1, 1, 2]);
});

test('invalid experience values safely remain at level one', () => {
  for (const value of [-1, NaN, Infinity, -Infinity, 'not-a-number']) {
    assert.equal(levelFor(value), 1, String(value));
  }
  assert.equal(levelFor('600'), 3);
});

test('saved mission progress and wallet balance are normalized before use', () => {
  assert.equal(normalizeMissionIndex(-4), 0);
  assert.equal(normalizeMissionIndex('3'), 3);
  assert.equal(normalizeMissionIndex(999), MISSIONS.length);
  assert.equal(normalizeMissionIndex('broken'), 0);
  assert.equal(normalizeCash('-20'), 0);
  assert.equal(normalizeCash('125'), 125);
  assert.equal(normalizeCash(NaN), 0);
});
