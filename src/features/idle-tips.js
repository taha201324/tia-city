// A few tips during the first minutes, never again after they have all been shown.
const TIPS = ['کلید 0 همه کلیدهای بازی را نشان می‌دهد', 'کلید \\ کار، فروشگاه و مترو را باز می‌کند', 'ستون نور بنفش مأموریت بعدی توست',
  'با F سوار خودرو شو', 'گوهرهای طلایی پیاده‌روها را جمع کن', 'کنار کیوسک‌های بنفش T را بزن'];

export function create(game) {
  let next = game.save.get('tips', 0), wait = 20;
  return {
    update(delta) {
      if (next >= TIPS.length || (wait -= delta) > 0) return;
      wait = 40;
      game.toast('💡 ' + TIPS[next]);
      game.save.set('tips', ++next);
    }
  };
}
