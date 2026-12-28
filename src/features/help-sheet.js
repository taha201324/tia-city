// Every feature key in one place, toggled with Digit0.
const KEYS = [['J', 'ماموریت‌ها'], ['N', 'نقشه کوچک'], ['Y', 'دستاوردها'], ['K', 'کیلومترشمار'], ['B', 'نقطه شخصی'],
  ['G', 'مسابقه پیاده'], ['L', 'گوهرهای گمشده'], ['I', 'قاب عکس'], ['O', 'FPS'], ['M', 'نقشه بزرگ'], ['Q', 'بوق ماشین'], ['R', 'رادیو'], ['0', 'همین راهنما']];

export function create(game) {
  const { hud, chip, onKey } = game;
  chip().textContent = '۰ : راهنمای کلیدها';
  const sheet = document.createElement('div');
  sheet.dir = 'rtl';
  sheet.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:260px;padding:16px 20px;border-radius:16px;background:#101923ee;color:#fff;font-size:13px;line-height:2.1;border:1px solid #ffffff2f';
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
