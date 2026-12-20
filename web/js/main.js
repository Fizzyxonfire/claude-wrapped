// App shell: landing → loading → gift → story player.
import { Player } from './player.js';
import { buildSlides } from './slides.js';
import { Soundtrack } from './audio.js';
import { saveCard, shareCard } from './share.js';
import { mountMascots, toast, confetti } from './fx.js';
import { kindOf } from '../core/ingest.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['landing', 'loading', 'ready', 'player'];
const audio = new Soundtrack();
let stats = null;
let player = null;

function show(name) {
  SCREENS.forEach((s) => $(s).classList.toggle('is-active', s === name));
  window.scrollTo(0, 0);
}

/* ── Landing ─────────────────────────────────────────────────────────── */

mountMascots();
const thisYear = new Date().getFullYear();
$('year-label').textContent = thisYear;


document.querySelectorAll('[data-copy]').forEach((b) =>
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.classList.add('copied');
      b.querySelector('.copy-hint').textContent = 'copied!';
      setTimeout(() => { b.classList.remove('copied'); b.querySelector('.copy-hint').textContent = 'copy'; }, 1800);
    } catch {
      toast('Copy failed. Select the text and copy it manually.');
    }
  })
);

const useful = (f, path) => {
  const p = (path || f.webkitRelativePath || f.name).replace(/\\/g, '/');
  const kind = kindOf(p);
  if (!kind) return false;
  // Inside a ~/.claude folder only the session transcripts matter.
  if (kind === 'jsonl') return /(^|\/)projects\//.test(p) || !p.includes('/');
  return true;
};

$('pick-folder').addEventListener('change', (e) => {
  const files = [...e.target.files].filter((f) => useful(f)).map((file) => ({ file, path: file.webkitRelativePath || file.name }));
  e.target.value = '';
  if (!files.length) return toast('No Claude Code sessions in there. Pick your .claude folder (or .claude/projects).', 4200);
  analyze(files);
});

$('pick-file').addEventListener('change', (e) => {
  const files = [...e.target.files].filter((f) => kindOf(f.name)).map((file) => ({ file, path: file.name }));
  e.target.value = '';
  if (!files.length) return toast('That doesn\'t look like a Claude export. Try the .zip from Settings → Privacy.', 4200);
  analyze(files);
});

// Drag & drop: files, zips, or whole folders.
let dragDepth = 0;
window.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; document.body.classList.add('dragging'); });
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); } });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0;
  document.body.classList.remove('dragging');
  if (!$('landing').classList.contains('is-active')) return;
  const files = await filesFromDrop(e.dataTransfer);
  const keep = files.filter(({ file, path }) => useful(file, path));
  if (!keep.length) return toast('Drop your claude.ai export .zip or your .claude folder.', 4000);
  analyze(keep);
});

async function filesFromDrop(dt) {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.length) return [...dt.files].map((file) => ({ file, path: file.name }));
  const out = [];
  const walk = async (entry, prefix) => {
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ file, path: prefix + entry.name });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      let batch;
      do {
        batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        for (const child of batch) await walk(child, prefix + entry.name + '/');
      } while (batch.length);
    }
  };
  for (const en of entries) await walk(en, '');
  return out;
}

$('demo-btn').addEventListener('click', startDemo);

async function startDemo() {
  show('loading');
  setQuip('Inventing a whole person for you…');
  progress(0.3);
  const { buildDemoStats } = await import('../core/demo.js');
  await new Promise((r) => setTimeout(r, 650));
  progress(1);
  stats = buildDemoStats(thisYear);
  setTimeout(() => ready('Demo mode · meet Alex'), 450);
}

/* ── Loading ─────────────────────────────────────────────────────────── */

const QUIPS = [
  'Counting every “please”…', 'Judging your 3 AM prompts (lovingly)…', 'Measuring your em-dash exposure…', 'Sorting your chats into genres…',
  'Tallying “you\'re absolutely right”…', 'Asking Claude how it feels about you…', 'Calculating your prompting age…', 'Wrapping it all up with a bow…',
];
let quipTimer;
function setQuip(text) {
  const q = $('loader-quip');
  q.textContent = text;
  q.classList.remove('swap');
  void q.offsetWidth;
  q.classList.add('swap');
}
function progress(v) {
  $('loader-bar').style.strokeDashoffset = String(327 * (1 - Math.max(0, Math.min(1, v))));
}

