import { layout } from './layout.js';

// [code, étiquette latine, largeur en unités] — null = touche inerte (repère visuel).
const ROWS = [
  [
    ['Backquote', '`', 1], ['Digit1', '1', 1], ['Digit2', '2', 1], ['Digit3', '3', 1],
    ['Digit4', '4', 1], ['Digit5', '5', 1], ['Digit6', '6', 1], ['Digit7', '7', 1],
    ['Digit8', '8', 1], ['Digit9', '9', 1], ['Digit0', '0', 1], ['Minus', '-', 1], ['Equal', '=', 1],
  ],
  [
    [null, 'tab', 1.5], ['KeyQ', 'Q', 1], ['KeyW', 'W', 1], ['KeyE', 'E', 1], ['KeyR', 'R', 1],
    ['KeyT', 'T', 1], ['KeyY', 'Y', 1], ['KeyU', 'U', 1], ['KeyI', 'I', 1], ['KeyO', 'O', 1],
    ['KeyP', 'P', 1], ['BracketLeft', '[', 1], ['BracketRight', ']', 1],
  ],
  [
    [null, 'caps', 1.9], ['KeyA', 'A', 1], ['KeyS', 'S', 1], ['KeyD', 'D', 1], ['KeyF', 'F', 1],
    ['KeyG', 'G', 1], ['KeyH', 'H', 1], ['KeyJ', 'J', 1], ['KeyK', 'K', 1], ['KeyL', 'L', 1],
    ['Semicolon', ';', 1], ['Quote', "'", 1], [null, '⏎', 1.6],
  ],
  [
    ['ShiftLeft', '⇧', 2.4], ['KeyZ', 'Z', 1], ['KeyX', 'X', 1], ['KeyC', 'C', 1], ['KeyV', 'V', 1],
    ['KeyB', 'B', 1], ['KeyN', 'N', 1], ['KeyM', 'M', 1], ['Comma', ',', 1], ['Period', '.', 1],
    ['Slash', '/', 1], ['ShiftRight', '⇧', 2.4],
  ],
  [
    [null, '', 3.2], ['Space', 'espace', 7], [null, '', 3.2],
  ],
];

export class Keyboard {
  constructor(container) {
    this.container = container;
    this.keys = new Map(); // code → [éléments]
    this.build();
  }

  build() {
    this.container.innerHTML = '';
    this.keys.clear();
    for (const row of ROWS) {
      const rowEl = document.createElement('div');
      rowEl.className = 'kb-row';
      for (const [code, latin, w] of row) {
        const key = document.createElement('div');
        key.className = 'kb-key';
        key.style.flexGrow = w;
        key.style.flexBasis = 0;
        const arabic = code ? (layout.base[code] ?? '') : '';
        const isLetter = code && arabic && code !== 'Space' && !code.startsWith('Digit');
        if (!code || (!arabic && !code.startsWith('Shift'))) key.classList.add('inert');
        if (code) {
          key.dataset.code = code;
          const list = this.keys.get(code) ?? [];
          list.push(key);
          this.keys.set(code, list);
        }
        key.innerHTML = `<span class="kb-latin">${latin}</span><span class="kb-ar">${isLetter ? arabic : ''}</span>`;
        if (code === 'KeyF' || code === 'KeyJ') key.classList.add('home-bump');
        rowEl.appendChild(key);
      }
      this.container.appendChild(rowEl);
    }
  }

  // Met en surbrillance la touche produisant la prochaine lettre attendue.
  setNext(char) {
    for (const els of this.keys.values()) els.forEach((el) => el.classList.remove('next'));
    if (!char) return;
    const target = char === ' ' ? { code: 'Space', shift: false } : layout.reverse[char];
    if (!target) return;
    (this.keys.get(target.code) ?? []).forEach((el) => el.classList.add('next'));
    if (target.shift) {
      (this.keys.get('ShiftLeft') ?? []).forEach((el) => el.classList.add('next'));
      (this.keys.get('ShiftRight') ?? []).forEach((el) => el.classList.add('next'));
    }
  }

  flash(code, ok) {
    const els = this.keys.get(code);
    if (!els) return;
    const cls = ok ? 'ok' : 'bad';
    els.forEach((el) => {
      el.classList.remove('ok', 'bad');
      void el.offsetWidth; // relance l'animation
      el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 220);
    });
  }

  setVisible(visible) {
    this.container.classList.toggle('hidden', !visible);
  }
}

// Décrit la touche à presser pour une lettre donnée (pour l'indice du HUD).
export function keyHintFor(char) {
  if (char === ' ') return 'ESPACE';
  const t = layout.reverse[char];
  if (!t) return '?';
  const labels = {
    Backquote: '`', BracketLeft: '[', BracketRight: ']', Semicolon: ';',
    Quote: "'", Comma: ',', Period: '.', Slash: '/', Space: 'ESPACE',
  };
  const label = labels[t.code] ?? t.code.replace('Key', '');
  return t.shift ? `⇧ + ${label}` : label;
}
