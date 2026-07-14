import { Effects, Starfield } from './effects.js';
import { sound } from './audio.js';
import { keyHintFor } from './keyboard.js';

const COLORS = {
  brass: '#e8b44c',
  ember: '#ff7a3c',
  teal: '#45e0c8',
  cream: '#f3ead2',
  danger: '#ff4d6b',
};

export class Game {
  constructor({ canvas, wordLayer, keyboard, hud, level, levelIndex, onGameOver }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.wordLayer = wordLayer;
    this.keyboard = keyboard;
    this.hud = hud;
    this.level = level;
    this.levelIndex = levelIndex;
    this.onGameOver = onGameOver;

    this.meteors = [];
    this.effects = new Effects();
    this.stars = new Starfield();
    this.locked = null;
    this.running = false;
    this.paused = false;

    this.score = 0;
    this.lives = 3;
    this.wave = 1;
    this.streak = 0; // mots enchaînés sans erreur
    this.wordsDone = 0;
    this.charsDone = 0;
    this.okKeys = 0;
    this.badKeys = 0;
    this.charStats = {}; // lettre attendue → { ok, bad }
    this.spawnTimer = 0.8;
    this.elapsed = 0;
    this.time = 0;
    this.aimAngle = -Math.PI / 2;

    this._raf = null;
    this._last = 0;
    this.w = 960;
    this.h = 600;
    this.groundY = this.h - 26;
    this.muzzle = { x: this.w / 2, y: this.groundY - 38 };
    this.stars.resize(this.w, this.h);
    this._resize = () => this.resize();
    window.addEventListener('resize', this._resize);
    this.resize();
  }

