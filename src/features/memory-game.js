// Memory kiosk: watch a four-symbol sequence, then repeat it with Numpad1-4.
import { panel } from './kit.js';
import { createMemorySequence, matchesMemoryEntry } from './memory-game-logic.js';

export function create(game) {
  const box = panel(game);
  box.dataset.memoryKiosk = 'true';
  box.style.cssText = 'position:fixed;right:282px;bottom:80px;width:200px;height:150px;background:rgba(0,0,0,0.85);color:#fff;font-size:12px;line-height:1.5;padding:10px;border-radius:8px;pointer-events:none';
  box.dir = 'rtl';
  box.hidden = true;

  let sequence = [];
  let progress = 0;
  let phase = 'closed';
  let transitionTimer = null;
  let roundId = 0;
  let feedback = '';

  const symbolsContainer = document.createElement('div');
  symbolsContainer.style.cssText = 'display:flex;justify-content:center;gap:5px;margin-bottom:10px';
  const slots = [];
  for (let i = 0; i < 4; i++) {
    const slot = document.createElement('div');
    slot.style.cssText = 'width:40px;height:40px;border:1px solid #fff;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:20px';
    slot.className = 'slot';
    symbolsContainer.appendChild(slot);
    slots.push(slot);
  }
  box.appendChild(symbolsContainer);

  const statusLine = document.createElement('div');
  statusLine.style.cssText = 'text-align:center;font-size:11px;color:#ccc';
  box.appendChild(statusLine);

  function cancelTransition() {
    if (transitionTimer !== null) clearTimeout(transitionTimer);
    transitionTimer = null;
    roundId++;
  }

  function updateUI() {
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      slot.textContent = '';
      slot.className = 'slot';
      if (phase === 'preview') {
        slot.textContent = String(sequence[i] + 1);
        slot.classList.add('preview');
      } else if (i < progress) {
        slot.textContent = String(sequence[i] + 1);
        slot.classList.add('filled');
      }
    }

    if (phase === 'preview') statusLine.textContent = 'ترتیب را به خاطر بسپار...';
    else if (phase === 'input') statusLine.textContent = 'حالا همان ترتیب را با کلیدهای ۱ تا ۴ وارد کن';
    else if (phase === 'feedback') statusLine.textContent = feedback;
    else statusLine.textContent = 'برای شروع کلید Num0 را بزن';
  }

  function startRound() {
    cancelTransition();
    box.hidden = false;
    sequence = createMemorySequence();
    progress = 0;
    phase = 'preview';
    feedback = '';
    updateUI();

    const token = roundId;
    transitionTimer = setTimeout(() => {
      if (token !== roundId || box.hidden || phase !== 'preview') return;
      transitionTimer = null;
      phase = 'input';
      updateUI();
    }, 2200);
  }

  function finishRound(message) {
    if (transitionTimer !== null) clearTimeout(transitionTimer);
    transitionTimer = null;
    phase = 'feedback';
    feedback = message;
    updateUI();
    const token = ++roundId;
    transitionTimer = setTimeout(() => {
      if (token !== roundId) return;
      transitionTimer = null;
      box.hidden = true;
      phase = 'closed';
      updateUI();
    }, 1500);
  }

  function closeKiosk() {
    cancelTransition();
    box.hidden = true;
    phase = 'closed';
    progress = 0;
    updateUI();
  }

  function handleKey(code) {
    if (code === 'Numpad0') {
      if (box.hidden) startRound();
      else closeKiosk();
      return;
    }

    if (box.hidden || phase !== 'input') return;
    const keyIndex = code === 'Numpad1' ? 0
      : code === 'Numpad2' ? 1
        : code === 'Numpad3' ? 2
          : code === 'Numpad4' ? 3 : -1;
    if (keyIndex < 0) return;

    if (!matchesMemoryEntry(sequence, progress, keyIndex)) {
      finishRound('❌ اشتباه بود. دوباره تلاش کن!');
      return;
    }

    progress++;
    updateUI();
    if (progress === sequence.length) finishRound('🎉 آفرین! ترتیب را کامل درست زدی.');
  }

  game.onKey('Numpad0', handleKey);
  game.onKey('Numpad1', handleKey);
  game.onKey('Numpad2', handleKey);
  game.onKey('Numpad3', handleKey);
  game.onKey('Numpad4', handleKey);
  updateUI();

  return {
    update() {}
  };
}
