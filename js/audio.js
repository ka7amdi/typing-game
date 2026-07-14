// Sons synthétisés en WebAudio — aucun fichier audio.
class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ac() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  _tone({ freq = 440, dur = 0.1, type = 'sine', gain = 0.12, slideTo = 0, delay = 0 }) {
    if (this.muted) return;
    const ac = this._ac();
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  _noise({ dur = 0.3, gain = 0.2, freq = 700, q = 0.8, delay = 0 }) {
    if (this.muted) return;
    const ac = this._ac();
    const t = ac.currentTime + delay;
    const len = Math.ceil(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t);
  }

  zap() { this._tone({ freq: 720, slideTo: 1400, dur: 0.07, type: 'square', gain: 0.05 }); }

  boom() {
    this._noise({ dur: 0.45, gain: 0.3, freq: 350 });
    this._tone({ freq: 110, slideTo: 40, dur: 0.4, type: 'triangle', gain: 0.25 });
  }

  error() { this._tone({ freq: 170, slideTo: 110, dur: 0.16, type: 'sawtooth', gain: 0.07 }); }

  hit() {
    this._noise({ dur: 0.6, gain: 0.35, freq: 160, q: 0.5 });
    this._tone({ freq: 70, slideTo: 35, dur: 0.5, type: 'sine', gain: 0.3 });
  }

  levelUp() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this._tone({ freq: f, dur: 0.14, type: 'triangle', gain: 0.1, delay: i * 0.09 }));
  }

  click() { this._tone({ freq: 500, dur: 0.04, type: 'sine', gain: 0.05 }); }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) =>
      this._tone({ freq: f, dur: 0.25, type: 'triangle', gain: 0.12, delay: i * 0.18 }));
  }
}

export const sound = new SoundKit();
