// Jobs, chapters, shop goods and metro stations: pure data on open sidewalk and road points.
const at = (x, z) => ({ x, z });
const job = (id, title, type, points, seconds, cash, extra) => ({ id, title, type, points, seconds, cash, ...extra });

export const JOBS = [
  job('delivery', 'پیک محله', 'goto', [at(-61.3, -35), at(78.7, 35), at(-35, 61.3)], null, 90),
  job('food', 'تحویل غذا', 'goto', [at(35, -61.3), at(-61.3, 105)], 90, 130),
  job('taxi', 'تاکسی شهری', 'drive', [at(3.5, -35), at(35, 3.5)], null, 140),
  job('race', 'مسابقه خیابانی', 'drive', [at(3.5, 35), at(3.5, 105), at(73.5, 105), at(73.5, -35), at(3.5, -35)], 120, 320),
  job('ambulance', 'آمبولانس', 'drive', [at(-66.5, 35), at(35, -66.5), at(105, 3.5)], 90, 260),
  job('fire', 'آتش‌نشانی', 'drive', [at(73.5, -105), at(-35, 73.5)], 70, 220),
  job('patrol', 'گشت راهنمایی', 'drive', [at(3.5, -105), at(-105, 3.5), at(3.5, 105), at(105, 3.5)], null, 240),
  job('photo', 'عکاس خبرنگار', 'collect', [at(-61.3, -105), at(78.7, -35), at(105, 61.3)], null, 180),
  job('lab', 'معمای آزمایشگاه', 'collect', [at(105, 61.3), at(78.7, 109), at(35, 61.3), at(78.7, 35)], null, 200),
  job('night', 'مأموریت شبانه', 'collect', [at(-35, -61.3), at(35, 61.3), at(8.7, 105)], null, 210, { when: 'night' }),
  job('rain', 'مأموریت بارانی', 'goto', [at(-105, 61.3)], 80, 200, { when: 'rain' }),
  job('district', 'کمک به محله‌ها', 'collect', [at(-105, -61.3), at(105, -61.3), at(-105, 61.3), at(35, -61.3)], null, 230)
];

export const CHAPTERS = [
  ['فصل ۱: تازه‌وارد', 'به شهر برس و اولین کارت را تمام کن.', 1],
  ['فصل ۲: همسایه‌ها', 'سه کار انجام بده تا محله تو را بشناسد.', 3],
  ['فصل ۳: راننده شهر', 'هشت کار انجام بده؛ خیابان‌ها را از بر شده‌ای.', 8],
  ['فصل ۴: یار آزمایشگاه', 'پانزده کار انجام بده تا تیا لب به تو اعتماد کند.', 15],
  ['فصل ۵: قهرمان تیا سیتی', 'بیست و پنج کار انجام بده؛ شهر جشن می‌گیرد.', 25]
];

export const GOODS = [
  { id: 'coffee', title: 'قهوه گرم', price: 30, repeat: true },
  { id: 'cap', title: 'نشان کلاه طلایی', price: 250 },
  { id: 'bag', title: 'کوله گردشگر', price: 400 },
  { id: 'star', title: 'ستاره شهروندی', price: 900 },
  { id: 'kiosk', title: 'ملک: دکه (درآمد ۵ سکه در دقیقه)', price: 600, income: 5 },
  { id: 'cafe', title: 'ملک: کافه (درآمد ۱۵ سکه در دقیقه)', price: 1600, income: 15 }
];

export const STATIONS = [
  { title: 'ایستگاه مرکزی', x: 8.7, z: 35 },
  { title: 'ایستگاه غرب', x: -61.3, z: -35 },
  { title: 'ایستگاه شرق', x: 78.7, z: 35 },
  { title: 'ایستگاه آزمایشگاه', x: 105, z: 61.3 }
];
export const FARE = 20;

/** 1 to 3 stars: finishing a timed job quickly earns more. */
export const stars = (job, secondsLeft) => (job.seconds === null ? 3 : secondsLeft > job.seconds * 0.4 ? 3 : secondsLeft > job.seconds * 0.15 ? 2 : 1);
export const chapterFor = (done) => CHAPTERS.filter(([, , need]) => done >= need).length;


export function normalizeJobCount(value) {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(count))) : 0;
}

export function normalizeOwnedGoods(value) {
  if (!Array.isArray(value)) return [];
  const valid = new Set(GOODS.map((item) => item.id));
  return [...new Set(value.filter((id) => typeof id === 'string' && valid.has(id)))];
}

export function normalizeJobStars(value) {
  const stars = Number(value);
  return Number.isFinite(stars) ? Math.max(0, Math.min(3, Math.floor(stars))) : 0;
}

export function normalizeJobBestTime(value) {
  if (value === null || value === undefined || value === '') return null;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

export function wrapMenuCursor(value, length) {
  const size = Number(length);
  const cursor = Number(value);
  if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(cursor)) return 0;
  const count = Math.floor(size);
  if (count <= 0) return 0;
  const index = Math.floor(cursor);
  return ((index % count) + count) % count;
}
