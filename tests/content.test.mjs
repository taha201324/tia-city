import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSaveData } from '../src/features/save-data.js';
import { KIOSKS } from '../src/features/quiz-data.js';
import { normalizeJobBestTime, normalizeJobCount, normalizeJobStars, normalizeOwnedGoods, wrapMenuCursor } from '../src/features/job-data.js';
import { CLUES, normalizeTreasureStep, reached } from '../src/features/treasure-logic.js';
import { normalizeXp, rankFor } from '../src/features/rank-logic.js';
import { canMigrateUtcDailyProgress, isNewLocalDay, localDayKey, localDayOrdinal } from '../src/features/daily-challenge.js';
import { isNewLocalWeek, localWeekKey } from '../src/features/weekly-goal.js';
import { isSpotableVehicle, normalizeSeenVehicles, vehicleKind } from '../src/features/car-spotter.js';
import { createTracker, awayFromCrossroad, normalizeJaywalkCount } from '../src/features/jaywalk-counter.js';
import { isPassingTrafficVehicle, normalizeTrafficBest } from '../src/features/traffic-counter.js';
import { isStationaryFrame, normalizeScenicSpots } from '../src/features/photo-counter.js';
import { shouldFlushDistance } from '../src/features/odometer.js';
import { shouldPersistSteps } from '../src/features/step-goal.js';
import { badge, trackedMovementDistance, trackedModeDistance, savedNumber } from '../src/features/kit.js';
import { KEYS } from '../src/features/help-sheet.js';
import { createMemorySequence, matchesMemoryEntry, MEMORY_SEQUENCE_LENGTH } from '../src/features/memory-game-logic.js';
import { normalizeTipIndex } from '../src/features/idle-tips.js';
import { ITEMS, normalizeFoundItems } from '../src/features/lost-items.js';
import { normalizeContrast } from '../src/features/high-contrast.js';
import { normalizeHudScale } from '../src/features/hud-scale.js';
import { normalizeBestTime } from '../src/features/walk-race.js';
import { advanceStreak, create as createVisitStreak } from '../src/features/visit-streak.js';
import { MAX_STARS, normalizeProgress } from '../src/features/crouch-explorer.js';
import { normalizeHome } from '../src/features/home-marker.js';
import { shouldAnnounceSkyFact } from '../src/features/astronomy-kiosk.js';
import { isTrailStep } from '../src/features/breadcrumb-trail.js';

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

test('daily challenge day keys use the local calendar date', () => {
  assert.equal(localDayKey(new Date(2027, 0, 1, 0, 30)), 20270101);
  assert.equal(localDayKey(new Date(2027, 11, 31, 23, 59)), 20271231);
  assert.notEqual(localDayKey(new Date(2027, 0, 1)), localDayKey(new Date(2027, 0, 2)));
  assert.equal(localDayOrdinal(new Date(2027, 0, 31)) + 1, localDayOrdinal(new Date(2027, 1, 1)));
  assert.equal(localDayOrdinal(new Date(2027, 11, 31)), localDayOrdinal(new Date(2028, 0, 1)) - 1);
  assert.equal(isNewLocalDay(20270101, new Date(2027, 0, 2)), true);
  assert.equal(isNewLocalDay(20270101, new Date(2027, 0, 1)), false);
});

test('UTC progress migration is rejected when local and UTC dates differ', () => {
  const shifted = {
    getFullYear: () => 2027, getMonth: () => 0, getDate: () => 2,
    getUTCFullYear: () => 2027, getUTCMonth: () => 0, getUTCDate: () => 1,
    getTime: () => Date.UTC(2027, 0, 1, 22)
  };
  assert.equal(canMigrateUtcDailyProgress(shifted, Math.floor(shifted.getTime() / 86400000)), false);
  const aligned = {
    getFullYear: () => 2027, getMonth: () => 0, getDate: () => 1,
    getUTCFullYear: () => 2027, getUTCMonth: () => 0, getUTCDate: () => 1,
    getTime: () => Date.UTC(2027, 0, 1, 22)
  };
  assert.equal(canMigrateUtcDailyProgress(aligned, Math.floor(aligned.getTime() / 86400000)), true);
});

test('rank and XP normalization handle invalid saved values', () => {
  for (const value of [-1, NaN, Infinity, -Infinity, 'not-a-number']) {
    assert.equal(normalizeXp(value), 0);
    assert.equal(rankFor(value), rankFor(0));
  }
  assert.equal(normalizeXp('500'), 500);
});

