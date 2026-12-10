// A tiny procedural lo-fi soundtrack + sound effects, all synthesized with
// Web Audio. No audio files, no network. Starts only after a user gesture.

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Fmaj7 → Em7 → Dm9 → Cmaj9: warm, a little wistful, very year-in-review.
const CHORDS = [
  { root: 41, notes: [53, 57, 60, 64] },
  { root: 40, notes: [52, 55, 59, 62] },
  { root: 38, notes: [50, 53, 57, 60, 64] },
  { root: 36, notes: [48, 52, 55, 59, 62] },
];
const ARP = [0, 2, 1, 3, 2, 1, 3, 0];

export class Soundtrack {
  constructor() {
    this.muted = localStorage.getItem('cw-muted') === '1';
    this.ctx = null;
    this.drums = 0;
  }

  get enabled() { return !!this.ctx; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.bpm = 88;

    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);

    this.tone = ctx.createBiquadFilter(); // the "scene" filter we sweep between slides
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 900;
    this.music = ctx.createGain();
    this.music.gain.value = 0.6;
    this.tone.connect(this.music).connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.55;
    this.sfxBus.connect(this.master);

    // Reverb from a generated impulse response
    this.verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.verb.buffer = ir;
    const verbGain = ctx.createGain();
    verbGain.gain.value = 0.35;
    this.verb.connect(verbGain).connect(this.tone);

