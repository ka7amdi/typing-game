// Dispositions clavier arabe : position physique QWERTY (event.code) → lettre arabe.
// Le joueur n'a pas besoin de changer la langue de son OS : le jeu convertit.
//
// « mac » : disposition « Arabe » de macOS (celle du visualiseur de clavier Apple).
// « win » : disposition « Arabe 101 » standard Windows/PC (aussi « Arabe - PC » sur Mac).

export const LAYOUTS = {
  mac: {
    id: 'mac',
    label: 'Arabe macOS',
    base: {
      KeyQ: 'ض', KeyW: 'ص', KeyE: 'ث', KeyR: 'ق', KeyT: 'ف', KeyY: 'غ',
      KeyU: 'ع', KeyI: 'ه', KeyO: 'خ', KeyP: 'ح', BracketLeft: 'ج', BracketRight: 'ة',
      KeyA: 'ش', KeyS: 'س', KeyD: 'ي', KeyF: 'ب', KeyG: 'ل', KeyH: 'ا',
      KeyJ: 'ت', KeyK: 'ن', KeyL: 'م', Semicolon: 'ك', Quote: '؛',
      KeyZ: 'ظ', KeyX: 'ط', KeyC: 'ذ', KeyV: 'د', KeyB: 'ز', KeyN: 'ر',
      KeyM: 'و', Comma: '،',
      Space: ' ',
    },
    shift: {
      KeyD: 'ئ', KeyH: 'آ', KeyV: 'ء', KeyB: 'أ', KeyN: 'إ', KeyM: 'ؤ',
      Space: ' ',
    },
    rows: {
      middle: [...'شسيبلاتنمك'],
      top: [...'ضصثقفغعهخحجة'],
      bottom: [...'ظطذدزرو'],
      shifted: [...'أإآءؤئ'],
    },
  },
  win: {
    id: 'win',
    label: 'Arabe 101 (PC)',
    base: {
      Backquote: 'ذ',
      KeyQ: 'ض', KeyW: 'ص', KeyE: 'ث', KeyR: 'ق', KeyT: 'ف', KeyY: 'غ',
      KeyU: 'ع', KeyI: 'ه', KeyO: 'خ', KeyP: 'ح', BracketLeft: 'ج', BracketRight: 'د',
      KeyA: 'ش', KeyS: 'س', KeyD: 'ي', KeyF: 'ب', KeyG: 'ل', KeyH: 'ا',
      KeyJ: 'ت', KeyK: 'ن', KeyL: 'م', Semicolon: 'ك', Quote: 'ط',
      KeyZ: 'ئ', KeyX: 'ء', KeyC: 'ؤ', KeyV: 'ر', KeyB: 'لا', KeyN: 'ى',
      KeyM: 'ة', Comma: 'و', Period: 'ز', Slash: 'ظ',
      Space: ' ',
    },
    shift: {
      KeyH: 'أ', KeyY: 'إ', KeyN: 'آ',
      KeyG: 'لأ', KeyT: 'لإ', KeyB: 'لآ',
      Space: ' ',
    },
    rows: {
      middle: [...'شسيبلاتنمكط'],
      top: [...'ضصثقفغعهخحجد'],
      bottom: [...'ذئءؤرىةوزظ'],
      shifted: [...'أإآ'],
    },
  },
};

// lettre arabe → { code, shift } pour la surbrillance du clavier visuel.
for (const l of Object.values(LAYOUTS)) {
  l.reverse = {};
  for (const [code, ch] of Object.entries(l.base)) if (!(ch in l.reverse)) l.reverse[ch] = { code, shift: false };
  for (const [code, ch] of Object.entries(l.shift)) if (!(ch in l.reverse)) l.reverse[ch] = { code, shift: true };
}

let active = LAYOUTS.mac;

export const layout = {
  get id() { return active.id; },
  get label() { return active.label; },
  get base() { return active.base; },
  get shift() { return active.shift; },
  get reverse() { return active.reverse; },
  get rows() { return active.rows; },
};

export function setLayout(id) {
  if (LAYOUTS[id]) active = LAYOUTS[id];
}

// Détecte la disposition arabe active de l'OS via l'API clavier (Chromium).
// Renvoie 'mac' | 'win' | null (indétectable ou clavier latin).
export async function detectLayoutId() {
  try {
    const map = await navigator.keyboard.getLayoutMap();
    const x = map.get('KeyX');
    const b = map.get('KeyB');
    if (x === 'ط' || b === 'ز') return 'mac';
    if (x === 'ء' || b === 'لا') return 'win';
  } catch { /* API absente */ }
  return null;
}

export const isArabicChar = (ch) => /[؀-ۿ]/.test(ch);