test('weekly goals change at the local Sunday boundary', () => {
  assert.equal(localWeekKey(new Date(2027, 0, 2, 23, 59)), localWeekKey(new Date(2027, 0, 3, 0, 0)) - 1);
  assert.equal(localWeekKey(new Date(2027, 0, 3)), localWeekKey(new Date(2027, 0, 4)));
  assert.equal(isNewLocalWeek(localWeekKey(new Date(2027, 0, 2)), new Date(2027, 0, 3)), true);
  assert.equal(isNewLocalWeek(localWeekKey(new Date(2027, 0, 3)), new Date(2027, 0, 4)), false);
});

test('car spotting only counts visible, active, unoccupied vehicles', () => {
  const vehicle = { type: 'sedan', active: true, driven: false, group: { visible: true } };
  assert.equal(isSpotableVehicle(vehicle), true);
  assert.equal(isSpotableVehicle({ ...vehicle, active: false }), false);
  assert.equal(isSpotableVehicle({ ...vehicle, group: { visible: false } }), false);
  assert.equal(isSpotableVehicle({ ...vehicle, driven: true }), false);
  assert.equal(isSpotableVehicle({ ...vehicle, type: null }), false);
});

test('traffic counting ignores parked, hidden, stopped and player-driven vehicles', () => {
  const vehicle = { active: true, driven: false, parked: false, speed: 4, group: { visible: true } };
  assert.equal(isPassingTrafficVehicle(vehicle), true);
  assert.equal(isPassingTrafficVehicle({ ...vehicle, parked: true }), false);
  assert.equal(isPassingTrafficVehicle({ ...vehicle, driven: true }), false);
  assert.equal(isPassingTrafficVehicle({ ...vehicle, active: false }), false);
  assert.equal(isPassingTrafficVehicle({ ...vehicle, speed: 0 }), false);
  assert.equal(isPassingTrafficVehicle({ ...vehicle, group: { visible: false } }), false);
});

test('scenic photo timer measures stillness by speed, not frame displacement', () => {
  assert.equal(isStationaryFrame(0.005, 0.05), true);
  assert.equal(isStationaryFrame(0.03, 0.05), false);
  assert.equal(isStationaryFrame(0.003, 0.016), false);
  assert.equal(isStationaryFrame(0, 0), false);
});

test('distance tracking ignores fast travel and teleport-sized position jumps', () => {
  assert.equal(trackedMovementDistance(1, 1, 0.5, 1), 0.5);
  assert.equal(trackedMovementDistance(100, 100, 0, 0), 0);
  assert.equal(trackedMovementDistance(3, 0, 0, 0), 0);
  assert.equal(trackedMovementDistance(NaN, 0, 0, 0), 0);
});

test('saved numeric counters recover safely from malformed local data', () => {
  const values = { malformed: 'oops', negative: -12, tooLarge: 999, numeric: '42.5' };
  const save = { get: (key, fallback) => key in values ? values[key] : fallback };
  assert.equal(savedNumber(save, 'malformed', 7), 7);
  assert.equal(savedNumber(save, 'negative', 0), 0);
  assert.equal(savedNumber(save, 'tooLarge', 0, 0, 100), 100);
  assert.equal(savedNumber(save, 'numeric', 0), 42.5);
  assert.equal(savedNumber(save, 'missing', 12), 12);
});


test('save data rejects primitive and array roots without crashing readers', () => {
  for (const value of [null, undefined, 0, 5, true, false, 'broken', [], [1, 2]]) {
    const data = normalizeSaveData(value);
    assert.equal(Object.getPrototypeOf(data), null);
    assert.deepEqual(Object.keys(data), []);
  }
});

test('save data copies only own object fields into a safe dictionary', () => {
  const parsed = JSON.parse('{"cash":25,"__proto__":{"polluted":true},"constructor":"safe"}');
  const data = normalizeSaveData(parsed);
  assert.equal(data.cash, 25);
  assert.equal(data.constructor, 'safe');
  assert.equal(Object.prototype.hasOwnProperty.call(data, '__proto__'), true);
  assert.equal(Object.getPrototypeOf(data), null);
  assert.equal({}.polluted, undefined);
});