    // Dotted-eighth delay for the plucks
    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = (60 / this.bpm) * 0.75;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const dlp = ctx.createBiquadFilter();
    dlp.type = 'lowpass';
    dlp.frequency.value = 2600;
    this.delay.connect(dlp).connect(fb).connect(this.delay);
    dlp.connect(this.tone);

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    this.crackle();
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 25);
    this.applyMute(1.8);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      document.hidden ? this.ctx.suspend() : this.ctx.resume();
    });
  }

  applyMute(t = 0.4) {
    if (!this.ctx) return;
    const g = this.master.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.exponentialRampToValueAtTime(this.muted ? 0.0001 : 0.9, now + t);
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('cw-muted', this.muted ? '1' : '0');
    if (!this.ctx && !this.muted) this.start();
    this.applyMute();
    return this.muted;
  }

  stop() {
    if (!this.ctx) return;
    clearInterval(this.timer);
    const ctx = this.ctx;
    this.master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
    setTimeout(() => ctx.close(), 1500);
    this.ctx = null;
  }

  /** Change the mix to fit the slide. */
  scene(id) {
    if (!this.ctx) return;
    const f = this.tone.frequency;
    const now = this.ctx.currentTime;
    const calm = id === 'hello' || id === 'opening';
    const mellow = id === 'summary' || id === 'receipt' || id === 'book';
    this.drums = calm ? 0 : mellow ? 0.55 : 1;
    f.cancelScheduledValues(now);
    f.setValueAtTime(f.value, now);
    f.exponentialRampToValueAtTime(calm ? 1100 : mellow ? 2600 : 16000, now + (calm ? 0.6 : 2.2));
    if (id === 'persona') this.riser(2.6);
  }

  schedule() {
    if (!this.ctx) return;
    const s16 = 60 / this.bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.14) {
      const swing = this.step % 2 ? s16 * 0.14 : 0;
      this.playStep(this.step, this.nextTime + swing);
      this.nextTime += s16;
      this.step = (this.step + 1) % 64;
    }
  }

  playStep(step, t) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const ch = CHORDS[bar];
    const beat = 60 / this.bpm;
    if (s === 0) {
      this.pad(ch.notes, t, beat * 4);
      this.bass(ch.root, t, beat * 1.6);
    }
    if (s === 8) this.bass(ch.root, t, beat * 1.2);
    if (s === 14 && bar % 2) this.bass(ch.root + 12, t, beat * 0.4, 0.6);
    if (s % 2 === 0 && (s / 2) % 4 !== 3) {
      const n = ch.notes[ARP[(s / 2 + bar) % ARP.length] % ch.notes.length] + 12;
      this.pluck(n, t, s === 0 ? 0.09 : 0.06);
    }
    if (this.drums > 0) {
      const v = this.drums;
      if (s === 0 || s === 10 || (bar === 3 && s === 7)) this.kick(t, v);
      if (s === 4 || s === 12) this.snare(t, v);
      if (s % 2 === 0) this.hat(t, (s % 4 === 2 ? 0.07 : 0.045) * v, 0.045);
      if (s === 14) this.hat(t, 0.05 * v, 0.22);
    }
  }

  env(g, t, peak, attack, release) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  }

  pad(notes, t, dur) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.linearRampToValueAtTime(1500, t + dur * 0.5);
    lp.frequency.linearRampToValueAtTime(800, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.7);
    g.gain.setValueAtTime(0.05, t + dur - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9);
    lp.connect(g);
    g.connect(this.tone);
    g.connect(this.verb);
    for (const n of notes) for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midi(n);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 1);
    }
  }

  bass(n, t, dur, vol = 1) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midi(n);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.26 * vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.12 * vol, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.tone);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  pluck(n, t, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midi(n);
    const g = ctx.createGain();
    this.env(g, t, vol, 0.004, 0.42);
    o.connect(g);
    g.connect(this.tone);
    g.connect(this.delay);
    o.start(t);
    o.stop(t + 0.5);
  }

  kick(t, v) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const g = ctx.createGain();
    this.env(g, t, 0.75 * v, 0.003, 0.32);
    o.connect(g).connect(this.tone);
    o.start(t);
    o.stop(t + 0.4);
  }

  noiseHit(t, { type = 'bandpass', freq = 1800, q = 0.8, vol = 0.2, decay = 0.15, dest } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, vol, 0.002, decay);
    src.connect(f).connect(g).connect(dest || this.tone);
    src.start(t, Math.random() * 0.5);
    src.stop(t + decay + 0.05);
    return g;
  }

  snare(t, v) {
    const g = this.noiseHit(t, { freq: 1900, q: 0.7, vol: 0.22 * v, decay: 0.18 });
    g.connect(this.verb);
  }

  hat(t, vol, decay) {
    this.noiseHit(t, { type: 'highpass', freq: 7500, q: 0.5, vol, decay });
  }

  crackle() {
    // Faint vinyl dust, for that lo-fi warmth.
    const tick = () => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + 0.05;
      this.noiseHit(t, { type: 'highpass', freq: 3000, q: 0.3, vol: 0.012 + Math.random() * 0.02, decay: 0.01 });
      this.crackleT = setTimeout(tick, 60 + Math.random() * 400);
    };
    tick();
  }

  // ── Sound effects ────────────────────────────────────────────────────────

  whoosh() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(350, t);
    f.frequency.exponentialRampToValueAtTime(4200, t + 0.38);
    f.frequency.exponentialRampToValueAtTime(900, t + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.8);
  }

  tone1(freq, t, { type = 'sine', vol = 0.2, decay = 0.3, glideTo } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + decay * 0.6);
    const g = ctx.createGain();
    this.env(g, t, vol, 0.005, decay);
    o.connect(g).connect(this.sfxBus);
    g.connect(this.verb);
    o.start(t);
    o.stop(t + decay + 0.1);
  }

  riser(dur) {
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.05;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(6000, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.2);
  }

  sfx(name) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    switch (name) {
      case 'pop': this.tone1(520 + Math.random() * 200, t, { vol: 0.16, decay: 0.12, glideTo: 1100 }); break;
      case 'ding': [1568, 2093].forEach((f, i) => this.tone1(f, t + i * 0.09, { type: 'triangle', vol: 0.12, decay: 0.9 })); break;
      case 'win': [72, 76, 79, 84].forEach((n, i) => this.tone1(midi(n), t + i * 0.08, { type: 'triangle', vol: 0.15, decay: 0.5 })); break;
      case 'nope': [330, 233].forEach((f, i) => this.tone1(f, t + i * 0.16, { type: 'square', vol: 0.05, decay: 0.25 })); break;
      case 'reveal':
        this.noiseHit(t, { type: 'highpass', freq: 5000, q: 0.4, vol: 0.18, decay: 1.6, dest: this.sfxBus });
        [60, 64, 67, 71, 74].forEach((n) => this.tone1(midi(n + 12), t, { type: 'triangle', vol: 0.06, decay: 2.2 }));
        break;
      case 'print':
        for (let i = 0; i < 46; i++) this.noiseHit(t + 0.5 + i * 0.07, { freq: 2600 + Math.random() * 800, q: 3, vol: 0.035, decay: 0.03, dest: this.sfxBus });
        break;
      default: break;
    }
  }
}
