// Announces weather changes.

const WEATHER = { clear: 'آفتابی', cloudy: 'ابری', rain: 'بارانی', fog: 'مه‌آلود', snow: 'برفی' };

export function create(game) {
  let last = null;
  return {
    update(delta, { weather }) {
      if (last && last !== weather) game.toast(`🌤 هوا ${WEATHER[weather] || weather} شد` + (weather === 'rain' ? '، مراقب خیابان لغزنده باش' : ''));
      last = weather;
    }
  };
}