test('badge progress rejects invalid increments and unlocks only once', () => {
  const values = { 'badge-test': '2' };
  const toasts = [];
  const game = {
    save: {
      get: (key, fallback) => key in values ? values[key] : fallback,
      set: (key, value) => { values[key] = value; }
    },
    toast: (message) => toasts.push(message)
  };
  const add = badge(game, 'badge-test', 4, 'آزمایش');
  add(NaN);
  add(-1);
  assert.equal(values['badge-test'], '2');
  add(1);
  assert.equal(values['badge-test'], 3);
  add(1);
  add(1);
  assert.equal(values['badge-test'], 4);
  assert.equal(toasts.length, 1);
});

test('breadcrumb trail ignores vehicle travel, teleports and invalid samples', () => {
  assert.equal(isTrailStep(2), true);
  assert.equal(isTrailStep(2.8), true);
  assert.equal(isTrailStep(1.9), false);
  assert.equal(isTrailStep(3.01), false);
  assert.equal(isTrailStep(Infinity), false);
});

test('telescope announces night facts when darkness arrives while nearby', () => {
  assert.equal(shouldAnnounceSkyFact(true, false, false, false), true);
  assert.equal(shouldAnnounceSkyFact(true, true, true, false), true);
  assert.equal(shouldAnnounceSkyFact(true, true, true, true), false);
  assert.equal(shouldAnnounceSkyFact(false, false, true, false), false);
});

test('home markers reject malformed saved coordinates', () => {
  assert.deepEqual(normalizeHome({ x: 12, z: -4 }), { x: 12, z: -4 });
  assert.equal(normalizeHome(null), null);
  assert.equal(normalizeHome({ x: '12', z: -4 }), null);
  assert.equal(normalizeHome({ x: NaN, z: 2 }), null);
});

test('crouch exploration restores only valid visited spots and bounded stars', () => {
  assert.deepEqual(normalizeProgress(1, 'park-east,unknown,park-west,park-east'), {
    stars: 2, visited: ['park-east', 'park-west']
  });
  assert.deepEqual(normalizeProgress(999, ['park-north', 'invalid']), {
    stars: 1, visited: ['park-north']
  });
  assert.deepEqual(normalizeProgress(4, []), { stars: 0, visited: [] });
  assert.deepEqual(normalizeProgress('broken', null), { stars: 0, visited: [] });
});

test('visit streak advances once per local day and resets after a missed day', () => {
  assert.deepEqual(advanceStreak(100, 4, 101), { lastDay: 101, streak: 5, changed: true });
  assert.deepEqual(advanceStreak(100, 4, 100), { lastDay: 100, streak: 4, changed: false });
  assert.deepEqual(advanceStreak(98, 4, 100), { lastDay: 100, streak: 1, changed: true });
  assert.deepEqual(advanceStreak(null, NaN, 100), { lastDay: 100, streak: 1, changed: true });
});

test('treasure progress is bounded before clue lookup', () => {
  assert.equal(normalizeTreasureStep(-4), 0);
  assert.equal(normalizeTreasureStep('2'), 2);
  assert.equal(normalizeTreasureStep(999), CLUES.length);
  assert.equal(normalizeTreasureStep(NaN), 0);
  assert.equal(reached('not-a-step', CLUES[0]), true);
  assert.equal(reached(0, { x: NaN, z: 0 }), false);
});

test('walk race records ignore invalid saved times', () => {
  assert.equal(normalizeBestTime(null), null);
  assert.equal(normalizeBestTime(''), null);
  assert.equal(normalizeBestTime('bad'), null);
  assert.equal(normalizeBestTime(-2), null);
  assert.equal(normalizeBestTime('12.5'), 12.5);
});

test('HUD scaling stays within supported steps for malformed saved values', () => {
  assert.equal(normalizeHudScale('1.2'), 1.2);
  assert.equal(normalizeHudScale('broken'), 1);
  assert.equal(normalizeHudScale(0), 0.8);
  assert.equal(normalizeHudScale(9), 1.5);
});

test('help sheet documents the enabled F2 and memory-game controls', () => {
  assert.ok(KEYS.some(([key]) => key === 'F2'));
  assert.ok(KEYS.some(([key]) => key === 'Num 0–4'));
  assert.ok(KEYS.some(([key]) => key === '6'));
  assert.ok(KEYS.some(([key]) => key === 'T / 1–3'));
});

test('memory kiosk shows a deterministic four-symbol sequence in the supported range', () => {
  const samples = [0, 0.25, 0.5, 0.999];
  const sequence = createMemorySequence(() => samples.shift());
  assert.equal(sequence.length, MEMORY_SEQUENCE_LENGTH);
  assert.deepEqual(sequence, [0, 1, 2, 3]);
});

