// Total play time, saved, with a gentle break reminder every half hour.
export function create(game) {
  const box = game.chip();
  let seconds = game.save.get('session-seconds', 0);
  let shown = -1;
  let sinceBreak = 0;
  return {
    update(delta) {
      seconds += delta;
      sinceBreak += delta;
      if (sinceBreak >= 1800) {
        sinceBreak = 0;
        game.toast('نیم ساعت گذشت. کمی استراحت کن 🙂');
      }
      const whole = Math.floor(seconds);
      if (whole === shown) return;
      shown = whole;
      const pad = (n) => String(n).padStart(2, '0');
      box.textContent = `⏱ ${pad(Math.floor(whole / 3600))}:${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}`;
      if (whole % 5 === 0) game.save.set('session-seconds', whole);
    }
  };
}
