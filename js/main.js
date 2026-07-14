import { levelsFor } from './words.js';
import { layout, setLayout, detectLayoutId } from './layout.js';
import { Game } from './game.js';
import { Keyboard } from './keyboard.js';
import { attachInput } from './input.js';
import { sound } from './audio.js';
import { storage } from './storage.js';

const $ = (id) => document.getElementById(id);
const screens = {
  menu: $('screen-menu'),
  game: $('screen-game'),
  over: $('screen-over'),
};

let game = null;
let detachInput = null;
let currentLevelIndex = 0;
const keyboard = new Keyboard($('kb'));

function show(name) {
  for (const [key, el] of Object.entries(screens)) el.classList.toggle('hidden', key !== name);
}

// ---------- Menu ----------

function buildMenu() {
  const grid = $('level-grid');
  grid.innerHTML = '';
  levelsFor(layout.id).forEach((level, i) => {
    const unlocked = level.id <= storage.state.unlocked;
    const best = storage.bestFor(level.id);
    const card = document.createElement('button');
    card.className = 'level-card' + (unlocked ? '' : ' locked');
    card.disabled = !unlocked;
    card.style.setProperty('--i', i);
    card.innerHTML = `
      <span class="lc-orbit" aria-hidden="true">${unlocked ? level.id : '🔒'}</span>
      <span class="lc-num">Niveau ${level.id}</span>
      <span class="lc-ar">${level.ar}</span>
      <span class="lc-fr">${level.fr}</span>
      <span class="lc-letters">${level.letters}</span>
      <span class="lc-best"></span>`;
    // textContent (jamais innerHTML) pour les valeurs qui remontent du localStorage :
    // elles ne doivent jamais être interprétées comme du HTML.
    card.querySelector('.lc-best').textContent = unlocked
      ? (best ? `Record : ${best.score} pts · ${best.wpm} MPM` : 'Jamais joué')
      : `Verrouillé — 350 pts au niveau ${level.id - 1}`;
    card.addEventListener('click', () => { sound.click(); startGame(i); });
    grid.appendChild(card);
  });

  const s = storage.settings;
  sound.muted = !s.sound;
  $('btn-sound').textContent = `Son : ${s.sound ? 'activé' : 'coupé'}`;
  $('btn-sound').setAttribute('aria-pressed', String(s.sound));
  $('btn-kb').textContent = `Clavier visuel : ${s.keyboard ? 'affiché' : 'masqué'}`;
  $('btn-kb').setAttribute('aria-pressed', String(s.keyboard));
  $('btn-layout').textContent = `Disposition : ${layout.label}`;
}

$('btn-sound').addEventListener('click', () => {
  const next = !storage.settings.sound;
  storage.setSetting('sound', next);
  sound.muted = !next;
  if (next) sound.click();
  buildMenu();
});

$('btn-kb').addEventListener('click', () => {
  const next = !storage.settings.keyboard;
  storage.setSetting('keyboard', next);
  sound.click();
  buildMenu();
});

$('btn-layout').addEventListener('click', () => {
  const next = layout.id === 'mac' ? 'win' : 'mac';
  storage.setSetting('layout', next);
  storage.setSetting('layoutChosen', true);
  setLayout(next);
  keyboard.build();
  sound.click();
  buildMenu();
});

// Si l'OS est déjà en clavier arabe, détecte la disposition réelle (Chromium).
setLayout(storage.settings.layout);
keyboard.build();
detectLayoutId().then((id) => {
  if (id && !storage.settings.layoutChosen && id !== layout.id) {
    storage.setSetting('layout', id);
    setLayout(id);
    keyboard.build();
    buildMenu();
  }
});

// ---------- Partie ----------

const hud = {
  score: $('hud-score'),
  combo: $('hud-combo'),
  wave: $('hud-wave'),
  lives: $('hud-lives'),
  wpm: $('hud-wpm'),
  nextChar: $('nh-char'),
  nextKey: $('nh-key'),
  hint: $('next-hint'),
};

function startGame(levelIndex) {
  currentLevelIndex = levelIndex;
  show('game');
  keyboard.setVisible(storage.settings.keyboard);
  $('pause-overlay').classList.add('hidden');

  game = new Game({
    canvas: $('game-canvas'),
    wordLayer: $('word-layer'),
    keyboard,
    hud,
    level: levelsFor(layout.id)[levelIndex],
    levelIndex,
    onGameOver: handleGameOver,
  });
  game.resize();
  game.start();
  detachInput = attachInput((token, code) => game.handleToken(token, code));
  window.__game = game; // accès debug/console
}

function stopInput() {
  if (detachInput) { detachInput(); detachInput = null; }
}

function handleGameOver(stats) {
  stopInput();
  const { newRecord, unlockedLevel } = storage.recordGame({
    level: stats.level, score: stats.score, wpm: stats.wpm, acc: stats.acc,
  });

  $('over-score').textContent = `${stats.score} pts`;
  $('over-record').classList.toggle('hidden', !newRecord || stats.score === 0);
  const unlockEl = $('over-unlock');
  unlockEl.classList.toggle('hidden', !unlockedLevel);
  if (unlockedLevel) unlockEl.textContent = `Niveau ${unlockedLevel} débloqué !`;

  $('ov-wpm').textContent = String(stats.wpm);
  $('ov-acc').textContent = `${stats.acc}%`;
  $('ov-words').textContent = String(stats.wordsDone);
  $('ov-wave').textContent = String(stats.wave);

  const weakBox = $('ov-weak');
  weakBox.classList.toggle('hidden', stats.weakKeys.length === 0);
  $('ov-weak-list').innerHTML = stats.weakKeys
    .map((k) => `<span class="weak-chip"><b class="ar">${k.ch}</b>
      <span>${Math.round(k.rate * 100)}% d'erreurs</span></span>`)
    .join('');

  renderChart();
  show('over');
}

function renderChart() {
  const chart = $('ov-chart');
  const hist = storage.state.history.slice(-15);
  const max = Math.max(10, ...hist.map((h) => h.wpm));
  chart.innerHTML = '';
  // Affectations de propriétés DOM (jamais innerHTML) : des données issues du
  // localStorage ne sont jamais réanalysées comme du HTML/attributs.
  hist.forEach((h, i) => {
    const bar = document.createElement('div');
    bar.className = 'bar' + (i === hist.length - 1 ? ' last' : '');
    bar.style.height = `${Math.max(6, (h.wpm / max) * 100)}%`;
    bar.title = `${h.wpm} MPM · ${h.score} pts`;
    chart.appendChild(bar);
  });
}

// ---------- Pause ----------

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && game && game.running) {
    game.setPaused(!game.paused);
    $('pause-overlay').classList.toggle('hidden', !game.paused);
  }
});

window.addEventListener('blur', () => {
  if (game && game.running && !game.paused) {
    game.setPaused(true);
    $('pause-overlay').classList.remove('hidden');
  }
});

// ---------- Boutons fin de partie ----------

$('btn-replay').addEventListener('click', () => { sound.click(); startGame(currentLevelIndex); });
$('btn-menu').addEventListener('click', () => { sound.click(); buildMenu(); show('menu'); });

buildMenu();
show('menu');
