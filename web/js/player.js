// The story player: progress bars, tap/hold/swipe/keyboard navigation,
// auto-advance, and a library of slide-to-slide transitions.
import { mountMascots } from './fx.js';

const E_IO = 'cubic-bezier(.7,0,.2,1)';
const E_OUT = 'cubic-bezier(.16,1,.3,1)';
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Each transition animates the incoming slide (n) and outgoing slide (o).
// Returns { anims, reveal } where reveal is when the new slide's content starts.
const TRANSITIONS = {
  fade(n) {
    return { anims: [n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease' })], reveal: 60 };
  },
  back(n, o) {
    return {
      anims: [
        n.animate([{ opacity: 0, transform: 'translateX(-10%)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: E_OUT }),
        o?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }),
      ],
      reveal: 40,
    };
  },
  iris(n, o, { x, y }) {
    return {
      anims: [
        n.animate([{ clipPath: `circle(0% at ${x}% ${y}%)` }, { clipPath: `circle(150% at ${x}% ${y}%)` }], { duration: 1050, easing: E_IO }),
        o?.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.9)', filter: 'brightness(.45)' }], { duration: 1050, easing: E_IO, fill: 'forwards' }),
      ],
      reveal: 250,
    };
  },
  'wipe-up'(n, o) {
    return {
      anims: [
        n.animate([{ clipPath: 'inset(100% 0 0 0 round 48px 48px 0 0)', transform: 'translateY(14%)' }, { clipPath: 'inset(0% 0 0 0 round 0 0 0 0)', transform: 'none' }], { duration: 950, easing: E_IO }),
        o?.animate([{ transform: 'none', filter: 'brightness(1)' }, { transform: 'translateY(-16%)', filter: 'brightness(.5)' }], { duration: 950, easing: E_IO, fill: 'forwards' }),
      ],
      reveal: 300,
    };
  },
  'wipe-diag'(n, o) {
    return {
      anims: [
        n.animate([{ clipPath: 'polygon(0 0, 0 0, 0 0)' }, { clipPath: 'polygon(0 0, 260% 0, 0 260%)' }], { duration: 1050, easing: E_IO }),
        o?.animate([{ transform: 'none' }, { transform: 'translate(6%, 6%) scale(1.06) rotate(2deg)', filter: 'brightness(.5)' }], { duration: 1050, easing: E_IO, fill: 'forwards' }),
      ],
      reveal: 300,
    };
  },
  slide(n, o) {
    return {
      anims: [
        n.animate([{ transform: 'translateX(100%)', borderRadius: '40px' }, { transform: 'none', borderRadius: '0' }], { duration: 900, easing: E_IO }),
        o?.animate([{ transform: 'none', filter: 'brightness(1)' }, { transform: 'translateX(-32%) scale(.94)', filter: 'brightness(.4)' }], { duration: 900, easing: E_IO, fill: 'forwards' }),
      ],
      reveal: 280,
    };
  },
  zoom(n, o) {
    return {
      anims: [
        o?.animate([{ transform: 'scale(1)', opacity: 1, filter: 'blur(0px)' }, { transform: 'scale(1.4)', opacity: 0, filter: 'blur(14px)' }], { duration: 750, easing: E_IO, fill: 'forwards' }),
        n.animate([{ transform: 'scale(.72)', opacity: 0, filter: 'blur(10px)' }, { transform: 'scale(1)', opacity: 1, filter: 'blur(0px)' }], { duration: 950, delay: 120, easing: E_OUT, fill: 'backwards' }),
      ],
      reveal: 220,
    };
  },
  flip(n, o) {
    return {
      anims: [
        o?.animate([{ transform: 'rotateY(0deg)', filter: 'brightness(1)' }, { transform: 'rotateY(-90deg)', filter: 'brightness(.5)' }], { duration: 480, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }),
        n.animate([{ transform: 'rotateY(90deg)', filter: 'brightness(.5)' }, { transform: 'rotateY(0deg)', filter: 'brightness(1)' }], { duration: 620, delay: 480, easing: 'cubic-bezier(0,.55,.45,1)', fill: 'backwards' }),
      ],
      reveal: 560,
    };
  },
  blinds(n, o, { theme, host }) {
    const bars = document.createElement('div');
    bars.className = 't-bars';
    const solid = theme.bg && theme.bg.startsWith('#') ? theme.bg : theme.ac;
    const cols = [theme.ac, solid, theme.ac2 || theme.ac, solid];
    bars.innerHTML = Array.from({ length: 7 }, (_, i) => `<i style="background:${cols[i % cols.length]}"></i>`).join('');
    host.appendChild(bars);
    const anims = [...bars.children].map((b, i) =>
      b.animate(
        [
          { transform: 'scaleY(0)', transformOrigin: '50% 100%' },
          { transform: 'scaleY(1)', transformOrigin: '50% 100%', offset: 0.45 },
          { transform: 'scaleY(1)', transformOrigin: '50% 0%', offset: 0.55 },
          { transform: 'scaleY(0)', transformOrigin: '50% 0%' },
        ],
        { duration: 1100, delay: i * 45, easing: E_IO, fill: 'both' }
      )
    );
    anims.push(n.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.501 }, { opacity: 1 }], { duration: 1100 }));
    Promise.all(anims.map((a) => a.finished)).finally(() => bars.remove());
    return { anims, reveal: 520, extra: bars };
  },
};