test('memory kiosk validates each input against the current sequence position', () => {
  const sequence = [2, 0, 3, 1];
  assert.equal(matchesMemoryEntry(sequence, 0, 2), true);
  assert.equal(matchesMemoryEntry(sequence, 1, 0), true);
  assert.equal(matchesMemoryEntry(sequence, 2, 0), false);
  assert.equal(matchesMemoryEntry(sequence, 4, 1), false);
  assert.equal(matchesMemoryEntry(sequence, -1, 2), false);
});

test('city hub safely restores job count, property ownership and ratings', () => {
  assert.equal(normalizeJobCount(-2), 0);
  assert.equal(normalizeJobCount('8'), 8);
  assert.equal(normalizeJobCount('broken'), 0);
  assert.deepEqual(normalizeOwnedGoods(['cafe', 'unknown', 'cafe', 'cap']), ['cafe', 'cap']);
  assert.deepEqual(normalizeOwnedGoods({ cafe: true }), []);
  assert.equal(normalizeJobStars(99), 3);
  assert.equal(normalizeJobStars(-1), 0);
  assert.equal(normalizeJobStars('bad'), 0);
  assert.equal(normalizeJobStars('2'), 2);
  assert.equal(normalizeJobBestTime('25.5'), 25.5);
  assert.equal(normalizeJobBestTime('bad'), null);
});

test('scenic photo saves contain only unique valid spot indexes', () => {
  assert.deepEqual(normalizeScenicSpots([1, '2', 2, -1, 99, NaN]), [1, 2]);
  assert.deepEqual(normalizeScenicSpots('1,2'), []);
  assert.deepEqual(normalizeScenicSpots(null), []);
});

test('vehicle collection saves contain only known visible vehicle categories', () => {
  assert.deepEqual(normalizeSeenVehicles(['sedan', 'unknown', 'bus', 'sedan']), ['sedan', 'bus']);
  assert.deepEqual(normalizeSeenVehicles({ sedan: true }), []);
  assert.equal(vehicleKind({ type: 'sedan', active: true, group: { visible: true } }), 'sedan');
  assert.equal(vehicleKind({ type: 'unknown', active: true, group: { visible: true } }), null);
  assert.equal(vehicleKind({ type: 'bus', isBus: true, active: true, group: { visible: true } }), 'bus');
  assert.equal(vehicleKind({ type: 'kenney', baseType: 'sedan', modelName: 'truck-red', active: true, group: { visible: true } }), 'truck');
  assert.equal(vehicleKind({ type: 'kenney', baseType: 'sedan', modelName: 'motorcycle', active: true, group: { visible: true } }), 'motorcycle');
  assert.equal(vehicleKind({ type: 'sedan', active: false, group: { visible: true } }), null);
});

test('onboarding tip progress remains a valid bounded index', () => {
  assert.equal(normalizeTipIndex(-1, 6), 0);
  assert.equal(normalizeTipIndex('2', 6), 2);
  assert.equal(normalizeTipIndex(999, 6), 6);
  assert.equal(normalizeTipIndex('bad', 6), 0);
  assert.equal(normalizeTipIndex(2, NaN), 0);
});

test('high contrast preference accepts only an actual boolean', () => {
  assert.equal(normalizeContrast(true), true);
  assert.equal(normalizeContrast(false), false);
  assert.equal(normalizeContrast('true'), false);
  assert.equal(normalizeContrast(1), false);
});

test('jaywalking tracker counts complete street crossings but not crosswalks or teleports', () => {
  const tracker = createTracker();
  assert.equal(tracker.step(-10, 30), 0);
  assert.equal(tracker.step(-7, 30), 0);
  assert.equal(tracker.step(-4, 30), 0);
  assert.equal(tracker.step(-1, 30), 0);
  assert.equal(tracker.step(2, 30), 0);
  assert.equal(tracker.step(5, 30), 0);
  assert.equal(tracker.step(8, 30), 1);

  tracker.reset();
  assert.equal(tracker.step(-10, 0), 0);
  assert.equal(tracker.step(-7, 0), 0);
  assert.equal(tracker.step(-4, 0), 0);
  assert.equal(tracker.step(-1, 0), 0);
  assert.equal(tracker.step(2, 0), 0);
  assert.equal(tracker.step(5, 0), 0);
  assert.equal(tracker.step(8, 0), 0);
  assert.equal(awayFromCrossroad(30), true);
  assert.equal(awayFromCrossroad(0), false);

  tracker.reset();
  assert.equal(tracker.step(-10, 30), 0);
  assert.equal(tracker.step(10, 30), 0);
  assert.equal(tracker.step(15, 30), 0);
});

