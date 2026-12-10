// Small helpers: formatting, escaping, text splitting, count-ups, confetti, mascot.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');

export function compact(n) {
  n = Number(n) || 0;
  const units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (const [v, u] of units) if (Math.abs(n) >= v) return { value: n / v, unit: u, text: (n / v).toFixed(n / v >= 100 ? 0 : n / v >= 10 ? 1 : 2) + u };
  return { value: n, unit: '', text: fmt(n) };
}

export const plural = (n, one, many = one + 's') => `${fmt(n)} ${Math.round(n) === 1 ? one : many}`;

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function hourLabel(h) {
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

export function dateLabel(key, opts = { month: 'short', day: 'numeric' }) {
  if (!key) return '';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', opts);
}

/** Seeded PRNG so decorative randomness is stable per slide. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Splits a word into what a reader sees as single letters, so "š" or an emoji never comes apart.
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const letters = (w) => (segmenter ? [...segmenter.segment(w)].map((x) => x.segment) : [...w]);

/** Letter-by-letter reveal. Each word sits in one unbreakable box, so lines only wrap between words. */
export function chars(text, { d = 0, st = 38 } = {}) {
  let i = 0;
  const out = String(text).normalize('NFC').split(/\s+/).filter(Boolean)
    .map((w) => `<span class="cw">${letters(w).map((ch) => `<span style="--i:${i++}">${esc(ch)}</span>`).join('')}</span>`)
    .join(' ');
  return `<span class="chars" style="--d:${d};--st:${st}">${out}</span>`;
}

/** Shrinks a heading built with chars() until its widest word fits on one line. */
export function fitWords(el, { min = 7 } = {}) {
  if (!el?.parentElement) return;
  // Measure against the parent's content box: a centred heading is only as wide as its text.
  const pcs = getComputedStyle(el.parentElement);
  const avail = el.parentElement.clientWidth - parseFloat(pcs.paddingLeft) - parseFloat(pcs.paddingRight);
  const widest = Math.max(0, ...[...el.querySelectorAll('.cw')].map((w) => w.offsetWidth));
  if (!avail || widest <= avail) return;
  const stage = el.closest('.stage')?.clientWidth || avail;
  const px = parseFloat(getComputedStyle(el).fontSize) * (avail / widest) * 0.97;
  el.style.fontSize = `${Math.max(min, (px / stage) * 100).toFixed(2)}cqw`;
}

/**
 * Shortens long text without cutting a sentence in half: keeps as many whole sentences
 * as fit in `max` characters. A first sentence longer than that is still shown whole, up
 * to `hard` characters; only past that does it end at a word, with an ellipsis.
 * Pass `cut: true` when the text was already cut short, so its unfinished end is dropped.
 */
export function wholeSentences(text, { max = 180, hard = 280, cut = false } = {}) {
  const parts = String(text).split(/\n+/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const all = parts.join(' ');
  if (!cut && all.length <= max) return all;
  // A sentence ends at . ! ? or … (plus any closing quote or bracket) followed by a space,
  // so things like "v1.2" or "example.com" stay in one piece. Line breaks end one too.
  const units = parts.flatMap((p) => p.split(/(?<=[.!?…]["'”’)\]]*)\s+/));
  const partial = cut ? units.pop() : null;
  // Everything up to the last finished sentence ("MISSION:" or a title line doesn't count as one).
  const finished = (t) => t.match(/^[\s\S]*[.!?…]["'”’)\]]*(?=\s|$)/)?.[0] || '';
  let out = '';
  for (const u of units) {
    const next = out ? `${out} ${u}` : u;
    // Keep it short once there's a finished sentence; until then, allow up to `hard`.
    if (next.length > (finished(out) ? max : hard)) break;
    out = next;
  }
  return finished(out) || (units.length || !cut ? shorten(out || units[0] || all, hard) : shorten(partial, hard));
}

/** Cuts text to at most n characters at the end of a word, with an ellipsis. */
export function shorten(text, n) {
  const s = String(text).trim();
  if (s.length <= n) return s;
  const head = s.slice(0, n - 1);
  // Prefer the end of a clause, then any word boundary; hard-cut only a single giant word.
  const clause = head.search(/[,;:–—](?=[^,;:–—]*$)/);
  if (clause > n * 0.6) return `${head.slice(0, clause).trimEnd()}…`;
  const gap = head.search(/[\s_\-/](?=[^\s_\-/]*$)/);
  const end = gap > n * 0.5 ? head.slice(0, gap) : head;
  return `${end.replace(/[\s,;:.\-–—_/]+$/, '')}…`;
}

export function words(text, { d = 0, st = 70 } = {}) {
  const out = String(text).split(/(\s+)/).map((w, i) => (/^\s+$/.test(w) ? w : `<span style="--i:${i >> 1}">${esc(w)}</span>`)).join('');
  return `<span class="words" style="--d:${d};--st:${st}">${out}</span>`;
}

/** Masked line reveal: lines(["Line one", "Line two"], 200) */
export function lines(arr, d = 0, step = 90, raw = false) {
  return arr.map((l, i) => `<span class="ln"><span style="--d:${d + i * step}">${raw ? l : esc(l)}</span></span>`).join('');
}

export function countUp(el, to, { dur = 1600, delay = 0, format = fmt, from = 0 } = {}) {
  if (!el) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { el.textContent = format(to); return; }
  el.textContent = format(from);
  const start = performance.now() + delay;
  const tick = (now) => {
    if (!el.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - start) / dur));
    const e = 1 - Math.pow(1 - t, 4);
    el.textContent = format(from + (to - from) * e);
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function typewriter(el, text, { speed = 28, delay = 0 } = {}) {
  if (!el) return;
  const caret = '<span class="caret"></span>';
  el.innerHTML = caret;
  let i = 0;
  const step = () => {
    if (!el.isConnected) return;
    i = Math.min(text.length, i + 1 + (Math.random() < 0.15 ? 1 : 0));
    el.innerHTML = esc(text.slice(0, i)) + caret;
    if (i < text.length) setTimeout(step, speed + Math.random() * speed);
  };
  setTimeout(step, delay);
}

export function confetti(host, { n = 90, colors = ['#ff6a3d', '#ffd449', '#b9a6ff', '#7de2b0', '#ff74b1', '#7cc8ff'], delay = 0 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  let html = '';
  for (let i = 0; i < n; i++) {
    const c = colors[i % colors.length];
    html += `<i style="--x:${Math.random() * 100}%;--s:${1.4 + Math.random() * 2.2}cqw;--c:${c};--t:${1.8 + Math.random() * 1.8}s;--dl:${delay + Math.random() * 300}ms;--dx:${(Math.random() - 0.5) * 50}cqw;--rot:${(Math.random() - 0.5) * 1400}deg"></i>`;
  }
  box.innerHTML = html;
  host.appendChild(box);
  setTimeout(() => box.remove(), 4800 + delay);
}

export const sparkleSVG = '<svg viewBox="0 0 24 24"><path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" fill="currentColor"/></svg>';

export function sparkles(n, seed, area = [0, 0, 100, 100]) {
  const r = rng(seed);
  let html = '';
  for (let i = 0; i < n; i++) {
    const x = area[0] + r() * (area[2] - area[0]);
    const y = area[1] + r() * (area[3] - area[1]);
    html += `<span class="sparkle" style="left:${x}%;top:${y}%;animation-delay:${(r() * 2.4).toFixed(2)}s;width:${3 + r() * 4}cqw;height:${3 + r() * 4}cqw">${sparkleSVG}</span>`;
  }
  return html;
}

export function ringText(text) {
  const id = 'rp' + Math.random().toString(36).slice(2, 8);
  return `<svg class="ring-text" viewBox="0 0 100 100" aria-hidden="true"><defs><path id="${id}" d="M50,50 m-40,0 a40,40 0 1,1 80,0 a40,40 0 1,1 -80,0"/></defs><text><textPath href="#${id}">${esc(text)}</textPath></text></svg>`;
}

/** The mascot: a little chat bubble that got gift-wrapped. Original artwork. */
export function mascotSVG({ body = '#ff6a3d', bow = '#ffd449', ink = '#141210', bob = true } = {}) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g class="${bob ? 'm-bob' : ''}">
    <path d="M50 22C40 6 20 8 27 21c4 7 16 5 23 1z" fill="${bow}" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M50 22C60 6 80 8 73 21c-4 7-16 5-23 1z" fill="${bow}" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M23 24h54a15 15 0 0 1 15 15v24a15 15 0 0 1-15 15H46L29 92l3-14h-9A15 15 0 0 1 8 63V39a15 15 0 0 1 15-15z" fill="${body}" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M23 24h54a15 15 0 0 1 15 15v3H8v-3a15 15 0 0 1 15-15z" fill="#fff" opacity=".16"/>
    <circle cx="50" cy="22.5" r="5" fill="${bow}" stroke="${ink}" stroke-width="3.2"/>
    <ellipse class="m-eye" cx="36" cy="49" rx="4.4" ry="6.4" fill="${ink}"/>
    <ellipse class="m-eye" cx="64" cy="49" rx="4.4" ry="6.4" fill="${ink}"/>
    <circle cx="37.6" cy="46.6" r="1.5" fill="#fff"/><circle cx="65.6" cy="46.6" r="1.5" fill="#fff"/>
    <ellipse cx="27" cy="60" rx="4.2" ry="2.5" fill="#ffb199"/><ellipse cx="73" cy="60" rx="4.2" ry="2.5" fill="#ffb199"/>
    <path d="M44 60q6 6.5 12 0" stroke="${ink}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  </g></svg>`;
}

export function mountMascots(root = document) {
  root.querySelectorAll('[data-mascot]:not([data-done])').forEach((el) => {
    el.innerHTML = mascotSVG({ bob: el.dataset.mascot !== 'mini' });
    el.dataset.done = '1';
  });
}

export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
