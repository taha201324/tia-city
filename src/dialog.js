// Reusable dialog window with answer choices. Works with keyboard and touch.
export class Dialog {
  constructor() {
    this.panel = document.querySelector('#dialogScreen');
    this.title = document.querySelector('#dialogTitle');
    this.message = document.querySelector('#dialogMessage');
    this.optionsEl = document.querySelector('#dialogOptions');
    this.isOpen = false;
    this.options = [];
    this.focusedIndex = 0;
    this.onOpen = null;
    this.onClose = null;
    this.resolve = null;
    if (this.panel) {
      this.panel.addEventListener('click', (event) => {
        if (event.target === this.panel) this.close(null);
      });
    }
    document.addEventListener('keydown', (event) => {
      if (!this.isOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.close(null);
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        this.focusOption((this.focusedIndex - 1 + this.options.length) % this.options.length);
        return;
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        this.focusOption((this.focusedIndex + 1) % this.options.length);
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.select(this.focusedIndex);
        return;
      }
      if (event.key === '1' || event.key === '2' || event.key === '3' || event.key === '4') {
        const index = Number(event.key) - 1;
        if (index < this.options.length) {
          event.preventDefault();
          this.select(index);
        }
      }
    }, true);
  }

  open(config = {}) {
    if (!this.panel) return false;
    this.title.textContent = config.title || 'گفت‌وگو';
    this.message.textContent = config.message || '';
    const raw = config.options || config.choices || [];
    this.options = raw.map((option, index) => ({
      label: option.label || option.text || ('گزینه ' + (index + 1)),
      onSelect: typeof option.onSelect === 'function' ? option.onSelect : (typeof option.action === 'function' ? option.action : null),
      value: (option.value !== undefined ? option.value : index)
    }));
    this.renderOptions();
    this.isOpen = true;
    this.panel.classList.remove('hidden');
    this.focusOption(0);
    if (typeof this.onOpen === 'function') this.onOpen();
    if (config.onOpen && typeof config.onOpen === 'function') config.onOpen();
    if (this.resolve) {
      // noop
    }
    return true;
  }

  // Optional promise-based usage.
  ask(config = {}) {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.open({ ...config, onOpen: () => { if (typeof config.onOpen === 'function') config.onOpen(); } });
      const previousClose = this.onClose;
      this.onClose = (result) => {
        if (typeof previousClose === 'function') previousClose(result);
        if (this.resolve) {
          const r = this.resolve;
          this.resolve = null;
          r(result);
        }
      };
    });
  }

  renderOptions() {
    this.optionsEl.innerHTML = this.options.map((option, index) =>
      '<button type="button" data-index="' + index + '" tabindex="0">' + option.label + '</button>'
    ).join('');
    this.optionsEl.querySelectorAll('button').forEach((button) => {
      button.addEventListener('click', () => this.select(Number(button.dataset.index)));
      button.addEventListener('touchend', (event) => { event.preventDefault(); this.select(Number(button.dataset.index)); }, { passive: false });
    });
  }

  focusOption(index) {
    if (!this.options.length) return;
    this.focusedIndex = Math.max(0, Math.min(this.options.length - 1, index));
    const buttons = this.optionsEl.querySelectorAll('button');
    buttons.forEach((button, i) => button.classList.toggle('focused', i === this.focusedIndex));
    const active = buttons[this.focusedIndex];
    if (active && typeof active.focus === 'function') active.focus();
  }

  select(index) {
    if (!this.isOpen) return;
    const option = this.options[index];
    if (!option) return;
    const value = option.value;
    this.close(value);
    if (typeof option.onSelect === 'function') {
      try { option.onSelect(value); } catch (error) { console.warn('dialog option failed:', error); }
    }
  }

  close(result = null) {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.panel) this.panel.classList.add('hidden');
    if (typeof this.onClose === 'function') this.onClose(result);
  }
}
