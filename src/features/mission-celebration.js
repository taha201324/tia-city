// Confetti when a mission is completed.

export function create(game) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none';
  box.hidden = true;
  const pieces = Array.from({ length: 60 }, (_, i) => {
    const piece = document.createElement('i');
    piece.style.cssText = `position:absolute;width:8px;height:14px;left:${(i * 37) % 100}%;background:hsl(${(i * 53) % 360},85%,62%)`;
    box.appendChild(piece);
    return piece;
  });
  game.hud.appendChild(box);
  let age = 0;
  game.on('mission:done', () => { box.hidden = false; age = 0; });
  return {
    update(delta) {
      if (box.hidden) return;
      age += delta;
      for (let i = 0; i < pieces.length; i++) pieces[i].style.top = age * (160 + (i % 7) * 40) - 40 + 'px';
      if (age > 3) box.hidden = true;
    }
  };
}
