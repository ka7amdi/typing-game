// Effets visuels : champ d'étoiles, particules, rayons laser, textes flottants, tremblement.

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Starfield {
  constructor() {
    this.stars = [];
    this.shooting = null;
    this.w = 0;
    this.h = 0;
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    const count = Math.floor((w * h) / 4200);
    this.stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.4 + 0.3,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 1.2,
    }));
  }

  update(dt) {
    if (REDUCED) return;
    if (!this.shooting && Math.random() < dt * 0.06) {
      this.shooting = {
        x: Math.random() * this.w * 0.8 + this.w * 0.1,
        y: Math.random() * this.h * 0.3,
        vx: 260 + Math.random() * 180,
        vy: 120 + Math.random() * 80,
        life: 0.9,
      };
    }
    if (this.shooting) {
      const s = this.shooting;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0 || s.x > this.w + 60) this.shooting = null;
    }
  }

  draw(ctx, t) {
    for (const s of this.stars) {
      const tw = REDUCED ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      ctx.globalAlpha = tw * 0.9;
      ctx.fillStyle = '#f3ead2';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.shooting) {
      const s = this.shooting;
      const grad = ctx.createLinearGradient(s.x, s.y, s.x - 70, s.y - 32);
      grad.addColorStop(0, 'rgba(243,234,210,0.9)');
      grad.addColorStop(1, 'rgba(243,234,210,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - 70, s.y - 32);
      ctx.stroke();
    }
  }
}

export class Effects {
  constructor() {
    this.particles = [];
    this.beams = [];
    this.texts = [];
    this.shake = 0;
  }

  burst(x, y, color, n = 24, speed = 190) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 40,
        r: 1.5 + Math.random() * 3.2,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        color,
      });
    }
  }

  beam(x1, y1, x2, y2, color) {
    this.beams.push({ x1, y1, x2, y2, life: 0.16, max: 0.16, color });
  }

  text(x, y, str, color, size = 22) {
    this.texts.push({ x, y, str, color, size, life: 1.1 });
  }

  addShake(m) {
    if (REDUCED) return;
    this.shake = Math.min(16, this.shake + m);
  }

  update(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter((b) => b.life > 0);
    for (const t of this.texts) {
      t.y -= 34 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    this.shake = Math.max(0, this.shake - this.shake * 6 * dt - 2 * dt);
  }

  draw(ctx) {
    for (const b of this.beams) {
      const a = b.life / b.max;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 5 * a + 1;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.life);
      ctx.fillStyle = t.color;
      ctx.font = `700 ${t.size}px "Tajawal", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 6;
      ctx.fillText(t.str, t.x, t.y);
      ctx.restore();
    }
  }
}