test('visit streak is credited only after the player starts an active session', () => {
  const date = new Date(2027, 0, 2, 9);
  const today = localDayOrdinal(date);
  const values = { 'streak-day': today - 1, streak: 2 };
  const toasts = [];
  const save = {
    get: (key, fallback) => Object.prototype.hasOwnProperty.call(values, key) ? values[key] : fallback,
    set: (key, value) => { values[key] = value; }
  };
  const tracker = createVisitStreak({ save, toast: (message) => toasts.push(message) }, () => date);
  assert.equal(values['streak-day'], today - 1);
  assert.equal(values.streak, 2);
  assert.equal(toasts.length, 0);

  tracker.update();
  assert.equal(values['streak-day'], today);
  assert.equal(values.streak, 3);
  assert.equal(toasts.length, 1);
  tracker.update();
  assert.equal(values.streak, 3);

  date.setDate(date.getDate() + 2);
  tracker.update();
  assert.equal(values.streak, 1, 'a missed calendar day resets the consecutive streak');
});

test('odometer ignores the position jump when switching between walking and driving', () => {
  assert.equal(trackedModeDistance('drive', 'walk', 12, 0, 10, 0), 0);
  assert.equal(trackedModeDistance('walk', 'drive', 14, 0, 12, 0), 0);
  assert.equal(trackedModeDistance('walk', 'walk', 12, 0, 10, 0), 2);
  assert.equal(trackedModeDistance('drive', 'drive', 12, 0, 10, 0), 2);
});

test('traffic records recover from malformed saved best counts', () => {
  assert.equal(normalizeTrafficBest('7'), 7);
  assert.equal(normalizeTrafficBest(-2), 0);
  assert.equal(normalizeTrafficBest('broken'), 0);
  assert.equal(normalizeTrafficBest(Infinity), 0);
});

test('lost-item saves retain only unique collectible IDs within the current map', () => {
  assert.deepEqual(normalizeFoundItems(['item_0', 'item_2', 'item_2', 'item_99', 'junk']), ['item_0', 'item_2']);
  assert.deepEqual(normalizeFoundItems('item_1,item_19,item_20,item_1'), ['item_1', 'item_19']);
  assert.deepEqual(normalizeFoundItems({ 'item_0': true }), []);
  assert.equal(normalizeFoundItems('item_0,item_1').length <= ITEMS.length, true);
});

test('city hub menu cursor wraps correctly after repeated backward navigation', () => {
  assert.equal(wrapMenuCursor(-1, 12), 11);
  assert.equal(wrapMenuCursor(-13, 12), 11);
  assert.equal(wrapMenuCursor(-25, 12), 11);
  assert.equal(wrapMenuCursor(25, 12), 1);
  assert.equal(wrapMenuCursor('bad', 12), 0);
  assert.equal(wrapMenuCursor(3, 0), 0);
});

test('jaywalking statistics recover from malformed saved counts', () => {
  assert.equal(normalizeJaywalkCount('12'), 12);
  assert.equal(normalizeJaywalkCount(-2), 0);
  assert.equal(normalizeJaywalkCount('broken'), 0);
  assert.equal(normalizeJaywalkCount(Infinity), 0);
  assert.equal(normalizeJaywalkCount(3.8), 3);
});

test('odometer batches synchronous save writes without dropping the final dirty sample', () => {
  assert.equal(shouldFlushDistance(false, 5), false);
  assert.equal(shouldFlushDistance(true, 0.99), false);
  assert.equal(shouldFlushDistance(true, 1), true);
  assert.equal(shouldFlushDistance(true, 2.5), true);
  assert.equal(shouldFlushDistance(true, NaN), false);
});

test('step totals are batched before writing to local storage', () => {
  assert.equal(shouldPersistSteps(false, 3), false);
  assert.equal(shouldPersistSteps(true, 0.99), false);
  assert.equal(shouldPersistSteps(true, 1), true);
  assert.equal(shouldPersistSteps(true, 4), true);
  assert.equal(shouldPersistSteps(true, NaN), false);
});

import { createInputRegistry } from '../src/features/input-registry.js';

