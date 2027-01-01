// Every feature key in one place, toggled with Digit0.
export const KEYS = [['\\', 'کار و فروشگاه و مترو'], ['J', 'ماموریت‌ها'], ["'", 'هدف هفته'], ['9', 'فهرست مأموریت‌ها'], ['8', 'آمار من'], ['7', 'جاهای شهر'], ['N', 'نقشه کوچک'], ['M', 'نقشه بزرگ'], ['V', 'راه تیا لب'], ['5', 'ثبت خانه'], ['U', 'رد پا'], ['B', 'نقطه شخصی'], ['C', 'گنج‌یابی'], ['T / 1–3', 'کیوسک پرسش و پاسخ'], ['G', 'مسابقه پیاده'], ['L', 'گوهرها'], ['Y', 'دستاوردها'], ['K', 'کیلومترشمار'], ['Z', 'وسیله‌ها'], ['X', 'جمعیت'], ['I', 'قاب عکس'], ['O', 'FPS'], ['Q', 'بوق'], ['R', 'رادیو'], ['- =', 'اندازه نوشته'], ['4', 'کنتراست'], ['0', 'همین راهنما'], ['6', 'واحد سرعت (کیلومتر/مایل)'], ['F2', 'کاوش خمیده'], ['Num 0–4', 'بازی حافظه']];

export function create(game) {
  const { hud, chip, onKey } = game;
  chip().textContent = '۰ : راهنمای کلیدها';
  const sheet = document.createElement('div');
  sheet.dir = 'rtl';
  sheet.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:420px;columns:2;column-gap:28px;padding:16px 20px;border-radius:16px;background:#101923ee;color:#fff;font-size:13px;line-height:1.9;border:1px solid #ffffff2f';
  sheet.hidden = true;
  for (const [key, label] of KEYS) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:space-between';
    const name = document.createElement('span');
    name.textContent = label;
    const code = document.createElement('b');
    code.textContent = key;
    row.append(name, code);
    sheet.appendChild(row);
  }
  hud.appendChild(sheet);
  onKey('Digit0', () => { sheet.hidden = !sheet.hidden; });
}
