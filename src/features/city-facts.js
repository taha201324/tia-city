// A short city fact every few minutes.

const FACTS = ['خیابان‌های شهر شبکه‌ای پنج در پنج می‌سازند.', 'تیا لب در گوشه جنوب شرقی شهر است.',
  'شب‌ها چراغ‌های خیابان و پنجره‌ها روشن می‌شوند.', 'اتوبوس‌ها هم مثل خودروها در خیابان رفت‌وآمد دارند.',
  'هوا می‌تواند آفتابی، ابری، بارانی، مه‌آلود یا برفی باشد.', 'گوهرهای گمشده روی پیاده‌روها می‌درخشند.'];

export function create(game) {
  let wait = 90, next = 0;
  return {
    update(delta) {
      if ((wait -= delta) > 0) return;
      wait = 180;
      game.toast('💡 ' + FACTS[next++ % FACTS.length]);
    }
  };
}
