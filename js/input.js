import { layout, isArabicChar } from './layout.js';

// Double stratégie de saisie :
//  1. si l'OS est déjà en disposition arabe, event.key est une lettre arabe → utilisée telle quelle ;
//  2. sinon, la position physique (event.code) est convertie via la disposition active.
// handler(token, code) — token peut faire plusieurs caractères (ex. « لا » sur la touche B en Arabe 101).
export function attachInput(handler) {
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Shift' || e.key === 'CapsLock') return;

    let token = null;
    if (e.code === 'Space') token = ' ';
    else if (e.key && e.key.length >= 1 && isArabicChar(e.key)) token = e.key;
    else token = (e.shiftKey ? layout.shift[e.code] : layout.base[e.code]) ?? null;

    if (token !== null) {
      e.preventDefault();
      handler(token, e.code);
    }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
