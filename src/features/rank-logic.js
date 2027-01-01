// Titles by experience: pure rules.
export const RANKS = [[0, 'تازه‌وارد'], [150, 'آشنای محله'], [500, 'شهروند فعال'], [1200, 'راهنمای شهر'], [2500, 'قهرمان تیا سیتی']];

export function normalizeXp(value) {
  const xp = Number(value);
  return Number.isFinite(xp) ? Math.max(0, xp) : 0;
}

export function rankFor(xp) {
  const amount = normalizeXp(xp);
  let title = RANKS[0][1];
  for (let i = 1; i < RANKS.length; i++) {
    if (amount < RANKS[i][0]) break;
    title = RANKS[i][1];
  }
  return title;
}
