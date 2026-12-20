// Renders the summary as a 1080×1920 story image you can save or share.
import { personaTheme, signatureSVG } from './slides.js';
import { mascotSVG, fmt, compact, hourLabel, toast, shorten } from './fx.js';

const W = 1080;
const H = 1920;

async function fontsReady() {
  const faces = ['800 100px "Bricolage Grotesque"', '700 100px "Bricolage Grotesque"', 'italic 400 100px "Instrument Serif"', '700 40px "JetBrains Mono"'];
  await Promise.all(faces.map((f) => document.fonts.load(f).catch(() => null)));
}

function wrap(ctx, text, max) {
  const words = String(text).split(/\s+/);
  const out = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > max && line) { out.push(line); line = w; } else line = test;
  }
  if (line) out.push(line);
  return out;
}

// Shortens text until it fits the width, ending at a whole word where it can.
function fit(ctx, text, max) {
  const s = String(text);
  if (ctx.measureText(s).width <= max) return s;
  for (let n = s.length - 1; n > 1; n--) {
    const t = shorten(s, n);
    if (ctx.measureText(t).width <= max) return t;
  }
  return '…';
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}

function loadImg(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

export async function renderCard(s) {
  await fontsReady();
  const pe = s.insights?.persona;
  const th = personaTheme(pe?.id);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  const setLS = (v) => { if ('letterSpacing' in ctx) ctx.letterSpacing = v; };

  // Background + soft orbs
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);
  const orb = (x, y, r, c, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, 'transparent');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  };

  // Inner card
  const X = 56, Y = 56, CW = W - 112, CH = H - 112;
  ctx.save();
  rr(ctx, X, Y, CW, CH, 64);
  ctx.clip();
  ctx.fillStyle = '#141210';
  ctx.fillRect(X, Y, CW, CH);
  orb(X + CW - 40, Y + 80, 520, th.bg === '#15123a' ? '#b9a6ff' : th.bg, 0.55);
  orb(X + 60, Y + CH - 520, 420, '#ff6a3d', 0.45);

  // Grain
  const n = document.createElement('canvas');
  n.width = n.height = 160;
  const nc = n.getContext('2d');
  const id = nc.createImageData(160, 160);
  for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 22; }
  nc.putImageData(id, 0, 0);
  ctx.fillStyle = ctx.createPattern(n, 'repeat');
  ctx.fillRect(X, Y, CW, CH);

  const P = X + 72;
  const cream = '#fff8ec';
  // Your signature, large and faint behind the persona.
  const accent = ['#141210', '#15123a', '#0e3b2c', '#2c0f3d', '#5b1323'].includes(th.bg) ? th.ac : th.bg;
  const sigSvg = signatureSVG(s).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" style="color:${cream};" `).replaceAll('var(--ac)', accent);
  const sig = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sigSvg));
  if (sig) { ctx.globalAlpha = 0.22; ctx.drawImage(sig, X + CW - 520, Y + 120, 640, 640); ctx.globalAlpha = 1; }
  // Header
  const m = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mascotSVG({ bob: false }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ')));
  if (m) ctx.drawImage(m, P - 6, Y + 70, 104, 104);
  ctx.fillStyle = cream;
  ctx.font = '700 30px "JetBrains Mono", monospace';
  setLS('5px');
  ctx.fillText(`CLAUDE WRAPPED ${s.year}`, P + 118, Y + 134);
  if (s.insights?.signature) {
    ctx.globalAlpha = 0.5;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`NO. ${s.insights.signature.id}`, P + 118, Y + 172);
    ctx.globalAlpha = 1;
  }
  setLS('0px');

  // Persona
  let y = Y + 330;
  ctx.font = 'italic 400 60px "Instrument Serif", serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText(s.user?.name ? `${s.user.name} is` : "I'm", P, y);
  ctx.globalAlpha = 1;
  ctx.font = '800 132px "Bricolage Grotesque", sans-serif';
  if ('fontStretch' in ctx) ctx.fontStretch = 'semi-condensed';
  setLS('-5px');
  const pl = wrap(ctx, pe?.name || 'One of a kind', CW - 150);
  y += 128;
  for (const l of pl.slice(0, 3)) { ctx.fillText(l, P, y); y += 118; }
  setLS('0px');
  if (pe?.rising) {
    ctx.font = 'italic 400 50px "Instrument Serif", serif';
    ctx.globalAlpha = 0.75;
    ctx.fillText(`${pe.rising} rising`, P, y - 40);
    ctx.globalAlpha = 1;
    y += 30;
  }

  // Columns
  y += 60;
  const code = s.sources.code && s.projects.length;
  const left = code ? s.projects.map((p) => p.name) : s.chats.map((c) => c.title);
  const right = s.genres.map((g) => g.name);
  const col = (title, items, x) => {
    ctx.font = '700 26px "JetBrains Mono", monospace';
    setLS('4px');
    ctx.globalAlpha = 0.6;
    ctx.fillText(title.toUpperCase(), x, y);
    ctx.globalAlpha = 1;
    setLS('-1px');
    items.slice(0, 5).forEach((t, i) => {
      const yy = y + 66 + i * 62;
      ctx.font = '600 30px "JetBrains Mono", monospace';
      ctx.globalAlpha = 0.5;
      ctx.fillText(String(i + 1), x, yy);
      ctx.globalAlpha = 1;
      ctx.font = '700 44px "Bricolage Grotesque", sans-serif';
      ctx.fillText(fit(ctx, t, (CW - 160) / 2 - 60), x + 44, yy);
    });
    setLS('0px');
  };
  col(code ? 'Top projects' : 'Top chats', left, P);
  col('Top genres', right, P + (CW - 144) / 2 + 20);

  // Stats
  y = Y + CH - 470;
  const stat4 = s.totals.linesAdded > 200 ? ['Lines of code', compact(s.totals.linesAdded).text] : ['Words from Claude', compact(s.totals.replyWords).text];
  const stats = [['Minutes', fmt(s.totals.activeMinutes)], ['Prompts', fmt(s.totals.prompts)], stat4, ['Peak hour', hourLabel(s.time.peakHour)]];
  stats.forEach(([k, v], i) => {
    const x = P + (i % 2) * ((CW - 144) / 2 + 20);
    const yy = y + Math.floor(i / 2) * 170;
    ctx.font = '700 26px "JetBrains Mono", monospace';
    setLS('4px');
    ctx.globalAlpha = 0.6;
    ctx.fillText(k.toUpperCase(), x, yy);
    ctx.globalAlpha = 1;
    setLS('-4px');
    ctx.font = '800 96px "Bricolage Grotesque", sans-serif';
    ctx.fillText(v, x, yy + 96);
    setLS('0px');
  });

  // Footer
  ctx.globalAlpha = 0.55;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  setLS('1.5px');
  ctx.fillText('GET YOURS → FIZZYXONFIRE.GITHUB.IO/CLAUDE-WRAPPED', P, Y + CH - 78);
  setLS('0px');
  ctx.globalAlpha = 1;
  ctx.restore();
  return cv;
}

const fileName = (s) => `claude-wrapped-${s.year}.png`;

export async function saveCard(s) {
  const cv = await renderCard(s);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName(s);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Saved! Go make your group chat jealous.');
}

export async function shareCard(s) {
  const cv = await renderCard(s);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const file = new File([blob], fileName(s), { type: 'image/png' });
  const text = `My ${s.year} with Claude: ${fmt(s.totals.prompts)} prompts, ${fmt(s.totals.activeMinutes)} minutes, and apparently I'm ${s.insights?.persona?.name || 'one of a kind'}. #ClaudeWrapped`;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('Image copied. Paste it anywhere!'); return; } catch { /* fall through */ }
  await saveCard(s);
}
