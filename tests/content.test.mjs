import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KIOSKS } from '../src/features/quiz-data.js';
import { CLUES, reached } from '../src/features/treasure-logic.js';
import { rankFor } from '../src/features/rank-logic.js';

test('every quiz question has three different answers and a valid key', () => {
  for (const k of KIOSKS) for (const [q, answers, right] of k.questions) {
    assert.equal(new Set(answers).size, 3, q);
    assert.ok(right >= 0 && right < 3, q);
  }
});

test('treasure clues are reached only near the spot and ranks grow with xp', () => {
  assert.ok(reached(0, CLUES[0]));
  assert.ok(!reached(0, CLUES[1]));
  assert.ok(!reached(CLUES.length, CLUES[0]));
  assert.notEqual(rankFor(0), rankFor(2500));
});
