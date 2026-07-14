import { UNLOCK_SCORE } from './words.js';

const KEY = 'tawafan-arabic-typing';

const DEFAULTS = {
  unlocked: 1,
  best: {}, // levelId → { score, wpm }
  history: [], // { date, level, score, wpm, acc }
  settings: { sound: true, keyboard: true, layout: 'mac', layoutChosen: false },
};

// Force un nombre fini ; toute autre valeur (chaîne injectée, objet, NaN…)
// retombe sur la valeur par défaut plutôt que d'être propagée telle quelle.
const num = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

// Le contenu du localStorage n'est jamais fiable (extension, bug tiers,
// modification manuelle) : on ne garde que des types attendus avant de
// laisser ces valeurs atteindre le rendu.
function sanitize(saved) {
  const best = {};
  for (const [level, rec] of Object.entries(saved.best ?? {})) {
    if (rec && typeof rec === 'object') best[level] = { score: num(rec.score), wpm: num(rec.wpm) };
  }
  const history = Array.isArray(saved.history)
    ? saved.history
        .filter((h) => h && typeof h === 'object')
        .map((h) => ({
          date: num(h.date, Date.now()),
          level: num(h.level, 1),
          score: num(h.score),
          wpm: num(h.wpm),
          acc: num(h.acc),
        }))
    : [];
  return { unlocked: Math.min(4, Math.max(1, Math.trunc(num(saved.unlocked, 1)))), best, history };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      ...DEFAULTS,
      ...sanitize(saved),
      settings: { ...DEFAULTS.settings, ...(saved.settings ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export const storage = {
  state: load(),

  get settings() { return this.state.settings; },

  setSetting(key, value) {
    this.state.settings[key] = value;
    save(this.state);
  },

  bestFor(levelId) {
    return this.state.best[levelId] ?? null;
  },

  // Enregistre une partie ; renvoie { newRecord, unlockedLevel|null }.
  recordGame({ level, score, wpm, acc }) {
    const prev = this.state.best[level];
    const newRecord = !prev || score > prev.score;
    if (newRecord) this.state.best[level] = { score, wpm: Math.max(wpm, prev?.wpm ?? 0) };
    else if (wpm > prev.wpm) prev.wpm = wpm;

    let unlockedLevel = null;
    if (score >= UNLOCK_SCORE && level + 1 > this.state.unlocked && level + 1 <= 4) {
      this.state.unlocked = level + 1;
      unlockedLevel = level + 1;
    }

    this.state.history.push({ date: Date.now(), level, score, wpm, acc });
    if (this.state.history.length > 40) this.state.history = this.state.history.slice(-40);
    save(this.state);
    return { newRecord, unlockedLevel };
  },
};