export class Player {
  constructor({ stage, host, progress, ambient, pausedBtn, soundBtn, slides, audio, onAction, onClose }) {
    Object.assign(this, { stage, host, progress, ambient, pausedBtn, soundBtn, slides, audio, onAction, onClose });
    this.index = -1;
    this.elapsed = 0;
    this.duration = 8000;
    this.userPaused = false;
    this.holdPaused = false;
    this.current = null;
    this.tx = null;
    this.api = {
      audio,
      setDuration: (ms) => { this.elapsed = 0; this.duration = ms; },
      paused: () => this.paused,
      next: () => this.next(),
      action: (a) => this.onAction?.(a),
    };
    this.buildProgress();
    this.bind();
  }

  buildProgress() {
    this.progress.innerHTML = this.slides.map(() => '<div class="seg"><i></i></div>').join('');
    this.segs = [...this.progress.querySelectorAll('.seg i')];
  }

  start(i = 0) {
    this.running = true;
    this.last = performance.now();
    this.go(i, { dir: 1, x: 50, y: 50 });
    cancelAnimationFrame(this.raf);
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(100, now - this.last);
      this.last = now;
      if (!this.paused) {
        this.elapsed += dt;
        if (this.elapsed >= this.duration) this.next();
      }
      const seg = this.segs[this.index];
      if (seg) {
        const def = this.slides[this.index];
        const p = def?.last ? 1 : Number.isFinite(this.duration) ? Math.min(1, this.elapsed / this.duration) : 0;
        seg.style.setProperty('--p', p);
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  get paused() {
    return this.userPaused || this.holdPaused || document.hidden;
  }

  // Two kinds of pause: the button / space bar ("user"), which turns the button into a
  // "Paused" pill in the corner, and press-and-hold ("hold"), which tucks the chrome away
  // so you can look at the slide undisturbed.
  setPaused(kind, on) {
    this[kind] = on;
    this.stage.classList.toggle('paused', this.userPaused || this.holdPaused);
    this.stage.classList.toggle('user-paused', this.userPaused);
    this.stage.classList.toggle('holding', this.holdPaused && !this.userPaused);
    const b = this.pausedBtn;
    if (b) {
      b.classList.toggle('is-paused', this.userPaused);
      b.setAttribute('aria-label', this.userPaused ? 'Paused. Resume' : 'Pause');
      b.setAttribute('aria-pressed', String(this.userPaused));
    }
  }

  go(i, { dir = 1, x = 50, y = 50 } = {}) {
    if (i < 0 || i >= this.slides.length) return;
    if (this.userPaused) this.setPaused('userPaused', false);
    this.finishTransition();
    const def = this.slides[i];
    const old = this.current;
    const el = document.createElement('section');
    el.className = `slide s-${def.id}`;
    el.setAttribute('aria-roledescription', 'slide');
    el.setAttribute('aria-label', `${i + 1} of ${this.slides.length}`);
    const th = def.theme;
    el.style.setProperty('--bg', th.bg);
    el.style.setProperty('--fg', th.fg);
    el.style.setProperty('--ac', th.ac);
    el.style.setProperty('--ac2', th.ac2 || th.ac);
    el.innerHTML = def.html();
    this.host.appendChild(el);
    mountMascots(el);

    this.stage.style.setProperty('--chrome', th.chrome || th.fg);
    this.ambient?.style.setProperty('--amb', th.amb || th.ac);
    this.segs.forEach((s, j) => s.style.setProperty('--p', j < i ? 1 : 0));
    this.index = i;
    this.elapsed = 0;
    this.duration = def.duration;
    this.current = el;

    const type = reduceMotion() ? 'fade' : dir < 0 ? 'back' : old ? def.transition || 'fade' : 'fade';
    const { anims, reveal, extra } = (TRANSITIONS[type] || TRANSITIONS.fade)(el, old, { x, y, theme: th, host: this.host });
    const tx = { anims: anims.filter(Boolean), old, extra, done: false };
    this.tx = tx;
    Promise.all(tx.anims.map((a) => a.finished)).then(() => this.cleanup(tx), () => {});
    if (old && type !== 'fade') this.audio?.whoosh();

    clearTimeout(this.revealTimer);
    this.revealTimer = setTimeout(() => {
      el.classList.add('on');
      try { def.enter?.(el, this.api); } catch (e) { console.error(e); }
    }, reveal);

    const hint = document.getElementById('tap-hint');
    if (hint) {
      hint.querySelector('span').textContent = def.wait ? 'Pick an answer' : 'Tap to continue';
      hint.classList.toggle('show', !!def.wait || i === 0);
      clearTimeout(this.hintTimer);
      if (i === 0) this.hintTimer = setTimeout(() => hint.classList.remove('show'), 4500);
    }
    this.audio?.scene(def.id);
  }

  cleanup(tx) {
    if (tx.done) return;
    tx.done = true;
    if (tx.old) {
      tx.old.dispatchEvent(new CustomEvent('slide:leave'));
      tx.old.remove();
    }
    tx.extra?.remove();
    if (this.current) this.current.getAnimations().forEach((a) => { if (a.effect?.target === this.current) a.cancel(); });
  }

  finishTransition() {
    const tx = this.tx;
    if (!tx || tx.done) return;
    tx.anims.forEach((a) => { try { a.finish(); } catch { /* already done */ } });
    this.cleanup(tx);
    if (this.current && !this.current.classList.contains('on')) {
      clearTimeout(this.revealTimer);
      this.current.classList.add('on');
      try { this.slides[this.index].enter?.(this.current, this.api); } catch (e) { console.error(e); }
    }
  }

  next(o) {
    if (this.index < this.slides.length - 1) this.go(this.index + 1, { dir: 1, ...o });
  }

  prev() {
    if (this.index > 0) this.go(this.index - 1, { dir: -1 });
    else this.go(0, { dir: -1 });
  }

  bind() {
    this.ac = new AbortController();
    const signal = this.ac.signal;
    const st = this.stage;
    const isUi = (t) => t.closest('[data-interactive], button, a, input, label, .chrome-btns');
    st.addEventListener('pointerdown', (e) => {
      if (isUi(e.target) || e.button > 0) return;
      this.press = { t: performance.now(), x: e.clientX, y: e.clientY };
      clearTimeout(this.holdTimer);
      this.holdTimer = setTimeout(() => this.setPaused('holdPaused', true), 230);
    }, { signal });
    const release = (e) => {
      clearTimeout(this.holdTimer);
      if (!this.press) return;
      const p = this.press;
      this.press = null;
      if (this.holdPaused) { this.setPaused('holdPaused', false); return; }
      if (e.type !== 'pointerup') return;
      const r = st.getBoundingClientRect();
      const dx = e.clientX - p.x;
      const pos = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
      if (Math.abs(dx) > 50) return dx < 0 ? this.next(pos) : this.prev();
      if (pos.x < 30) this.prev();
      else if (!this.slides[this.index]?.wait) this.next(pos);
    };
    st.addEventListener('pointerup', release, { signal });
    st.addEventListener('pointercancel', release, { signal });
    st.addEventListener('pointerleave', release, { signal });
    st.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduceMotion()) {
      st.addEventListener('pointermove', (e) => {
        const r = st.getBoundingClientRect();
        st.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
        st.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
      }, { signal });
      st.addEventListener('pointerleave', () => { st.style.setProperty('--mx', 0); st.style.setProperty('--my', 0); }, { signal });
    }

    this.onKey = (e) => {
      if (!this.running || e.target.closest?.('input, textarea')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
      else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); this.setPaused('userPaused', !this.userPaused); }
      else if (e.key === 'm' || e.key === 'M') this.soundBtn?.click();
      else if (e.key === 'Escape') this.onClose?.();
    };
    document.addEventListener('keydown', this.onKey, { signal });
    this.pausedBtn?.addEventListener('click', () => this.setPaused('userPaused', !this.userPaused), { signal });
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.revealTimer);
    this.ac.abort();
    this.setPaused('userPaused', false);
    this.host.innerHTML = '';
  }
}