  get comboMult() { return 1 + Math.min(3, Math.floor(this.streak / 3)); }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return; // panneau masqué : garde la taille connue
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.groundY = this.h - 26;
    this.muzzle = { x: this.w / 2, y: this.groundY - 38 };
    this.stars.resize(this.w, this.h);
  }

  start() {
    this.running = true;
    this._last = performance.now();
    this.updateHud();
    this.updateNext();
    const loop = (ts) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (ts - this._last) / 1000);
      this._last = ts;
      if (!this.paused) {
        this.time += dt;
        this.update(dt);
      }
      this.render();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  setPaused(p) {
    this.paused = p;
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._resize);
    this.wordLayer.innerHTML = '';
  }

  // ---------- Boucle ----------

  update(dt) {
    this.elapsed += dt;
    this.stars.update(dt);
    this.effects.update(dt);

    // Apparition des météores
    this.spawnTimer -= dt;
    const maxOnScreen = Math.min(6, 2 + Math.ceil(this.wave / 2));
    if (this.spawnTimer <= 0 && this.meteors.length < maxOnScreen) {
      this.spawn();
      this.updateNext();
      const interval = Math.max(1.1, 2.7 - this.wave * 0.18);
      this.spawnTimer = interval * (0.75 + Math.random() * 0.5);
    }

    // Chute
    const speedScale = this.h / 700;
    for (const m of this.meteors) {
      m.y += m.vy * speedScale * dt;
      m.spin += dt * m.spinSpeed;
      if (Math.random() < dt * 22) {
        this.effects.particles.push({
          x: m.x + (Math.random() - 0.5) * m.r,
          y: m.y - m.r * 0.8,
          vx: (Math.random() - 0.5) * 30,
          vy: -60 - Math.random() * 50,
          r: 1 + Math.random() * 2.4,
          life: 0.35, max: 0.35,
          color: Math.random() < 0.5 ? COLORS.ember : COLORS.brass,
        });
      }
    }

    // Impact au sol
    for (const m of [...this.meteors]) {
      if (m.y + m.r >= this.groundY) this.meteorHitsGround(m);
    }

    // Orientation du canon
    const target = this.locked ?? this.lowestMeteor();
    const wanted = target
      ? Math.atan2(target.y - (this.groundY - 30), target.x - this.w / 2)
      : -Math.PI / 2;
    let delta = wanted - this.aimAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    this.aimAngle += delta * Math.min(1, dt * 10);

    // MPM en direct
    if ((this.time | 0) !== this._lastHudSec) {
      this._lastHudSec = this.time | 0;
      this.hud.wpm.textContent = String(this.currentWpm());
    }
  }

  currentWpm() {
    const min = Math.max(1 / 60, this.elapsed / 60);
    return Math.round((this.charsDone / 5) / min);
  }

  lowestMeteor() {
    return this.meteors.reduce((a, m) => (!a || m.y > a.y ? m : a), null);
  }

  // ---------- Météores ----------

  spawn() {
    const pool = this.level.words;
    const maxLen = 3 + this.wave;
    const taken = new Set(this.meteors.map((m) => m.word[m.idx] ?? ''));
    let candidates = pool.filter((w) => w.length <= maxLen && !taken.has(w[0]));
    if (!candidates.length) candidates = pool.filter((w) => !taken.has(w[0]));
    if (!candidates.length) candidates = pool;
    const word = candidates[Math.floor(Math.random() * candidates.length)];

    const r = Math.min(34, 15 + word.length * 2.2);
    const margin = r + 60;
    const m = {
      word,
      idx: 0,
      x: margin + Math.random() * (this.w - margin * 2),
      y: -r - 20,
      r,
      vy: 20 + this.wave * 4 + Math.random() * 10,
      spin: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * 0.8,
      shape: Array.from({ length: 9 }, () => 0.75 + Math.random() * 0.45),
      el: this.makeWordEl(word),
    };
    this.meteors.push(m);
  }

  makeWordEl(word) {
    const el = document.createElement('div');
    el.className = 'meteor-word';
    el.innerHTML = '<span class="w-base"></span><span class="w-fill"></span>';
    el.querySelector('.w-base').textContent = word;
    el.querySelector('.w-fill').textContent = word;
    el.querySelector('.w-fill').style.clipPath = 'inset(-20% 0 -20% 100%)';
    this.wordLayer.appendChild(el);
    return el;
  }

  removeMeteor(m) {
    m.el.remove();
    this.meteors = this.meteors.filter((x) => x !== m);
    if (this.locked === m) this.locked = null;
  }

  meteorHitsGround(m) {
    this.removeMeteor(m);
    this.lives -= 1;
    this.streak = 0;
    sound.hit();
    this.effects.burst(m.x, this.groundY - 6, COLORS.danger, 30, 220);
    this.effects.addShake(10);
    document.getElementById('stage').classList.add('hurt');
    setTimeout(() => document.getElementById('stage').classList.remove('hurt'), 350);
    this.updateHud();
    this.updateNext();
    if (this.lives <= 0) this.endGame();
  }

  // ---------- Saisie ----------

  handleToken(token, code) {
    if (!this.running || this.paused) return;

    let m = this.locked;
    if (!m) {
      // Verrouille le météore le plus bas dont le mot commence par le jeton tapé.
      const matches = this.meteors.filter((x) => x.word.startsWith(token, 0));
      m = matches.reduce((a, x) => (!a || x.y > a.y ? x : a), null);
      if (m) this.locked = m;
    }

    if (m && m.word.startsWith(token, m.idx)) {
      this.correctKey(m, token, code);
    } else {
      this.wrongKey(m, code);
    }
  }

  correctKey(m, token, code) {
    m.idx += token.length;
    this.okKeys += 1;
    for (const ch of token) this.bumpStat(ch, 'ok');
    this.keyboard.flash(code, true);
    sound.zap();

    // Éclair du canon vers le météore + recul
    this.effects.beam(this.muzzle.x, this.muzzle.y, m.x, m.y, COLORS.teal);
    this.effects.burst(m.x, m.y, COLORS.teal, 5, 90);
    m.y = Math.max(-m.r, m.y - 3);
    this.syncWordEl(m);

    if (m.idx >= m.word.length) this.completeWord(m);
    this.updateNext();
  }

  wrongKey(m, code) {
    this.badKeys += 1;
    const expected = m ? m.word[m.idx] : null;
    if (expected) this.bumpStat(expected, 'bad');
    this.streak = 0;
    this.keyboard.flash(code, false);
    sound.error();
    this.effects.addShake(3);
    this.updateHud();
  }

  bumpStat(ch, kind) {
    if (ch === ' ') return;
    const s = (this.charStats[ch] ??= { ok: 0, bad: 0 });
    s[kind] += 1;
  }

  completeWord(m) {
    const gained = m.word.replace(/ /g, '').length * 10 * this.comboMult;
    this.score += gained;
    this.charsDone += m.word.length;
    this.wordsDone += 1;
    this.streak += 1;

    sound.boom();
    this.effects.beam(this.muzzle.x, this.muzzle.y, m.x, m.y, COLORS.brass);
    this.effects.burst(m.x, m.y, COLORS.ember, 26, 230);
    this.effects.burst(m.x, m.y, COLORS.brass, 16, 150);
    const comboTxt = this.comboMult > 1 ? `  ×${this.comboMult}` : '';
    this.effects.text(m.x, m.y - m.r - 10, `+${gained}${comboTxt}`, COLORS.brass);
    this.effects.addShake(4);
    this.removeMeteor(m);

    // Vague suivante tous les 8 mots
    if (this.wordsDone % 8 === 0) {
      this.wave += 1;
      sound.levelUp();
      this.effects.text(this.w / 2, this.h * 0.3, `Vague ${this.wave}`, COLORS.cream, 30);
    }
    this.updateHud();
  }

  // ---------- Fin ----------

  endGame() {
    sound.gameOver();
    const weak = Object.entries(this.charStats)
      .filter(([, s]) => s.bad >= 2)
      .map(([ch, s]) => ({ ch, rate: s.bad / (s.ok + s.bad), bad: s.bad }))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 3);

    const stats = {
      level: this.level.id,
      levelIndex: this.levelIndex,
      score: this.score,
      wpm: this.currentWpm(),
      acc: this.okKeys + this.badKeys
        ? Math.round((this.okKeys / (this.okKeys + this.badKeys)) * 100)
        : 100,
      wordsDone: this.wordsDone,
      wave: this.wave,
      weakKeys: weak,
    };
    this.stop();
    this.onGameOver(stats);
  }

  // ---------- HUD ----------

  updateHud() {
    this.hud.score.textContent = String(this.score);
    this.hud.combo.textContent = `×${this.comboMult}`;
    this.hud.combo.classList.toggle('hot', this.comboMult > 1);
    this.hud.wave.textContent = `Vague ${this.wave}`;
    this.hud.lives.innerHTML = [1, 2, 3]
      .map((i) => `<span class="life ${i <= this.lives ? '' : 'lost'}">☾</span>`)
      .join('');
  }

  updateNext() {
    const target = this.locked ?? this.lowestMeteor();
    const ch = target ? target.word[target.idx] : null;
    this.keyboard.setNext(ch);
    if (ch) {
      this.hud.nextChar.textContent = ch === ' ' ? '␣' : ch;
      this.hud.nextKey.textContent = keyHintFor(ch);
      this.hud.hint.classList.remove('idle');
    } else {
      this.hud.nextChar.textContent = '—';
      this.hud.nextKey.textContent = '…';
      this.hud.hint.classList.add('idle');
    }
  }

  // ---------- Rendu ----------

  syncWordEl(m) {
    const p = (m.idx / m.word.length) * 100;
    m.el.querySelector('.w-fill').style.clipPath = `inset(-20% 0 -20% ${100 - p}%)`;
    m.el.classList.toggle('locked', this.locked === m);
  }

  render() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (this.effects.shake > 0.3) {
      ctx.translate(
        (Math.random() - 0.5) * this.effects.shake,
        (Math.random() - 0.5) * this.effects.shake,
      );
    }

    this.stars.draw(ctx, this.time);
    this.drawGround(ctx);
    for (const m of this.meteors) this.drawMeteor(ctx, m);
    this.drawCannon(ctx);
    this.effects.draw(ctx);
    ctx.restore();

    // Position des mots (couche DOM)
    for (const m of this.meteors) {
      m.el.style.transform =
        `translate(${m.x}px, ${m.y + m.r + 20}px) translate(-50%, -50%)`;
      m.el.classList.toggle('locked', this.locked === m);
    }
  }

  drawMeteor(ctx, m) {
    ctx.save();
    ctx.translate(m.x, m.y);

    // Traînée de feu
    const trail = ctx.createLinearGradient(0, -m.r * 3.2, 0, 0);
    trail.addColorStop(0, 'rgba(255,122,60,0)');
    trail.addColorStop(1, 'rgba(255,122,60,0.35)');
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.ellipse(0, -m.r * 1.4, m.r * 0.65, m.r * 1.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Halo si verrouillé
    if (this.locked === m) {
      ctx.strokeStyle = 'rgba(69,224,200,0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, m.r + 7, this.time * 1.6, this.time * 1.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Rocher irrégulier
    ctx.rotate(m.spin);
    ctx.beginPath();
    const n = m.shape.length;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = m.r * m.shape[i % n];
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    const rock = ctx.createRadialGradient(-m.r * 0.4, -m.r * 0.4, m.r * 0.2, 0, 0, m.r * 1.2);
    rock.addColorStop(0, '#6b5877');
    rock.addColorStop(0.7, '#453a54');
    rock.addColorStop(1, '#2c2440');
    ctx.fillStyle = rock;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,80,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cratères
    ctx.fillStyle = 'rgba(20,15,35,0.45)';
    for (let i = 0; i < 3; i++) {
      const a = m.shape[i] * 7 + i * 2.2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * m.r * 0.45, Math.sin(a) * m.r * 0.45, m.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawGround(ctx) {
    const y = this.groundY;
    // Silhouette d'observatoire
    ctx.fillStyle = '#131033';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(0, y - 12);
    // dômes
    const domes = [
      [this.w * 0.14, 26, 18], [this.w * 0.3, 14, 10],
      [this.w * 0.72, 18, 13], [this.w * 0.88, 30, 20],
    ];
    let px = 0;
    for (const [dx, dw, dh] of domes) {
      ctx.lineTo(dx - dw, y - 12);
      ctx.arc(dx, y - 12, dw, Math.PI, 0, false);
      px = dx + dw;
    }
    ctx.lineTo(this.w, y - 12);
    ctx.lineTo(this.w, y);
    ctx.closePath();
    ctx.fill();

    // Ligne d'horizon
    const grad = ctx.createLinearGradient(0, y, 0, this.h);
    grad.addColorStop(0, '#1b1442');
    grad.addColorStop(1, '#0a0e28');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, this.w, this.h - y);
    ctx.strokeStyle = 'rgba(232,180,76,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(this.w, y + 0.5);
    ctx.stroke();
  }

  drawCannon(ctx) {
    const cx = this.w / 2;
    const cy = this.groundY - 8;
    ctx.save();
    ctx.translate(cx, cy);

    // Anneau extérieur de l'astrolabe (rotation lente)
    ctx.save();
    ctx.rotate(this.time * 0.25);
    ctx.strokeStyle = COLORS.brass;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
      ctx.stroke();
    }
    ctx.restore();

    // Anneau intérieur
    ctx.strokeStyle = 'rgba(232,180,76,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.stroke();

    // Aiguille / canon
    ctx.rotate(this.aimAngle);
    const barrel = ctx.createLinearGradient(0, 0, 30, 0);
    barrel.addColorStop(0, '#a5772e');
    barrel.addColorStop(1, COLORS.brass);
    ctx.fillStyle = barrel;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(30, -1.6);
    ctx.lineTo(30, 1.6);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();

    // Cœur lumineux
    ctx.rotate(-this.aimAngle);
    ctx.fillStyle = COLORS.teal;
    ctx.shadowColor = COLORS.teal;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this.muzzle.x = cx + Math.cos(this.aimAngle) * 30;
    this.muzzle.y = cy + Math.sin(this.aimAngle) * 30;
  }
}
