// Pure mission rules (no DOM, no Three.js) so they can be unit tested.
import { normalizeXp } from './rank-logic.js';

const side = 8.7; // sidewalk centre from a road line
const at = (x, z) => ({ x, z });

export const MISSIONS = [
  { id: 'first-steps', title: 'اولین قدم‌ها', text: 'به ستون نور کنار چهارراه برو.', type: 'goto', points: [at(side, 24)], cash: 50, xp: 100 },
  { id: 'postman', title: 'پستچی محله', text: 'سه بسته را جمع کن.', type: 'collect', points: [at(side, -30), at(-side, -55), at(-24, -side)], cash: 120, xp: 150 },
  { id: 'first-drive', title: 'اولین رانندگی', text: 'سوار خودرو شو (F) و به مقصد برس.', type: 'drive', points: [at(3.5, -110)], cash: 150, xp: 150 },
  { id: 'runner', title: 'دونده', text: 'در ۴۵ ثانیه به مقصد برس.', type: 'goto', points: [at(-side, 62)], seconds: 45, cash: 160, xp: 180 },
  { id: 'city-tour', title: 'تور شهر', text: 'چهار نقطه دیدنی را ببین.', type: 'collect', points: [at(70 - side, 24), at(24, 70 - side), at(-70 + side, 30), at(-30, -70 + side)], cash: 250, xp: 250 },
  { id: 'express', title: 'پیک فوری', text: 'با خودرو سه بسته را در ۹۰ ثانیه تحویل بده.', type: 'drive', points: [at(3.5, 50), at(3.5, -40), at(66.5, -70 + 3.5)], seconds: 90, cash: 400, xp: 300 },
  { id: 'lab-visit', title: 'دیدار از آزمایشگاه', text: 'به ورودی TIA LAB برو.', type: 'goto', points: [at(105, 70 + side)], cash: 200, xp: 200 },
  { id: 'coin-hunt', title: 'سکه‌یاب', text: 'پنج سکه پنهان را پیدا کن.', type: 'collect', points: [at(side, 100), at(-side, 118), at(-105, -side), at(105, -70 - side), at(-70 - side, -105)], cash: 500, xp: 400 }
];

export const levelFor = (xp) => 1 + Math.floor(normalizeXp(xp) / 300);

export function normalizeMissionIndex(value, missionCount = MISSIONS.length) {
  const index = Number(value);
  const count = Number(missionCount);
  if (!Number.isFinite(index) || !Number.isFinite(count)) return 0;
  return Math.min(Math.max(0, Math.floor(index)), Math.max(0, Math.floor(count)));
}

export function normalizeCash(value) {
  const cash = Number(value);
  return Number.isFinite(cash) && cash > 0 ? cash : 0;
}

export function startMission(mission) {
  return { id: mission.id, taken: [], time: mission.seconds ?? null };
}

/** Advance a run. Returns 'running', 'picked', 'done' or 'failed'. */
export function stepMission(mission, run, { x, z, driving }, delta) {
  const waitingForVehicle = mission.type === 'drive' && !driving;
  // Start (and pause) timed driving jobs only while the player is actually in a vehicle.
  if (run.time !== null && !waitingForVehicle) {
    run.time -= delta;
    if (run.time <= 0) return 'failed';
  }
  if (waitingForVehicle) return 'running';
  const reach = driving ? 5 : 2.2;
  const near = (p) => Math.hypot(p.x - x, p.z - z) <= reach;
  // drive missions are ordered; collect missions can be done in any order
  const next = mission.type === 'collect'
    ? mission.points.findIndex((p, i) => !run.taken.includes(i) && near(p))
    : near(mission.points[run.taken.length]) ? run.taken.length : -1;
  if (next < 0) return 'running';
  run.taken.push(next);
  return run.taken.length === mission.points.length ? 'done' : 'picked';
}

export const nextPoint = (mission, run, { x, z }) => mission.points
  .filter((_, i) => (mission.type === 'collect' ? !run.taken.includes(i) : i === run.taken.length))
  .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
