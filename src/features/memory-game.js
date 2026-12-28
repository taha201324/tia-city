// Memory game kiosk: four-symbol sequence using number keys.
import { panel } from './kit.js';

export function create(game) {
  const { player, hud, save, toast } = game;
  const box = panel(game);
  box.style.cssText = 'position:fixed;right:282px;bottom:80px;width:200px;height:150px;background:rgba(0,0,0,0.85);color:#fff;font-size:12px;line-height:1.5;padding:10px;border-radius:8px;pointer-events:none';
  box.dir = 'rtl';
  box.hidden = true;
  
  // Game state
  let sequence = [];
  let progress = 0;
  let playing = false;
  
  // Create the kiosk UI
  const symbolsContainer = document.createElement('div');
  symbolsContainer.style.cssText = 'display:flex;justify-content:center;gap:5px;margin-bottom:10px';
  for (let i = 0; i < 4; i++) {
    const slot = document.createElement('div');
    slot.style.cssText = 'width:40px;height:40px;border:1px solid #fff;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:20px';
    slot.className = 'slot';
    symbolsContainer.appendChild(slot);
  }
  box.appendChild(symbolsContainer);
  
  const statusLine = document.createElement('div');
  statusLine.style.cssText = 'text-align:center;font-size:11px;color:#ccc';
  box.appendChild(statusLine);
  
  function updateUI() {
    // Update slots
    const slots = box.querySelectorAll('.slot');
    slots.forEach((slot, index) => {
      slot.textContent = '';
      slot.className = 'slot';
      if (index < progress) {
        slot.textContent = sequence[index];
        slot.classList.add('filled');
      }
    });
    
    // Update status
    if (!playing) {
      statusLine.textContent = 'کلید Num0 برای باز/بسته کردن کیوسک';
    } else {
      statusLine.textContent = progress < 4 ? 'نمایش داده شد. لطفاً دکمه را انتخاب کنید...' : '';
    }
  }
  
  function generateSequence() {
    sequence = [];
    for (let i = 0; i < 4; i++) {
      sequence.push(Math.floor(Math.random() * 4));
    }
    progress = 0;
    updateUI();
  }
  
  function handleKey(code) {
    if (code === 'Numpad0') {
      // Toggle kiosk visibility
      box.hidden = !box.hidden;
      if (!box.hidden) {
        generateSequence();
        playing = true;
        statusLine.textContent = 'نمایش داده شد. لطفاً دکمه را انتخاب کنید...';
      } else {
        playing = false;
      }
      return;
    }
    
    if (box.hidden || !playing) return;
    
    // Handle symbol keys (Numpad1-4)
    let keyIndex = -1;
    if (code === 'Numpad1') keyIndex = 0;
    else if (code === 'Numpad2') keyIndex = 1;
    else if (code === 'Numpad3') keyIndex = 2;
    else if (code === 'Numpad4') keyIndex = 3;
    else return;
    
    if (keyIndex === sequence[progress]) {
      // Correct press
      const slots = box.querySelectorAll('.slot');
      slots[progress].textContent = sequence[progress];
      slots[progress].classList.add('filled');
      progress++;
      
      if (progress === 4) {
        // Full correct sequence
        playing = false;
        statusLine.textContent = '🎉 موفقیت! تو موفق شدی!';
        setTimeout(() => {
          box.hidden = true;
          generateSequence();
        }, 1500);
      } else {
        updateUI();
      }
    } else {
      // Wrong press
      statusLine.textContent = '❌ اشتباه! دوباره تلاش کن';
      playing = false;
      setTimeout(() => {
        box.hidden = true;
        generateSequence();
      }, 1500);
    }
  }
  
  game.onKey('Numpad0', handleKey);
  game.onKey('Numpad1', handleKey);
  game.onKey('Numpad2', handleKey);
  game.onKey('Numpad3', handleKey);
  game.onKey('Numpad4', handleKey);
  
  // Initialize with empty sequence
  generateSequence();
  updateUI();
  
  return {
    update() {
      // No per-frame work needed
    }
  };
}