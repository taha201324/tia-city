// Titles by experience: pure rules.
export const RANKS = [[0, 'تازه‌وارد'], [150, 'آشنای محله'], [500, 'شهروند فعال'], [1200, 'راهنمای شهر'], [2500, 'قهرمان تیا سیتی']];
export const rankFor = (xp) => RANKS.filter(([need]) => xp >= need).pop()[1];