test('removing a failed feature cleans up only its keyboard and event handlers', () => {
  const registry = createInputRegistry();
  const calls = [];
  registry.setOwner('stable');
  registry.onKey('KeyA', () => calls.push('stable-key'));
  registry.on('mission:done', () => calls.push('stable-event'));
  registry.setOwner('broken');
  registry.onKey('KeyB', () => calls.push('broken-key'));
  registry.on('mission:done', () => calls.push('broken-event'));
  registry.removeOwner('broken');
  registry.setOwner(null);

  assert.equal(registry.getKey('KeyA')?.owner, 'stable');
  assert.equal(registry.getKey('KeyB'), null);
  registry.getKey('KeyA')?.handler();
  registry.emit('mission:done', {});
  assert.deepEqual(calls, ['stable-key', 'stable-event']);
});

test('a newer owner can replace a key without stale cleanup deleting it', () => {
  const registry = createInputRegistry();
  registry.setOwner('old');
  registry.onKey('KeyX', () => {});
  registry.setOwner('new');
  const current = () => {};
  registry.onKey('KeyX', current);
  registry.removeOwner('old');
  assert.equal(registry.getKey('KeyX')?.owner, 'new');
  assert.equal(registry.getKey('KeyX')?.handler, current);
});

test('event handler failures remove the failing owner and preserve other listeners', () => {
  const registry = createInputRegistry();
  const calls = [];
  registry.setOwner('broken');
  registry.on('job:done', () => { throw new Error('broken listener'); });
  registry.setOwner('healthy');
  registry.on('job:done', () => calls.push('healthy'));
  const errors = [];
  registry.emit('job:done', {}, (owner, error) => errors.push([owner, error.message]));
  registry.emit('job:done', {});
  assert.deepEqual(errors, [['broken', 'broken listener']]);
  assert.deepEqual(calls, ['healthy', 'healthy']);
});

import { removeOwnedModule } from '../src/features/input-registry.js';

test('disabling a feature after a key or event error removes its update instance', () => {
  const modules = [
    { name: 'stable', instance: {} },
    { name: 'broken', instance: {} },
    { name: 'later', instance: {} }
  ];
  assert.equal(removeOwnedModule(modules, 'broken'), true);
  assert.deepEqual(modules.map((module) => module.name), ['stable', 'later']);
  assert.equal(removeOwnedModule(modules, 'broken'), false);
  assert.equal(modules.length, 2);
});

test('a failed event listener cannot run later handlers from its disabled owner', () => {
  const registry = createInputRegistry();
  const calls = [];
  registry.setOwner('broken');
  registry.on('mission:done', () => { calls.push('broken-first'); throw new Error('stop owner'); });
  registry.on('mission:done', () => calls.push('broken-second'));
  registry.setOwner('healthy');
  registry.on('mission:done', () => calls.push('healthy'));
  const failures = [];
  registry.emit('mission:done', {}, (owner) => failures.push(owner));
  assert.deepEqual(calls, ['broken-first', 'healthy']);
  assert.deepEqual(failures, ['broken']);
});

import { activeModuleSnapshot, isModuleRegistered } from '../src/features/input-registry.js';

test('module updates use a stable reverse snapshot when a sibling is disabled mid-frame', () => {
  const modules = [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }];
  const snapshot = activeModuleSnapshot(modules);
  const called = [];
  for (const module of snapshot) {
    if (!isModuleRegistered(modules, module)) continue;
    called.push(module.name);
    if (module.name === 'd') modules.splice(modules.findIndex((entry) => entry.name === 'b'), 1);
  }
  assert.deepEqual(called, ['d', 'c', 'a']);
  assert.deepEqual(modules.map((module) => module.name), ['a', 'c', 'd']);
});

import { featureHudVisible } from '../src/features/hud-visibility.js';

test('feature overlays are visible only during active non-capture gameplay', () => {
  assert.equal(featureHudVisible(true, false), true);
  assert.equal(featureHudVisible(false, false), false);
  assert.equal(featureHudVisible(true, true), false);
  assert.equal(featureHudVisible(false, true), false);
  assert.equal(featureHudVisible(0, false), false);
});

import { isOnRoad } from '../src/features/road-safety.js';

test('road safety covers the full seven-metre half-width of every street', () => {
  assert.equal(isOnRoad(6.9, 40), true);
  assert.equal(isOnRoad(-146.9, 40), true);
  assert.equal(isOnRoad(7.01, 40), false);
  assert.equal(isOnRoad(40, 6.9), true);
  assert.equal(isOnRoad(40, 7.01), false);
  assert.equal(isOnRoad(NaN, 0), false);
});