function analyze(files) {
  show('loading');
  progress(0);
  let qi = 0;
  setQuip(QUIPS[0]);
  clearInterval(quipTimer);
  quipTimer = setInterval(() => setQuip(QUIPS[++qi % QUIPS.length]), 1700);
  const mb = files.reduce((a, f) => a + f.file.size, 0) / 1e6;
  $('loader-meta').textContent = `${files.length} file${files.length === 1 ? '' : 's'} · ${mb.toFixed(mb < 10 ? 1 : 0)} MB · all on your device`;
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') progress(data.value);
    else if (data.type === 'done') {
      worker.terminate();
      clearInterval(quipTimer);
      progress(1);
      stats = data.stats;
      setTimeout(() => ready(stats.sources.code && stats.sources.chat ? 'Claude Code + claude.ai' : stats.sources.code ? 'From your Claude Code history' : 'From your claude.ai export'), 500);
    } else if (data.type === 'error') {
      worker.terminate();
      clearInterval(quipTimer);
      show('landing');
      toast(`Hmm: ${data.message}`, 5000);
    }
  };
  worker.onerror = (e) => {
    clearInterval(quipTimer);
    show('landing');
    toast('Something went wrong reading those files. ' + (e.message || ''), 5000);
  };
  worker.postMessage({ files });
}

/* ── Ready (gift) ────────────────────────────────────────────────────── */

function ready(eyebrow) {
  // Dev helper: ?slide=<id> jumps straight into the story at that slide.
  const jump = new URLSearchParams(location.search).get('slide');
  if (jump) {
    const i = buildSlides(stats).findIndex((s) => s.id === jump);
    if (i >= 0) return startPlayer(i);
  }
  show('ready');
  const gift = $('gift');
  gift.classList.remove('opening');
  $('ready-eyebrow').textContent = eyebrow;
  const nm = stats.user?.name;
  $('ready-title').textContent = `${nm ? nm + ', your' : 'Your'} ${stats.year} Wrapped is here.`;
  // Anything the self-check wants you to know, like months Claude Code already deleted.
  const note = $('ready-note');
  note.textContent = stats.checks?.notes?.[0] || '';
  note.hidden = !note.textContent;
}

$('gift').addEventListener('click', () => {
  const gift = $('gift');
  if (gift.classList.contains('opening')) return;
  gift.classList.add('opening');
  audio.start();
  setTimeout(() => audio.sfx('reveal'), 300);
  const host = $('ready');
  host.style.containerType = 'size';
  confetti(host, { n: 120, delay: 350 });
  setTimeout(() => startPlayer(), 1150);
});
$('ready-back').addEventListener('click', () => show('landing'));

/* ── Player ──────────────────────────────────────────────────────────── */

function startPlayer(at = 0) {
  show('player');
  player?.destroy();
  player = new Player({
    stage: $('stage'),
    host: $('slides'),
    progress: $('progress'),
    ambient: $('ambient'),
    pausedBtn: $('btn-pause'),
    soundBtn: $('btn-sound'),
    slides: buildSlides(stats),
    audio,
    onAction: async (a) => {
      try {
        if (a === 'save') await saveCard(stats);
        else if (a === 'share') await shareCard(stats);
        else if (a === 'replay') player.go(0, { dir: 1 });
      } catch (e) {
        toast('Could not create the image: ' + e.message, 4000);
      }
    },
    onClose: closePlayer,
  });
  $('chrome-year').textContent = `'${String(stats.year).slice(2)}`;
  syncSoundBtn();
  player.start(at);
}

function closePlayer() {
  player?.destroy();
  player = null;
  audio.stop();
  show('ready');
  $('gift').classList.remove('opening');
}

function syncSoundBtn() {
  const b = $('btn-sound');
  b.classList.toggle('is-muted', audio.muted);
  b.setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute');
}
$('btn-sound').addEventListener('click', () => { audio.toggleMute(); syncSoundBtn(); });
$('btn-close').addEventListener('click', closePlayer);

/* ── Boot ────────────────────────────────────────────────────────────── */

(async function boot() {
  const params = new URLSearchParams(location.search);
  if (params.has('demo')) return startDemo();
  // When launched by `npx unwrap-claude`, the CLI serves your stats here.
  try {
    const r = await fetch('__wrapped/stats.json', { cache: 'no-store' });
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
      stats = await r.json();
      if (stats?.totals) ready('Fresh from your terminal');
    }
  } catch { /* static hosting: no CLI stats, show the landing page */ }
})();
