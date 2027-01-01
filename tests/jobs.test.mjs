import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, GOODS, JOBS, chapterFor, stars } from '../src/features/job-data.js';
import { startMission, stepMission } from '../src/features/mission-logic.js';

test('every job can be finished by visiting its points in order', () => {
  for (const job of JOBS) {
    const run = startMission(job);
    let result = 'running';
    for (const p of job.points) result = stepMission(job, run, { ...p, driving: job.type === 'drive' }, 1);
    assert.equal(result, 'done', job.id);
  }
  assert.equal(new Set(JOBS.map((j) => j.id)).size, JOBS.length);
  assert.equal(new Set(GOODS.map((g) => g.id)).size, GOODS.length);
});

test('timed jobs fail when late, and stars and chapters follow progress', () => {
  const food = JOBS.find((j) => j.id === 'food');
  assert.equal(stepMission(food, startMission(food), { x: 0, z: 0, driving: false }, 999), 'failed');

  const fire = JOBS.find((j) => j.id === 'fire');
  const fireRun = startMission(fire);
  const initialTime = fireRun.time;
  assert.equal(stepMission(fire, fireRun, { x: 999, z: 999, driving: false }, 20), 'running');
  assert.equal(fireRun.time, initialTime, 'walking to the car must not consume the driving-job timer');
  assert.equal(stepMission(fire, fireRun, { x: 999, z: 999, driving: true }, 2), 'running');
  assert.equal(fireRun.time, initialTime - 2, 'the timer starts once the player enters a vehicle');
  assert.equal(stars(food, 80), 3);
  assert.equal(stars(food, 1), 1);
  assert.equal(chapterFor(0), 0);
  assert.equal(chapterFor(999), CHAPTERS.length);
});
