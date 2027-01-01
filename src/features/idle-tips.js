// A few tips during the first minutes, never again after they have all been shown.
export function normalizeTipIndex(value, tipCount) {
  const count = Number(tipCount);
  const index = Number(value);
  if (!Number.isFinite(count) || count <= 0 || !Number.isFinite(index)) return 0;
  return Math.min(Math.floor(count), Math.max(0, Math.floor(index)));
}

const TIPS = ['کلید 0 همه کلیدهای بازی را نشان می‌دهد', 'کلید \\ کار، فروشگاه و مترو را باز می‌کند', 'ستون نور بنفش مأموریت بعدی توست',
  'با F سوار خودرو شو', 'گوهرهای طلایی پیاده‌روها را جمع کن', 'کنار کیوسک‌های بنفش T را بزن'];

export function create(game) {
  const stored = game.save.get('tips', 0);
  let next = normalizeTipIndex(stored, TIPS.length), wait = 20;
  if (next !== stored) game.save.set('tips', next);
  return {
    update(delta) {
      if (next >= TIPS.length || (wait -= delta) > 0) return;
      wait = 40;
      game.toast('💡 ' + TIPS[next]);
      game.save.set('tips', ++next);
    }
  };
}
