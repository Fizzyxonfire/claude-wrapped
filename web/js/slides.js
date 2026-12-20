// Every story in the Wrapped. Each slide returns markup plus an optional enter()
// hook for JS-driven motion. Slides that don't fit the data return null.
import { FIRST_PROMPT_CHARS } from '../core/analyzer.js';
import { voice } from '../core/insights.js';
import { esc, fmt, compact, plural, chars, fitWords, wholeSentences, shorten, lines, countUp, typewriter, confetti, sparkles, ringText, rng, hourLabel, dateLabel, MONTHS, DAYS, mascotSVG } from './fx.js';

// "an 8-chapter", "an 11-chapter", "a 12-chapter"
const anFor = (n) => { const d = String(Math.round(n)); return d[0] === '8' || (d.length % 3 === 2 && /^1[18]/.test(d)) ? 'An' : 'A'; };

const C = {
  ink: '#141210', cream: '#fff8ec', paper: '#f5efe4', coral: '#ff6a3d', butter: '#ffd449', lilac: '#b9a6ff', mint: '#7de2b0',
  sky: '#7cc8ff', pink: '#ff74b1', lime: '#d8f55c', night: '#15123a', forest: '#0e3b2c', plum: '#2c0f3d', wine: '#5b1323', blush: '#ffe1ec',
};
export const GENRE_COLORS = {
  web: C.sky, code: C.coral, games: C.lime, ai: C.lilac, writing: C.butter, learning: C.mint, media: C.pink, design: '#ff9e6d',
  business: '#ffc14d', data: '#8fd0ff', hardware: '#c8f06a', life: '#ffb4d0', other: '#d9d0c3',
};
const PERSONA_THEME = {
  owl: { bg: C.night, fg: C.cream, ac: C.lilac, ac2: C.butter },
  early: { bg: C.paper, fg: C.ink, ac: C.coral, ac2: C.butter },
  weekend: { bg: C.lilac, fg: C.ink, ac: C.cream, ac2: C.coral },
  monk: { bg: C.forest, fg: C.cream, ac: C.mint, ac2: C.butter },
  editor: { bg: C.wine, fg: C.cream, ac: C.pink, ac2: C.butter },
  ringleader: { bg: C.plum, fg: C.cream, ac: C.pink, ac2: C.lime },
  polymath: { bg: C.ink, fg: C.cream, ac: C.butter, ac2: C.lilac },
  diplomat: { bg: C.pink, fg: C.ink, ac: C.cream, ac2: C.butter },
  speedrunner: { bg: C.lime, fg: C.ink, ac: C.coral, ac2: C.ink },
  architect: { bg: C.sky, fg: C.ink, ac: C.cream, ac2: C.coral },
  chaos: { bg: C.coral, fg: C.ink, ac: C.butter, ac2: C.cream },
  curious: { bg: C.butter, fg: C.ink, ac: C.coral, ac2: C.lilac },
  builder: { bg: C.mint, fg: C.ink, ac: C.forest, ac2: C.coral },
};
export const personaTheme = (id) => PERSONA_THEME[id] || PERSONA_THEME.builder;

const theme = (bg, fg, ac, ac2, extra = {}) => ({ bg, fg, ac, ac2, chrome: fg, amb: extra.amb || (bg.startsWith('#') ? bg : ac), ...extra });
const trunc = shorten;
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];

export function buildSlides(s, opts = {}) {
  const name = s.user?.name || null;
  const y = s.year;
  const t = s.totals;
  const ins = s.insights;
  const code = s.sources.code;
  const list = [];
  // The self-check (core/check.js) lists slides whose numbers are missing or can't be trusted.
  const skip = new Set(s.checks?.hide || []);
  const add = (slide) => slide && !skip.has(slide.id) && list.push(slide);
  const v = voice(s);
  const dayDate = (i) => { const [sy, sm, sd] = s.time.heat.start.split('-').map(Number); return new Date(sy, sm - 1, sd + i); };
  const longDate = (d) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  // 1 ─ Hello ───────────────────────────────────────────────────────────────
  add({
    id: 'hello', duration: 6500, transition: 'iris',
    theme: theme(C.ink, C.cream, C.coral, C.butter, { amb: C.coral }),
    html: () => `
      <div class="slide-bg"><div class="hello-sig">${signatureSVG(s)}</div><div class="halo"></div>${ringText(`CLAUDE WRAPPED • ${y} • YOUR YEAR IN PROMPTS • `)}${sparkles(7, 3, [6, 14, 94, 92])}</div>
      <div class="slide-body center s-hello">
        <div class="hello-mascot pop" style="--d:150">${mascotSVG()}</div>
        <h1 class="h-xl" style="${(name || 'you').length > 7 ? 'font-size:15cqw' : ''}">${chars(`Hey ${name || 'you'}.`, { d: 380, st: 55 })}</h1>
        <p class="lead rv" style="--d:1250">${esc(v('hello', [`${y} was a big year for the two of us.`, `We had quite the ${y}, you and me.`, `You kept me busy in ${y}. In the best way.`, `${y}: a lot happened. Most of it in a chat box.`]))}</p>
        <p class="lead serif rv" style="--d:1700;font-size:6.4cqw;margin-top:3cqw">${esc(v('hello2', ["Let's unwrap it.", 'Ready? Here we go.', 'Shall we?', 'Get comfortable. This is a good one.']))}</p>
      </div>`,
    // A long name gets a smaller heading instead of spilling off the edge.
    enter: (el) => fitWords(el.querySelector('.h-xl')),
  });

  // 2 ─ Opening line (the "intro track") ─────────────────────────────────────
  if (s.firstPrompt?.text) {
    const d = new Date(s.firstPrompt.ts);
    const when = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const at = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const h = d.getHours();
    const caption =
      d.getMonth() === 0 && d.getDate() === 1 ? "New Year's Day. Some people make resolutions. You made prompts."
      : h < 5 ? 'Kicking off the year after midnight. Iconic behaviour.'
      : d.getMonth() >= 3 ? 'Fashionably late to the year. You more than made up for it.'
      : 'And just like that, the story began.';
    // Whole sentences only: the first one or two, never a sentence cut off halfway.
    const text = wholeSentences(s.firstPrompt.text, { max: 180, hard: 280, cut: s.firstPrompt.text.length >= FIRST_PROMPT_CHARS });
    const bubbleSize = text.length > 200 ? 'font-size:3.9cqw' : text.length > 130 ? 'font-size:4.25cqw' : '';
    add({
      id: 'opening', duration: 9500, transition: 'blinds',
      theme: theme(C.butter, C.ink, C.coral, C.ink),
      html: () => `
        <div class="slide-bg"><div class="quote-mark blur-in" style="--d:100">“</div></div>
        <div class="slide-body s-opening">
          <p class="kicker rv" style="--d:200">Your opening line</p>
          <h2 class="h-lg">${lines(['It all started', `on ${when.split(',')[0]},`], 300)}</h2>
          <p class="lead rv" style="--d:700">${esc(when.split(', ')[1] || '')} at ${esc(at)}.</p>
          <div class="bubble rv" style="--d:900;${bubbleSize}"><span class="tw"></span></div>
          <div class="bubble-meta rv" style="--d:1000"><span>You → Claude</span><span>${s.firstPrompt.source === 'chat' ? 'claude.ai' : 'Claude Code'}</span></div>
          <p class="small rv" style="--d:3800;margin-top:auto;font-size:4.4cqw">${esc(caption)}</p>
        </div>`,
      enter: (el) => typewriter(el.querySelector('.tw'), text, { delay: 1500, speed: Math.max(10, Math.min(30, 2400 / text.length)) }),
    });
  }

  // 3 ─ Minutes together ─────────────────────────────────────────────────────
  {
    const mins = t.activeMinutes;
    const hours = mins / 60;
    const lotr = mins / 726;
    const cmps = [];
    cmps.push([`${fmt(hours)} h`, hours >= 48 ? `That's ${(hours / 24).toFixed(1)} full days. Don't worry, we won't tell your screen-time app.` : 'Quality time. The best kind.']);
    if (lotr >= 1) cmps.push([`${lotr.toFixed(1)}×`, 'every extended Lord of the Rings film, back to back. You chose Claude instead. Bold.']);
    else cmps.push([`${fmt(mins / 22)}`, 'sitcom episodes. Except you were the main character.']);
    if (t.sessions) cmps.push([`${fmt(mins / t.sessions)} min`, 'per session on average. Long enough to fix a bug, short enough to make two more.']);
    add({
      id: 'minutes', duration: 9000, transition: 'zoom',
      theme: theme(C.coral, C.ink, C.butter, C.cream),
      html: () => `
        <div class="slide-bg"><div class="rings">${[0, 1, 2, 3, 4].map((i) => `<i style="--i:${i}"></i>`).join('')}</div></div>
        <div class="slide-body s-minutes">
          <p class="kicker rv" style="--d:150">Time together</p>
          <p class="lead rv" style="--d:250;margin:0 0 3cqw">This year you spent</p>
          <p class="big-num pop" style="--d:400"><span class="cu">0</span></p>
          <h2 class="h-md rv" style="--d:700;margin-top:2cqw">minutes with Claude.</h2>
          <div class="cmp">${cmps.map(([b, txt], i) => `<div class="rv" style="--d:${1700 + i * 450}"><b>${esc(b)}</b><span>${esc(txt)}</span></div>`).join('')}</div>
        </div>`,
      enter: (el) => countUp(el.querySelector('.cu'), mins, { dur: 1900, delay: 350 }),
    });
  }

  // 4 ─ Prompts ──────────────────────────────────────────────────────────────
  {
    const r = rng(7);
    const drops = Array.from({ length: 16 }, () => `<i style="left:${r() * 90}%;--w:${12 + r() * 16}cqw;--t:${5 + r() * 5}s;--dl:-${r() * 8}s;--r:${(r() - 0.5) * 50}deg;--c:${pick([C.cream, C.ink, C.coral, C.butter], Math.floor(r() * 4))}"></i>`).join('');
    const after = code && t.toolCalls
      ? `Claude answered with ${fmt(t.toolCalls)} tool calls and ${fmt(t.replyWords)} words. Thorough, that one.`
      : v('replies', [`Claude replied ${fmt(t.replies)} times. It's a bit of a talker.`, `Claude wrote back ${fmt(t.replies)} times. Never once left you on read.`, `${fmt(t.replies)} replies later, it's still not tired of you.`]);
    add({
      id: 'prompts', duration: 8500, transition: 'wipe-up',
      theme: theme(C.lilac, C.ink, C.coral, C.butter),
      html: () => `
        <div class="slide-bg"><div class="rain">${drops}</div></div>
        <div class="slide-body center s-prompts">
          <div class="card-num pop" style="--d:150">
            <p class="kicker">You sent Claude</p>
            <p class="big-num"><span class="cu">0</span></p>
            <h2 class="h-md" style="margin-top:2cqw">prompts</h2>
            <p class="small" style="margin-top:3cqw">across ${plural(t.sessions, 'session')} on ${plural(t.activeDays, 'different day')}.</p>
          </div>
          <p class="lead rv" style="--d:2300;max-width:22ch">${esc(after)}</p>
        </div>`,
      enter: (el) => countUp(el.querySelector('.cu'), t.prompts, { dur: 1700, delay: 400 }),
    });
  }

  // 5 ─ Words (books) ────────────────────────────────────────────────────────
  if (t.replyWords > 500) {
    const gatsby = t.replyWords / 47094;
    const n = Math.max(1, Math.min(32, Math.round(gatsby)));
    const r = rng(11);
    const colors = [C.coral, C.lilac, C.butter, C.mint, C.sky, C.pink, C.ink];
    const books = Array.from({ length: n }, (_, i) => `<i class="book-spine drop" style="--c:${colors[i % colors.length]};--h:${22 + r() * 14}cqw;--d:${700 + i * 70};--r:${(r() - 0.5) * 40}deg"></i>`).join('');
    const line = gatsby >= 1.05 ? `That's ${gatsby.toFixed(1)} copies of <i class="serif">The Great Gatsby</i>.` : `That's ${pctOf(t.replyWords, 47094)}% of <i class="serif">The Great Gatsby</i>. A solid novella.`;
    add({
      id: 'words', duration: 9000, transition: 'slide',
      theme: theme(C.paper, C.ink, C.coral, C.lilac, { amb: C.butter }),
      html: () => `
        <div class="slide-bg"><div class="dots"></div></div>
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">The word count</p>
          <h2 class="h-lg">${lines(['Claude wrote you', `<span class="hl cu">0</span> words.`], 200, 90, true)}</h2>
          <div class="shelf">${books}</div>
          <div class="shelf-floor grow-x" style="--d:500"></div>
          <p class="lead rv" style="--d:${900 + n * 70}">${line}</p>
          <p class="small rv" style="--d:${1500 + n * 70}">You wrote ${fmt(t.promptWords)} yourself. So technically, you're co-authors.</p>
        </div>`,
      enter: (el) => countUp(el.querySelector('.cu'), t.replyWords, { dur: 1600, delay: 300 }),
    });
  }

  // 6 ─ Tokens ───────────────────────────────────────────────────────────────
  if (s.tokens?.total > 1e5) {
    const tot = compact(s.tokens.total);
    const r = rng(5);
    const stars = Array.from({ length: 40 }, () => `<i style="left:${r() * 100}%;top:${60 + r() * 60}%;--t:${5 + r() * 7}s;--dl:-${r() * 10}s"></i>`).join('');
    const rows = [];
    if (s.tokens.cacheRead) rows.push([compact(s.tokens.cacheRead).text, 'were Claude re-reading your project. It really, really wanted to get it right.']);
    if (s.tokens.output) rows.push([compact(s.tokens.output).text, 'were fresh tokens Claude wrote just for you.']);
    if (t.thinkingMinutes > 5) rows.push([`${fmt(t.thinkingMinutes)} min`, 'Claude spent thinking hard about your problems. Deep thoughts.']);
    add({
      id: 'tokens', duration: 9000, transition: 'iris',
      theme: theme(C.night, C.cream, C.lime, C.pink, { amb: '#5b4bff' }),
      html: () => `
        <div class="slide-bg s-tokens"><div class="stars">${stars}</div></div>
        <div class="slide-body s-tokens">
          <p class="kicker rv" style="--d:150">Tokens processed</p>
          <p class="big-num blur-in" style="--d:250"><span class="cu">0</span><span class="unit"> ${tot.unit}</span></p>
          <h2 class="h-md rv" style="--d:900;margin-top:3cqw">tokens flowed between you and Claude.</h2>
          <div class="cmp">${rows.map(([b, txt], i) => `<div class="rv" style="--d:${1800 + i * 450}"><b style="color:var(--ac)">${esc(b)}</b><span>${esc(txt)}</span></div>`).join('')}</div>
        </div>`,
      enter: (el) => countUp(el.querySelector('.cu'), tot.value, { dur: 2000, delay: 300, format: (v) => v.toFixed(tot.value >= 100 ? 0 : tot.value >= 10 ? 1 : 2) }),
    });
  }

  // 7 ─ Month by month (time machine) ────────────────────────────────────────
  {
    const m = s.time.months;
    const max = Math.max(...m, 1);
    const pk = s.time.peakMonth;
    const gid = s.monthGenres?.[pk];
    const gname = s.genres.find((g) => g.id === gid)?.name;
    add({
      id: 'months', duration: 9500, transition: 'blinds',
      theme: theme(C.mint, C.ink, C.coral, C.ink),
      html: () => `
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Time machine</p>
          <h2 class="h-lg">${lines(['Your year,', 'month by month.'], 200)}</h2>
          <div class="months">${m.map((v, i) => `<div class="m ${i === pk ? 'peak' : ''}"><div class="bar grow-y" style="--h:${Math.max(1.5, (v / max) * 100)}%;--d:${600 + i * 80}"></div><span class="lbl">${MONTHS[i][0]}</span></div>`).join('')}</div>
          <span class="peak-tag pop" style="--d:1800">${MONTHS[pk]}: ${plural(m[pk], 'prompt')}</span>
          <p class="lead rv" style="--d:2300">${gname ? `${MONTHS[pk]} was your <b>${esc(gname)}</b> era.` : `${MONTHS[pk]} was your month.`}</p>
          <p class="small rv" style="--d:2800">${esc(v('month', [
            `Something happened in ${MONTHS[pk]}. We don't know what. We just know you needed Claude for it.`,
            `${MONTHS[pk]} hit different. Whatever you were working on, you were working on it a lot.`,
            `If ${MONTHS[pk]} had a soundtrack, it would be your keyboard.`,
            `${MONTHS[pk]}: peak you. The rest of the year was just warming up (or cooling down).`,
          ]))}</p>
        </div>`,
    });
  }

  // 7b ─ The longest break (only if you actually took one) ───────────────────
  {
    const days = s.time.heat.days;
    let gap = null;
    let lastOn = -1;
    days.forEach((n, i) => {
      if (!n) return;
      if (lastOn >= 0 && i - lastOn - 1 > (gap?.len || 0)) gap = { len: i - lastOn - 1, from: lastOn + 1, to: i };
      lastOn = i;
    });
    if (gap && gap.len >= 10 && t.activeDays >= 8) {
      const total = days.length;
      const ticks = days.map((n) => `<i style="--o:${n ? Math.min(1, 0.35 + n / 40) : 0.08}"></i>`).join('');
      const [h1, h2] = v('gapTitle', [['The great', 'escape.'], ['You went', 'quiet.'], ['Gone, but', 'not forgotten.'], ['The', 'intermission.']]);
      add({
        id: 'gap', duration: 9000, transition: 'slide',
        theme: theme(C.night, C.cream, C.lilac, C.butter, { amb: '#3b2f8f' }),
        html: () => `
          <div class="slide-bg">${sparkles(6, 17)}</div>
          <div class="slide-body s-gap">
            <p class="kicker rv" style="--d:100">The longest break</p>
            <h2 class="h-lg">${lines([h1, h2], 200)}</h2>
            <div class="gap-line rv" style="--d:600">
              <div class="gap-ticks">${ticks}</div>
              <div class="gap-mark" style="left:${(gap.from / total) * 100}%;width:${Math.max(2, (gap.len / total) * 100)}%"><span>${plural(gap.len, 'day')}</span></div>
              <div class="gap-months">${MONTHS.map((m) => `<span>${m[0]}</span>`).join('')}</div>
            </div>
            <p class="big-num pop" style="--d:1100"><span class="cu">0</span><span class="unit"> days</span></p>
            <p class="lead rv" style="--d:1700">without a single prompt, from ${esc(longDate(dayDate(gap.from)))} to ${esc(longDate(dayDate(gap.to - 1)))}.</p>
            <p class="small rv" style="--d:2400">${esc(v('gap', [
              "Then you came back like nothing happened. Claude didn't ask questions.",
              'Vacation? A really good book? Claude was just happy to see you again.',
              'Every great series has a mid-season break. Yours had a strong return.',
              `You came back on ${longDate(dayDate(gap.to))}. Claude had kept your seat warm.`,
            ]))}</p>
          </div>`,
        enter: (el) => countUp(el.querySelector('.cu'), gap.len, { dur: 1300, delay: 1150 }),
      });
    }
  }

  // 8 ─ Clock ────────────────────────────────────────────────────────────────
  {
    const h = s.time.hours;
    const max = Math.max(...h, 1);
    const pk = s.time.peakHour;
    const copy = {
      night: "Claude doesn't sleep. Apparently, neither do you.",
      morning: 'Up with the sun and straight into the prompts. Inspiring. Slightly alarming.',
      afternoon: 'Peak productivity, right after lunch. Textbook.',
      evening: 'Evenings are for winding down. You wound up.',
    }[s.time.daypart];
    const dayQuip = [
      'Sunday: a day of rest. Not for you.', 'Mondays, but make them productive.', 'Tuesday: the most underrated day of the week.',
      'Wednesday: hump day, prompt day.', "Thursday: basically the weekend, so why not ship?", "Friday. TGIF: Thank God It's Fixed.", 'Saturday. Touch grass? Maybe later.',
    ][s.time.peakWeekday];
    const bars = h.map((v, i) => {
      const a = ((i * 15 - 90) * Math.PI) / 180;
      const r0 = 23, r1 = 23 + 3 + (v / max) * 21;
      return `<line class="b" pathLength="1" style="--i:${i}" x1="${50 + Math.cos(a) * r0}" y1="${50 + Math.sin(a) * r0}" x2="${50 + Math.cos(a) * r1}" y2="${50 + Math.sin(a) * r1}" stroke="${i === pk ? 'var(--ac)' : 'currentColor'}" stroke-width="${i === pk ? 3.6 : 2.6}" stroke-linecap="round" opacity="${i === pk ? 1 : 0.35 + (v / max) * 0.5}"/>`;
    }).join('');
    const nums = [0, 6, 12, 18].map((i) => { const a = ((i * 15 - 90) * Math.PI) / 180; return `<text class="face-num" x="${50 + Math.cos(a) * 17}" y="${50 + Math.sin(a) * 17 + 1.2}" text-anchor="middle">${i}</text>`; }).join('');
    add({
      id: 'clock', duration: 9500, transition: 'flip',
      theme: theme('#0e0c24', C.cream, C.butter, C.pink, { amb: '#3b2f8f' }),
      html: () => `
        <div class="slide-bg">${sparkles(9, 21)}</div>
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Around the clock</p>
          <div class="clock pop" style="--d:200">
            <svg viewBox="0 0 100 100">${bars}${nums}<line class="hand" x1="50" y1="50" x2="50" y2="7" stroke="var(--ac)" stroke-width="1.4" stroke-linecap="round"/><circle cx="50" cy="50" r="2.2" fill="var(--ac)"/></svg>
            <div class="clock-center"><div style="background:#0e0c24;padding:2cqw 3cqw;border-radius:3cqw;margin-top:22cqw"><b>${hourLabel(pk)}</b><span>peak hour</span></div></div>
          </div>
          <h2 class="h-md rv" style="--d:1900;margin-top:4cqw">${esc(copy)}</h2>
          <p class="small rv" style="--d:2600">Favourite day: <b>${DAYS[s.time.peakWeekday]}</b>. ${esc(dayQuip.replace(/^[^:.]+[:.]\s*/, ''))}</p>
        </div>`,
      enter: (el) => {
        el.querySelectorAll('.b').forEach((b) => b.animate([{ strokeDasharray: '1', strokeDashoffset: 1 }, { strokeDasharray: '1', strokeDashoffset: 0 }], { duration: 700, delay: 300 + Number(b.style.getPropertyValue('--i')) * 45, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' }));
        el.querySelector('.hand')?.animate([{ transform: 'rotate(-200deg)' }, { transform: `rotate(${pk * 15}deg)` }], { duration: 2200, delay: 500, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'both' });
      },
    });
  }

  // 8b ─ Weekly rhythm ───────────────────────────────────────────────────────
  if (t.prompts >= 30) {
    const w = s.time.weekdays;
    const order = [1, 2, 3, 4, 5, 6, 0];
    const max = Math.max(...w, 1);
    const weekend = pctOf(w[0] + w[6], t.prompts);
    const [h1, h2] = weekend >= 38 ? ['Weekend', 'warrior.'] : weekend <= 12 ? ['Strictly', 'business hours.'] : w[1] === max ? ['Mondays?', 'Love them.'] : w[5] === max ? ['Fridays are', 'for shipping.'] : ['Every day', 'is a good day.'];
    const quip = weekend >= 38 ? v('wk', ['Saturdays are for side projects. Everyone knows that.', 'Other people brunch. You build.'])
      : weekend <= 12 ? v('wk', ['Weekends are sacred. Claude respects the boundary.', 'You log off on Friday and actually mean it. Teach us.'])
      : v('wk', [`Your busiest day was ${DAYS[s.time.peakWeekday]}. Claude now has a favourite day too.`, `${DAYS[s.time.peakWeekday]} was the main event. The rest were the support act.`]);
    add({
      id: 'rhythm', duration: 8500, transition: 'wipe-up',
      theme: theme(C.paper, C.ink, C.coral, C.lilac, { amb: C.butter }),
      html: () => `
        <div class="slide-body s-rhythm">
          <p class="kicker rv" style="--d:100">Your weekly rhythm</p>
          <h2 class="h-lg">${lines([h1, h2], 200)}</h2>
          <div class="week">${order.map((d, i) => `<div class="wd ${d === 0 || d === 6 ? 'we' : ''} ${w[d] === max ? 'top' : ''}"><div class="col"><i class="grow-y" style="--h:${Math.max(4, (w[d] / max) * 100)}%;--d:${600 + i * 110}"></i></div><span>${DAYS[d].slice(0, 3)}</span></div>`).join('')}</div>
          <p class="lead rv" style="--d:1700"><b class="hl">${weekend}%</b> of your prompts landed on a weekend.</p>
          <p class="small rv" style="--d:2300">${esc(quip)}</p>
        </div>`,
    });
  }

  // 9 ─ Calendar, streak and busiest day ─────────────────────────────────────
  {
    const st = s.time.streak;
    const days = s.time.heat.days;
    const nz = days.filter(Boolean).sort((a, b) => a - b);
    const q = (p) => nz[Math.floor((nz.length - 1) * p)] || 1;
    const lv = (v) => (!v ? 0 : v <= q(0.25) ? 1 : v <= q(0.5) ? 2 : v <= q(0.8) ? 3 : 4);
    const [sy, sm, sd] = s.time.heat.start.split('-').map(Number);
    const start = new Date(sy, sm - 1, sd);
    const months = Array.from({ length: 12 }, () => []);
    days.forEach((v, i) => {
      const d = new Date(start); d.setDate(d.getDate() + i);
      months[d.getMonth()].push({ v, k: i, dow: d.getDay(), key: d });
    });
    const inStreak = (d) => st.start && d >= new Date(st.start + 'T00:00') && d <= new Date(st.end + 'T00:00');
    const cal = months.map((arr, mi) => {
      const first = new Date(sy, mi, 1).getDay();
      const pad = Array.from({ length: first }, () => '<i class="pad"></i>').join('');
      return `<div class="mon"><span>${MONTHS[mi].slice(0, 3)}</span><div class="mgrid">${pad}${arr.map((c) => `<i data-l="${lv(c.v)}" class="${inStreak(c.key) ? 'streak' : ''}" style="--w:${mi * 3 + Math.floor((c.key.getDate() + first) / 7)}"></i>`).join('')}</div></div>`;
    }).join('');
    const bd = s.time.busiestDay;
    add({
      id: 'calendar', duration: 10000, transition: 'wipe-diag',
      theme: theme(C.pink, C.ink, C.butter, C.cream),
      html: () => `
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Showing up</p>
          <h2 class="h-lg">${lines(['Longest streak:', `<span style="color:var(--ac2)">${plural(st.length, 'day')}</span>`], 200, 90, true)}</h2>
          ${st.length > 1 ? `<p class="small rv" style="--d:600">${dateLabel(st.start)} → ${dateLabel(st.end)}. Claude got used to having you around.</p>` : ''}
          <div class="cal rv" style="--d:400">${cal}</div>
          <div class="stat-row">
            <div class="stat rv" style="--d:2300"><b>${fmt(bd.prompts)}</b><span>prompts on ${dateLabel(bd.date, { month: 'long', day: 'numeric' })}. Are you okay? (Asking for a friend. The friend is Claude.)</span></div>
            <div class="stat rv" style="--d:2600"><b>${fmt(t.activeDays)}</b><span>days you showed up this year. Claude noticed every one.</span></div>
          </div>
        </div>`,
    });
  }

  // 9b ─ The marathon (longest session) ──────────────────────────────────────
  if (s.longestSession && s.longestSession.minutes >= 40) {
    const ls = s.longestSession;
    const hh = Math.floor(ls.minutes / 60), mm = ls.minutes % 60;
    const frac = Math.min(1, ls.minutes / 480);
    const ticks = Array.from({ length: 60 }, (_, i) => { const a = (i * 6 - 90) * Math.PI / 180; const r0 = i % 5 ? 45.5 : 44; return `<line x1="${(50 + Math.cos(a) * r0).toFixed(2)}" y1="${(50 + Math.sin(a) * r0).toFixed(2)}" x2="${(50 + Math.cos(a) * 47.5).toFixed(2)}" y2="${(50 + Math.sin(a) * 47.5).toFixed(2)}" stroke="currentColor" stroke-width="${i % 5 ? 0.5 : 0.9}" opacity="${i % 5 ? 0.35 : 0.7}"/>`; }).join('');
    const quip = ls.minutes < 90 ? v('mara', ['Short by marathon standards. Long by meeting standards.', 'One sitting, zero distractions. Probably.'])
      : ls.minutes < 180 ? v('mara', ["That's a feature film. You were the director.", 'Long enough for two coffees and a breakthrough.'])
      : ls.minutes < 360 ? v('mara', ['Longer than most flights to Europe. Less legroom.', 'Somewhere around hour three, it all clicked. Right?'])
      : v('mara', ["That's a full workday. In one sitting. Please drink some water.", 'Legends say you are still in that session.']);
    add({
      id: 'marathon', duration: 9000, transition: 'zoom',
      theme: theme(C.ink, C.cream, C.butter, C.coral, { amb: C.butter }),
      html: () => `
        <div class="slide-bg"><div class="halo" style="top:44%"></div></div>
        <div class="slide-body center s-marathon">
          <p class="kicker rv" style="--d:100">The marathon</p>
          <h2 class="h-md rv" style="--d:200">Your longest session lasted</h2>
          <div class="watch pop" style="--d:350">
            <svg viewBox="0 0 100 100">${ticks}<circle cx="50" cy="50" r="39" fill="none" stroke="currentColor" stroke-opacity=".1" stroke-width="5"/><circle class="arc" cx="50" cy="50" r="39" fill="none" stroke="var(--ac)" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 50 50)"/></svg>
            <div class="watch-in"><b>${hh ? `${hh}<small>h</small> ` : ''}${mm}<small>m</small></b><span>one sitting</span></div>
          </div>
          <p class="lead rv" style="--d:1500">on <b>${esc(trunc(ls.title, 48))}</b>.</p>
          <p class="small rv" style="--d:2100;max-width:30ch">${plural(ls.prompts, 'prompt')}. ${esc(quip)}</p>
        </div>`,
      enter: (el) => el.querySelector('.arc')?.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 100 - frac * 100 }], { duration: 2200, delay: 600, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' }),
    });
  }

  // 10 ─ Quiz ───────────────────────────────────────────────────────────────
  if (s.genres.length >= 2) {
    const right = s.genres[0];
    const decoyPool = s.genres.slice(1, 4).concat([
      { id: 'life', name: 'Existential Jazz' }, { id: 'data', name: 'Spreadsheet Soul' }, { id: 'hardware', name: 'Solder Metal' },
      { id: 'writing', name: 'Wordsmith Wave' }, { id: 'business', name: 'Hustle Hop' },
    ]).filter((g, i, a) => g.id !== right.id && a.findIndex((x) => x.id === g.id) === i);
    const opts = [right, ...decoyPool.slice(0, 3)];
    const r = rng(t.prompts + 3);
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    add({
      id: 'quiz', duration: Infinity, wait: true, transition: 'zoom',
      theme: theme(C.butter, C.ink, C.coral, C.lilac),
      html: () => `
        <div class="slide-bg"><div class="stripes"></div></div>
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Pop quiz</p>
          <h2 class="h-lg">${lines(['Guess your', '#1 genre', 'this year.'], 200)}</h2>
          <div class="quiz-opts" data-interactive>${opts.map((g, i) => `<button type="button" class="quiz-opt rv" style="--d:${800 + i * 120}" data-id="${esc(g.id)}"><span class="letter">${'ABCD'[i]}</span>${esc(g.name)}</button>`).join('')}</div>
          <p class="quiz-verdict" aria-live="polite"></p>
        </div>`,
      enter: (el, api) => {
        const box = el.querySelector('.quiz-opts');
        box.addEventListener('click', (e) => {
          const btn = e.target.closest('.quiz-opt');
          if (!btn || box.classList.contains('quiz-done')) return;
          box.classList.add('quiz-done');
          const ok = btn.dataset.id === right.id;
          const verdict = el.querySelector('.quiz-verdict');
          if (ok) {
            btn.classList.add('right');
            verdict.textContent = pick(['Nailed it. You know yourself scarily well.', 'Correct! Self-awareness: 100%.', 'Yes! Did you peek? (We trust you.)'], t.prompts);
            confetti(el, { n: 70 });
            api.audio?.sfx('win');
          } else {
            btn.classList.add('wrong');
            box.querySelector(`[data-id="${right.id}"]`)?.classList.add('right');
            verdict.textContent = `Not quite! It was ${right.name}. Self-discovery is part of the journey.`;
            api.audio?.sfx('nope');
          }
          api.setDuration(4200);
        });
      },
    });
  }

  // 11 ─ Top genres ─────────────────────────────────────────────────────────
  if (s.genres.length) {
    const top = s.genres.slice(0, 5);
    const max = top[0].share || 1;
    add({
      id: 'genres', duration: 10500, transition: 'blinds',
      theme: theme(C.ink, C.cream, GENRE_COLORS[top[0].id] || C.coral, C.butter, { amb: GENRE_COLORS[top[0].id] }),
      html: () => `
        <div class="slide-bg"><div class="vinyl blur-in" style="--d:200"></div></div>
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Your top genres</p>
          <h2 class="h-lg">${lines(['What you were', 'into this year.'], 150)}</h2>
          <div class="genre-list">${top.map((g, i) => `
            <div class="genre slide-l" style="--d:${700 + i * 260};--c:${GENRE_COLORS[g.id] || C.coral}">
              <span class="rank">${i + 1}</span>
              <div><div class="name">${esc(g.name)}</div><div class="blurb">${esc(g.blurb)}</div></div>
              <div class="meter"><i class="grow-x" style="--w:${Math.max(4, (g.share / max) * 100)}%;--d:${900 + i * 260}"></i></div>
            </div>`).join('')}</div>
        </div>`,
    });
  }

  // 12 ─ Festival lineup ────────────────────────────────────────────────────
  {
    let head, t2, t3, t4, l3, l4;
    if (code && s.models.length) {
      head = s.models[0].name;
      t2 = s.models.slice(1, 4).map((m) => m.name);
      t3 = s.tools.slice(0, 6).map((x) => x.name);
      l3 = 'with very special guests';
      t4 = [...s.languages.slice(0, 4).map((l) => l.name), ...s.servers.slice(0, 3).map((x) => x.name)];
      l4 = 'and introducing';
    } else {
      head = s.genres[0]?.name || 'You & Claude';
      t2 = s.genres.slice(1, 4).map((g) => g.name);
      t3 = s.words.slice(0, 6).map((w) => w.word);
      l3 = 'featuring the words';
      t4 = s.chats.slice(0, 4).map((c) => trunc(c.title, 26));
      l4 = 'live sets from';
    }
    const hs = Math.min(12, 132 / Math.max(6, head.length));
    const row = (arr) => arr.map((x) => `<span>${esc(x)}</span>`).join('<span class="star">✦</span>');
    add({
      id: 'lineup', duration: 10000, transition: 'iris',
      theme: { bg: `linear-gradient(170deg, ${C.coral} 0%, ${C.pink} 55%, ${C.lilac} 100%)`, fg: C.ink, ac: C.coral, ac2: C.butter, chrome: C.ink, amb: C.pink },
      html: () => `
        <div class="slide-bg"><div class="sun"></div></div>
        <div class="slide-body s-lineup">
          <div class="poster-head pop" style="--d:150">CLAUDE<br/>FEST '${String(y).slice(2)}</div>
          <p class="poster-sub rv" style="--d:400">Jan 1 — Dec 31 · Live in your ${code ? 'terminal' : 'browser'}</p>
          <div class="poster-rule grow-x" style="--d:600"></div>
          <div class="headliner blur-in" style="--d:900;font-size:${hs}cqw">${esc(head)}</div>
          ${t2.length ? `<div class="tier t2 rv" style="--d:1500">${row(t2)}</div>` : ''}
          ${t3.length ? `<div class="tier-label rv" style="--d:2100">${l3}</div><div class="tier t3 rv" style="--d:2300">${row(t3)}</div>` : ''}
          ${t4.length ? `<div class="tier-label rv" style="--d:2800">${l4}</div><div class="tier t4 rv" style="--d:3000">${row(t4)}</div>` : ''}
        </div>`,
    });
  }

  // 13 ─ Top tools ("on repeat") ────────────────────────────────────────────
  if (s.tools.length >= 3 && t.toolCalls > 20) {
    const top = s.tools.slice(0, 5);
    const first = top[0];
    const n = fmt(first.count);
    const quip = first.server ? `${first.name}, via ${first.server}: ${n} times. You plugged Claude into the matrix.`
      : ({
        Bash: `Claude ran ${n} commands in your terminal. Your shell has seen things.`,
        PowerShell: `Claude ran ${n} PowerShell commands. Brave. Very brave.`,
        Read: `Claude read ${n} files. More than most people read in a lifetime. Of READMEs.`,
        Edit: `Claude edited your code ${n} times. It has opinions about your semicolons.`,
        Write: `Claude wrote ${n} files from scratch, like a novelist on deadline.`,
        Grep: `Claude searched your code ${n} times, like someone who lost their keys.`,
        Glob: `Claude went looking for files ${n} times. Organised chaos.`,
        WebSearch: `Claude went web surfing ${n} times. Strictly professional.`,
        Task: `Claude hired ${n} little helpers. Middle management, but make it AI.`,
        Agent: `Claude hired ${n} little helpers. Middle management, but make it AI.`,
      })[first.name] || `${first.name}: ${n} plays. A cult classic.`;
    const cols = [C.coral, C.lilac, C.butter, C.sky, C.pink];
    const cmd = s.commands[0];
    add({
      id: 'tools', duration: 9500, transition: 'slide',
      theme: theme(C.lime, C.ink, C.coral, C.ink),
      html: () => `
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">On repeat</p>
          <h2 class="h-lg">${lines(["Claude's most-", 'played tools.'], 150)}</h2>
          <div class="track-list">${top.map((x, i) => `
            <div class="track slide-r" style="--d:${600 + i * 170}">
              <span class="n">${i + 1}</span>
              <span class="art" style="--c:${cols[i]}">${esc(x.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2))}</span>
              <span class="t"><b>${esc(x.name)}${i === 0 ? '<span class="eq"><i></i><i></i><i></i><i></i></span>' : ''}</b><span>${esc(x.server || 'built-in')}</span></span>
              <span class="c">${fmt(x.count)}</span>
            </div>`).join('')}</div>
          <p class="tool-quip rv" style="--d:1800">${esc(quip)}</p>
          ${cmd ? `<p class="small rv" style="--d:2400">Favourite shell command: <b class="mono">${esc(cmd.name)}</b> (${fmt(cmd.count)}×).</p>` : ''}
        </div>`,
    });
  }

  // 14 ─ Code written ───────────────────────────────────────────────────────
  if (t.linesAdded > 200) {
    const langs = s.languages.slice(0, 5);
    const max = langs[0]?.lines || 1;
    const lc = [C.mint, C.lime, C.sky, C.butter, C.pink];
    const workdays = t.linesAdded / 50 / 8;
    const snippet = ['const year = await claude.unwrap();', 'if (bug) fix(bug); else ship();', 'git commit -m "it works, somehow"', 'def vibe_check(): return True', 'for (const p of prompts) yes(p);', '// TODO: thank Claude', 'npm run build && pray', 'while (!done) keepGoing();', 'SELECT joy FROM year WHERE fun;'].join('\n');
    add({
      id: 'code', duration: 9500, transition: 'wipe-up',
      theme: theme(C.forest, C.cream, C.mint, C.lime, { amb: '#1f8a5b' }),
      html: () => `
        <div class="slide-bg"><div class="code-rain"><div>${esc(snippet + '\n' + snippet + '\n' + snippet + '\n' + snippet)}</div><div>${esc(snippet.split('\n').reverse().join('\n').repeat(4))}</div></div></div>
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Lines of code</p>
          <p class="lead rv" style="--d:200;margin:0 0 2cqw">Claude wrote</p>
          <p class="big-num pop" style="--d:350;color:var(--ac)"><span class="cu">0</span></p>
          <h2 class="h-md rv" style="--d:700;margin-top:2cqw">lines of code for you.</h2>
          ${langs.length ? `<div class="lang-list">${langs.map((l, i) => `<div class="lang slide-l" style="--d:${1300 + i * 150}"><span>${esc(l.name)}</span><span class="meter"><i class="grow-x" style="--w:${(l.lines / max) * 100}%;--c:${lc[i]};--d:${1500 + i * 150}"></i></span><span class="v">${compact(l.lines).text}</span></div>`).join('')}</div>` : ''}
          <p class="small rv" style="--d:2600">At a respectable 50 lines an hour, that's ${fmt(workdays)} working days of typing. No snack breaks.</p>
          ${t.linesRemoved > 500 ? `<p class="small rv" style="--d:3100">And ${fmt(t.linesRemoved)} lines deleted. ${esc(v('del', ['The best code is the code you removed.', 'Marie Kondo would be proud.', 'Less is more. You proved it.']))}</p>` : ''}
        </div>`,
      enter: (el) => countUp(el.querySelector('.cu'), t.linesAdded, { dur: 1900, delay: 400 }),
    });
  }

  // 15 ─ Trading cards (top projects or chats) ──────────────────────────────
  // A little deck you can flip through: tap a card, swipe, scroll, or use the
  // arrows and dots. Left alone, it deals through #2 and #3 by itself.
  {
    const fromCode = code && s.projects.length;
    const items = fromCode ? s.projects.slice(0, 3) : s.chats.slice(0, 3);
    if (items.length) {
      const n = items.length;
      const gname = (id) => s.genres.find((g) => g.id === id)?.name || 'Experimental Noise';
      const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
      const mon = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short' });
      const span = (p) => (mon(p.first) === mon(p.last) ? `all in ${mon(p.first)}` : `${mon(p.first)} to ${mon(p.last)}`);
      // Slot 0 is the front of the deck, 1 peeks out on the right, 2 on the left.
      const SLOTS = [{ x: 0, rot: 0, z: 60 }, { x: 20, rot: 9, z: 0 }, { x: -20, rot: -9, z: -20 }];
      const DEAL = [900, 600, 300];
      const captions = items.map((p, i) => {
        const name = `<b>${esc(trunc(fromCode ? p.name : p.title, 40))}</b>`;
        if (fromCode) {
          const lead = ['was your most-played project', 'took silver', 'rounds out the podium'][i];
          return `${name} ${lead}: ${plural(p.sessions, 'session')}, ${span(p)}.`;
        }
        const lead = ['was your longest conversation', 'came second', 'takes bronze'][i];
        return `${name} ${lead}: ${plural(p.messages, 'message')} deep.`;
      });
      const card = (p, i) => {
        const L = SLOTS[i];
        const title = fromCode ? p.name : p.title;
        const color = GENRE_COLORS[p.genre] || C.coral;
        const stats = fromCode
          ? [['Prompts', fmt(p.prompts)], ['Time together', dur(p.activeMinutes)], ['Lines shipped', fmt(p.linesAdded)], ['Special move', p.topTool || '—']]
          : [['Messages', fmt(p.messages)], ['Time together', dur(p.activeMinutes)], ['Started', new Date(p.first).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })]];
        return `<div class="tcard${i ? '' : ' front'}" data-i="${i}" style="--x:${L.x}cqw;--rot:${L.rot}deg;--z:${L.z}px;--d:${DEAL[i]};--c:${color};z-index:${3 - i}">
          <div class="tcard-in">
            <div class="tcard-top"><span>#${i + 1} ${fromCode ? 'Project' : 'Chat'}</span><span>${'★'.repeat(3 - i)}${'☆'.repeat(i)}</span></div>
            <div class="tcard-art"><span class="glyph">${esc(title.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '✦')}</span>${i === 0 ? '<span class="holo"></span>' : ''}</div>
            <div class="tcard-name">${esc(trunc(title, 34))}</div>
            <div class="tcard-type">${esc(gname(p.genre))}</div>
            <div class="tcard-stats">${stats.map(([k, v]) => `<div><span>${k}</span><b>${esc(trunc(v, 20))}</b></div>`).join('')}</div>
          </div>
          ${i === 0 ? '<span class="holo"></span>' : ''}
        </div>`;
      };
      const order = [2, 1, 0].filter((i) => items[i]);
      add({
        id: 'cards', duration: n > 2 ? 12000 : 10000, transition: 'zoom',
        theme: theme(C.plum, C.cream, C.pink, C.butter, { amb: '#9b3bff' }),
        html: () => `
          <div class="slide-bg">${sparkles(8, 33)}</div>
          <div class="slide-body">
            <p class="kicker rv" style="--d:100">${fromCode ? 'Top projects' : 'Top conversations'}</p>
            <h2 class="h-lg">${lines(['Your all-star', 'trading cards.'], 150)}</h2>
            <div class="deck" data-interactive aria-label="Your top ${n}">${order.map((i) => card(items[i], i)).join('')}</div>
            ${n > 1 ? `<div class="deck-nav rv" style="--d:1500" data-interactive>
              <button class="deck-btn" type="button" data-step="-1" aria-label="Previous card"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
              <div class="deck-dots">${items.map((_, i) => `<button class="deck-dot${i ? '' : ' on'}" type="button" data-go="${i}" aria-label="Show #${i + 1}"></button>`).join('')}</div>
              <button class="deck-btn" type="button" data-step="1" aria-label="Next card"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            </div>` : ''}
            <p class="small deck-cap rv" style="--d:1800;margin-top:0" aria-live="polite">${captions[0]}</p>
          </div>`,
        enter: (el, api) => {
          const stage = el.closest('.stage');
          const deck = el.querySelector('.deck');
          const cards = [...el.querySelectorAll('.tcard')];
          const dots = [...el.querySelectorAll('.deck-dot')];
          const cap = el.querySelector('.deck-cap');
          const front = () => cards.find((c) => c.classList.contains('front'));
          let cur = 0;
          let touched = false;

          // After the deal-in animation, cards glide between slots with transitions.
          const dealt = (c) => c.classList.add('dealt');
          cards.forEach((c) => c.addEventListener('animationend', (e) => e.animationName === 'deal' && dealt(c)));
          const dealFallback = setTimeout(() => cards.forEach(dealt), 2400);

          const place = () => {
            cards.forEach((c) => {
              const slot = (Number(c.dataset.i) - cur + n) % n;
              const L = SLOTS[slot];
              c.style.setProperty('--x', `${L.x}cqw`);
              c.style.setProperty('--rot', `${L.rot}deg`);
              c.style.setProperty('--z', `${L.z}px`);
              c.style.removeProperty('--tx');
              c.style.removeProperty('--ty');
              c.classList.remove('tilting');
              c.classList.toggle('front', slot === 0);
              c.style.zIndex = 3 - slot;
            });
            dots.forEach((d, i) => d.classList.toggle('on', i === cur));
            if (cap) {
              cap.innerHTML = captions[cur];
              cap.animate([{ opacity: 0, transform: 'translateY(1.5cqw)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'ease-out' });
            }
          };
          const show = (i, byUser) => {
            const next = (i + n) % n;
            if (byUser && !touched) touched = true;
            // Give people time to look once they start flipping.
            if (byUser) api.setDuration(9000);
            if (next === cur) return;
            cur = next;
            place();
            api.audio?.sfx('pop');
          };

          // Auto-deal #2 and #3 for anyone just watching (respects pause).
          const plan = n > 2 ? [[3400, 1], [6200, 2], [9000, 0]] : n > 1 ? [[3600, 1], [7000, 0]] : [];
          let t = 0;
          const tick = setInterval(() => {
            if (touched || api.paused?.()) return;
            t += 200;
            while (plan.length && t >= plan[0][0]) show(plan.shift()[1], false);
          }, 200);

          // Tap a card (front card = next one), or swipe sideways.
          let start = null;
          deck.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; });
          deck.addEventListener('pointercancel', () => { start = null; });
          deck.addEventListener('pointerup', (e) => {
            if (!start || n < 2) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            start = null;
            if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) return show(cur + (dx < 0 ? 1 : -1), true);
            const c = e.target.closest('.tcard');
            if (c) show(Number(c.dataset.i) === cur ? cur + 1 : Number(c.dataset.i), true);
          });
          el.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => show(cur + Number(b.dataset.step), true)));
          dots.forEach((d) => d.addEventListener('click', () => show(Number(d.dataset.go), true)));

          // Scroll (mouse wheel or trackpad) anywhere on the slide flips cards.
          let acc = 0;
          let lastFlip = 0;
          let lastWheel = 0;
          el.addEventListener('wheel', (e) => {
            if (n < 2) return;
            e.preventDefault();
            const now = performance.now();
            if (now - lastWheel > 250) acc = 0;
            lastWheel = now;
            acc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            if (now - lastFlip < 450 || Math.abs(acc) < 30) return;
            show(cur + (acc > 0 ? 1 : -1), true);
            acc = 0;
            lastFlip = now;
          }, { passive: false });

          // Up/down arrow keys flip cards; left/right still move between slides.
          const onKey = (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              show(cur + (e.key === 'ArrowDown' ? 1 : -1), true);
            }
          };
          document.addEventListener('keydown', onKey);

          // Holographic tilt follows the pointer on the front card.
          const move = (e) => {
            const c = front();
            if (!stage || !c?.classList.contains('dealt')) return;
            const r = stage.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width - 0.5;
            const py = (e.clientY - r.top) / r.height - 0.5;
            c.classList.add('tilting');
            c.style.setProperty('--ty', `${(px * 22).toFixed(2)}deg`);
            c.style.setProperty('--tx', `${(-py * 18).toFixed(2)}deg`);
          };
          stage?.addEventListener('pointermove', move);

          el.addEventListener('slide:leave', () => {
            clearInterval(tick);
            clearTimeout(dealFallback);
            stage?.removeEventListener('pointermove', move);
            document.removeEventListener('keydown', onKey);
          }, { once: true });
        },
      });
    }
  }

  // 16 ─ Most-sent message + top words ──────────────────────────────────────
  if (s.favorites.length || s.words.length > 4) {
    const fav = s.favorites[0];
    const quip = !fav ? '' : /^(continue|go on|keep going|next|proceed|go ahead|carry on)/.test(fav.text) ? 'The most powerful word in your vocabulary.'
      : /^(yes|yep|yeah|ok|okay|sure|do it|y)$/.test(fav.text) ? 'Agreeable. Decisive. Iconic.'
      : /fix/.test(fav.text) ? 'Short, direct, devastating.'
      : /thank/.test(fav.text) ? 'Polite to the bone.'
      : 'A catchphrase is born.';
    const words = s.words.slice(0, 11);
    const wmax = words[0]?.count || 1;
    add({
      id: 'favorites', duration: 9000, transition: 'flip',
      theme: theme(C.sky, C.ink, C.coral, C.cream),
      html: () => `
        <div class="slide-bg"><div class="blob" style="width:70cqw;height:70cqw;right:-25cqw;top:-10cqw;background:var(--ac2);opacity:.5"></div></div>
        <div class="slide-body">
          ${fav ? `
          <p class="kicker rv" style="--d:100">Your most-sent message</p>
          <p class="fav-quote blur-in" style="--d:300;${fav.text.length > 10 ? `font-size:${Math.max(9, 150 / fav.text.length)}cqw` : ''}"><span class="q">“</span>${esc(fav.text)}<span class="q">”</span></p>
          <p class="lead rv" style="--d:1000">Sent ${plural(fav.count, 'time')}. ${esc(quip)}</p>
          ${s.favorites.length > 1 ? `<div class="chips">${s.favorites.slice(1, 4).map((f, i) => `<span class="chip pop" style="--d:${1500 + i * 150}">“${esc(trunc(f.text, 22))}”<b>×${fmt(f.count)}</b></span>`).join('')}</div>` : ''}` : ''}
          ${words.length > 4 ? `
          <p class="kicker rv" style="--d:2100;margin-top:8cqw">Words you couldn't stop using</p>
          <div class="word-cloud">${words.map((w, i) => `<span class="pop" style="--d:${2300 + i * 90};--s:${4 + (w.count / wmax) * 7}cqw;--o:${0.55 + (w.count / wmax) * 0.45}">${esc(w.word)}</span>`).join('')}</div>` : ''}
        </div>`,
    });
  }

  // 17 ─ Manners ────────────────────────────────────────────────────────────
  {
    const p = s.phrases;
    const n = Math.max(1, t.prompts);
    const score = Math.min(100, Math.round(((p.please + p.thanks * 1.5) / n) * 220));
    const level = score >= 85 ? 'Royal ambassador' : score >= 60 ? 'Butler-grade' : score >= 35 ? 'Charming' : score >= 15 ? 'Civil' : 'Efficient';
    const quip = score >= 60 ? "When the robots take over, you're on the nice list."
      : p.please > 10 && p.thanks < p.please / 8 ? `${fmt(p.please)} pleases, ${fmt(p.thanks)} thank-yous. You ask nicely, then vanish. Mysterious.`
      : score >= 15 ? 'Polite, but not weird about it. The sweet spot.'
      : 'Direct. To the point. Claude respects a person who gets on with it.';
    const angle = -90 + (score / 100) * 180;
    // Only the counts you actually have: a row of zeros says nothing.
    const tiles = [[p.thanks, 'thank-yous'], [p.sorry, 'apologies to an AI'], [p.compliments, 'compliments for Claude']].filter(([v]) => v > 0);
    add({
      id: 'manners', duration: 9500, transition: 'blinds',
      theme: theme(C.blush, C.ink, C.pink, C.coral, { amb: C.pink }),
      html: () => `
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">The manners report</p>
          <h2 class="h-lg">${lines(['You said please', `<span class="hl">${fmt(p.please)}</span> ${p.please === 1 ? 'time' : 'times'}.`], 150, 90, true)}</h2>
          <div class="gauge rv" style="--d:500">
            <svg viewBox="0 0 100 55">
              <path d="M8 50a42 42 0 0 1 84 0" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="9" stroke-linecap="round"/>
              <path class="arc" d="M8 50a42 42 0 0 1 84 0" fill="none" stroke="var(--ac)" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
              <g class="needle" style="transform:rotate(-90deg)"><line x1="50" y1="50" x2="50" y2="14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="50" cy="50" r="4.2" fill="currentColor"/></g>
            </svg>
            <div class="gauge-label">${level}</div>
          </div>
          ${tiles.length ? `<div class="manners-grid" style="--cols:${tiles.length}">${tiles.map(([v, label], i) => `<div class="pop" style="--d:${1800 + i * 150}"><b>${fmt(v)}</b><span>${label}</span></div>`).join('')}</div>` : ''}
          <p class="lead rv" style="--d:2600">${esc(quip)}</p>
        </div>`,
      enter: (el) => {
        setTimeout(() => {
          const nd = el.querySelector('.needle');
          if (nd) nd.style.transform = `rotate(${angle}deg)`;
          el.querySelector('.arc')?.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 100 - score }], { duration: 2200, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
        }, 700);
      },
    });
  }

  // 18 ─ Claude's catchphrases ──────────────────────────────────────────────
  {
    const cl = s.claude;
    const ar = cl.absolutelyRight;
    const wallText = ar ? "You're absolutely right." : '— — — — —';
    const rows = [0, 1, 2, 3, 4, 5, 6].map((i) => `<div class="marquee ${i % 2 ? 'rev' : ''}" style="--dur:${16 + i * 3}s"><div>${`<span>${esc(wallText)}</span>`.repeat(6)}</div><div>${`<span>${esc(wallText)}</span>`.repeat(6)}</div></div>`).join('');
    add({
      id: 'tics', duration: 9500, transition: 'wipe-diag',
      theme: theme(C.ink, C.cream, C.coral, C.butter),
      html: () => `
        <div class="slide-bg s-tics"><div class="walls">${rows}</div></div>
        <div class="slide-body center s-tics">
          <p class="kicker rv" style="--d:100">Claude's catchphrase</p>
          ${ar ? `
            <h2 class="h-md rv" style="--d:250">Claude told you</h2>
            <p class="big-num pop" style="--d:500;color:var(--ac)"><span class="cu">0</span></p>
            <h2 class="h-md rv" style="--d:900">${ar === 1 ? 'time' : 'times'}: <span class="serif">“You're absolutely right.”</span></h2>
            <p class="lead rv" style="--d:1700">${ar === 1 ? 'Just once. And you were.' : 'Were you, though? Every single time?'}</p>`
          : `
            <h2 class="h-md rv" style="--d:250">Times Claude said <span class="serif">“You're absolutely right”</span> this year:</h2>
            <span class="zero pop" style="--d:900">0</span>
            <p class="h-md rv" style="--d:1600">Growth.</p>`}
          ${cl.emDash > 20 ? `<p class="small rv" style="--d:2500;max-width:30ch">It did use <b>${fmt(cl.emDash)}</b> em dashes, though — some habits are harder to break.</p>` : ''}
          ${cl.letMe > 20 ? `<p class="small rv" style="--d:3000;max-width:30ch">And it said “let me” ${fmt(cl.letMe)} times. Eager to help, that one.</p>` : ''}
        </div>`,
      enter: (el) => ar && countUp(el.querySelector('.cu'), ar, { dur: 1400, delay: 500 }),
    });
  }

  // 19 ─ Plot twists ────────────────────────────────────────────────────────
  {
    const p = s.phrases;
    const items = [
      [t.interrupts, 'times you stopped Claude mid-sentence'],
      [p.actually, '“actually”'],
      [p.wait, '“wait”'],
      [p.stillBroken, '“still broken” (or similar)'],
      [t.compactions, 'memory wipes (/compact)'],
      [p.no, 'prompts that started with “no”'],
      [p.spicy, 'spicy words #@!%'],
      [p.shouting, 'prompts in ALL CAPS'],
    ].filter(([v]) => v > 0).sort((a, b) => b[0] - a[0]).slice(0, 5);
    if (items.length >= 3 && items.reduce((a, [v]) => a + v, 0) >= 10) {
      const spots = [['4%', '2%', '-6deg'], ['48%', '10%', '5deg'], ['10%', '38%', '4deg'], ['52%', '46%', '-7deg'], ['22%', '72%', '-2deg']];
      const cols = [C.coral, C.lilac, C.mint, C.sky, C.pink];
      add({
        id: 'chaos', duration: 9000, transition: 'zoom',
        theme: theme(C.butter, C.ink, C.coral, C.ink),
        html: () => `
          <div class="slide-bg"><div class="dots"></div></div>
          <div class="slide-body">
            <p class="kicker rv" style="--d:100">Plot twists</p>
            <h2 class="h-lg">${lines(["It wasn't always", 'smooth sailing.'], 150)}</h2>
            <div class="stickers">${items.map(([v, label], i) => `<div class="sticker" style="--x:${spots[i][0]};--y:${spots[i][1]};--r:${spots[i][2]};--c:${cols[i]};--d:${700 + i * 280}"><b>${fmt(v)}</b><span>${esc(label)}</span></div>`).join('')}</div>
            <p class="small rv" style="--d:2600;margin-top:0">${t.interrupts ? `You interrupted Claude ${plural(t.interrupts, 'time')}. Usually right before it did something brilliant. Probably.` : 'Every great story needs a few plot twists.'}</p>
          </div>`,
        enter: (el, api) => [0, 1, 2, 3, 4].forEach((i) => i < items.length && setTimeout(() => api.audio?.sfx('pop'), 700 + i * 280)),
      });
    }
  }

  // 20 ─ Prompting age ──────────────────────────────────────────────────────
  if (ins?.promptAge) {
    const pa = ins.promptAge;
    const digits = String(pa.age).split('');
    const reel = (dgt, i) => {
      const r = rng(pa.age * 7 + i);
      const seq = Array.from({ length: 14 }, () => Math.floor(r() * 10)).concat([Number(dgt)]);
      return `<span class="reel" data-n="${seq.length - 1}">${seq.map((x) => `<span>${x}</span>`).join('')}</span>`;
    };
    add({
      id: 'age', duration: 10000, transition: 'iris',
      theme: theme(C.lilac, C.ink, C.coral, C.butter),
      html: () => `
        <div class="slide-bg"><div class="blob" style="width:80cqw;height:80cqw;left:-30cqw;bottom:-20cqw;background:var(--ac2);opacity:.45"></div></div>
        <div class="slide-body center">
          <p class="kicker rv" style="--d:100">Prompting age</p>
          <h2 class="h-md rv" style="--d:200;max-width:16ch">Based on how you write, your prompting age is…</h2>
          <div class="age-num">${digits.map(reel).join('')}</div>
          <p class="h-md age-label rv" style="--d:2300;color:var(--ac)">${esc(pa.label)}</p>
          <div class="reasons">${pa.reasons.map((r, i) => `<div class="rv" style="--d:${2900 + i * 350}">${esc(r.text)}</div>`).join('')}</div>
        </div>`,
      enter: (el, api) => {
        el.querySelectorAll('.reel').forEach((rl, i) => {
          const n = Number(rl.dataset.n);
          rl.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${(n / (n + 1)) * 100}%)` }], { duration: 1700 + i * 350, delay: 500, easing: 'cubic-bezier(.2,.8,.2,1.05)', fill: 'both' });
        });
        setTimeout(() => api.audio?.sfx('ding'), 2300);
      },
    });
  }

  // 21 ─ Your place (postcard) ──────────────────────────────────────────────
  if (ins?.place) {
    const pl = ins.place;
    const night = pl.sky === 'night' || pl.sky === 'evening';
    add({
      id: 'place', duration: 9500, transition: 'slide',
      theme: night ? theme('#1b1540', C.cream, C.coral, C.butter, { amb: '#6b3bd6' }) : theme('#ffe8c9', C.ink, C.coral, C.sky, { amb: C.butter }),
      html: () => `
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Your Claude place</p>
          <h2 class="h-lg">${lines(['Your prompts', 'feel like…'], 150)}</h2>
          <div class="postcard drop" style="--d:600;--r:-25deg">
            <div class="pc-art">${sceneSVG(pl, s.totals.prompts)}<div class="pc-greet"><small>Greetings from</small><b>${esc(pl.city)}</b></div></div>
            <div class="pc-foot"><div><b>${esc(pl.scene)}</b><i>${esc(pl.vibe)}</i></div><div class="stamp">${y}<br/>✦</div></div>
            <div class="postmark">CLAUDE<br/>POST<br/>${y}</div>
          </div>
        </div>`,
    });
  }

  // 22 ─ Your year as a book ────────────────────────────────────────────────
  if (ins?.book) {
    const b = ins.book;
    add({
      id: 'book', duration: 9500, transition: 'flip',
      theme: theme(C.wine, C.cream, C.butter, C.pink, { amb: '#b3243f' }),
      html: () => `
        <div class="slide-bg">${sparkles(6, 44)}</div>
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Your year as a book</p>
          <h2 class="h-md rv" style="--d:200">If your ${y} were a novel, it would be called…</h2>
          <div class="book-wrap"><div class="book3d" style="animation-delay:.4s,2s">
            <div class="back"></div><div class="spine3d"></div><div class="pages"></div>
            <div class="cover"><span class="c-kick">${anFor(b.chapters)} ${fmt(b.chapters)}-chapter saga</span><span class="c-title">${esc(b.title)}</span><span class="c-orn">✦</span><span class="c-author">${esc(name || 'You')} &amp; Claude</span></div>
          </div></div>
          <div class="book-meta">
            <p class="lead rv" style="--d:1700;margin-top:0">${esc(b.tagline)}.</p>
            <p class="small rv" style="--d:2000;margin-top:1cqw">Shelved under: ${esc(b.genre)}</p>
            <p class="review rv" style="--d:2600">★★★★★ ${esc(b.review)}</p>
          </div>
        </div>`,
    });
  }

  // 22b ─ The latest line (the bookend to the opening line) ───────────────────
  if (s.lastPrompt?.text && s.lastPrompt.ts !== s.firstPrompt?.ts) {
    const d = new Date(s.lastPrompt.ts);
    const text = wholeSentences(s.lastPrompt.text, { max: 160, hard: 240, cut: s.lastPrompt.text.length >= FIRST_PROMPT_CHARS });
    const soFar = y === new Date().getFullYear();
    add({
      id: 'latest', duration: 8500, transition: 'blinds',
      theme: theme(C.cream, C.ink, C.coral, C.lilac, { amb: C.butter }),
      html: () => `
        <div class="slide-bg"><div class="quote-mark blur-in" style="--d:100">”</div></div>
        <div class="slide-body s-opening s-latest">
          <p class="kicker rv" style="--d:200">${soFar ? 'The latest chapter' : 'The last line'}</p>
          <h2 class="h-lg">${lines(soFar ? ['And the most', 'recent line…'] : ['And the', 'final word…'], 300)}</h2>
          <p class="lead rv" style="--d:700">${esc(d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}.</p>
          <div class="bubble rv" style="--d:900;${text.length > 130 ? 'font-size:4.25cqw' : ''}"><span class="tw"></span></div>
          <div class="bubble-meta rv" style="--d:1000"><span>You → Claude</span><span>${s.lastPrompt.source === 'chat' ? 'claude.ai' : 'Claude Code'}</span></div>
          <p class="lead serif rv" style="--d:3400;margin-top:auto;font-size:6cqw">${esc(soFar ? v('latest', ['To be continued…', 'The story is still being written.', "Whatever's next, Claude's ready."]) : v('latest', ['The end. (Of this volume.)', 'Fin.', 'Roll credits.']))}</p>
        </div>`,
      enter: (el) => typewriter(el.querySelector('.tw'), text, { delay: 1300, speed: Math.max(10, Math.min(30, 2000 / text.length)) }),
    });
  }

  // 23 ─ Persona reveal ─────────────────────────────────────────────────────
  if (ins?.persona) {
    const pe = ins.persona;
    const th = personaTheme(pe.id);
    const nightShare = pctOf([22, 23, 0, 1, 2, 3, 4].reduce((a, i) => a + s.time.hours[i], 0), t.prompts);
    const signature = {
      owl: `${nightShare}% after 10 PM`, diplomat: `please ×${fmt(s.phrases.please)}`, speedrunner: `${pctOf(s.style.short6, t.prompts)}% of prompts ≤ 6 words`,
      architect: `~${t.medianPromptWords} words a prompt`, chaos: `“actually” ×${fmt(s.phrases.actually)}`, curious: `${fmt(s.phrases.questions)} question marks`,
      builder: `${compact(t.linesAdded).text} lines shipped`,
      early: `${pctOf([5, 6, 7, 8, 9].reduce((a, i) => a + s.time.hours[i], 0), t.prompts)}% before 10 AM`,
      weekend: `${pctOf(s.time.weekdays[0] + s.time.weekdays[6], t.prompts)}% on weekends`,
      monk: `~${fmt(t.activeMinutes / Math.max(1, t.sessions))} min a session`,
      editor: `${compact(t.linesRemoved).text} lines deleted`,
      ringleader: `${fmt(t.agents)} sub-agents sent`,
      polymath: `${s.genres.filter((g) => g.share >= 0.08).length} genres in rotation`,
    }[pe.id];
    const traits = [`Peak: ${hourLabel(s.time.peakHour)}`, s.genres[0]?.name, signature].filter(Boolean);
    const pre = v('pre', ['After all that, we know exactly who you are.', "We've seen the data. We know who you are.", 'One last thing. The big reveal.']).split(' ');
    add({
      id: 'persona', duration: 12000, transition: 'zoom',
      theme: { ...th, chrome: th.fg, amb: th.bg },
      html: () => `
        <div class="slide-bg"><div class="rays"></div>${sparkles(8, 55)}</div>
        <div class="pre"><h2 class="h-lg">${pre.map((w, i) => `<span style="--i:${i}">${esc(w)}</span>`).join(' ')}</h2></div>
        <div class="flashbang"></div>
        <div class="slide-body center s-persona">
          <p class="kicker rv" style="--d:2900">Your Claude persona</p>
          <div class="sigil pop" style="--d:3000">${sigilSVG(pe.sigil)}</div>
          <h2 class="persona-name">${lines(pe.name.split(' ').reduce((acc, w) => { const last = acc[acc.length - 1]; if (last && (last + ' ' + w).length <= 11) acc[acc.length - 1] = last + ' ' + w; else acc.push(w); return acc; }, []), 3200, 110)}</h2>
          <p class="persona-line rv" style="--d:3900">${esc(pe.line)}</p>
          ${pe.rising ? `<p class="rising rv" style="--d:4300"><span>Rising</span>${esc(pe.rising)}</p>` : ''}
          <div class="traits">${traits.map((x, i) => `<span class="pop" style="--d:${4700 + i * 160}">${esc(x)}</span>`).join('')}</div>
        </div>`,
      enter: (el, api) => {
        setTimeout(() => { if (el.isConnected) { confetti(el, { n: 110 }); api.audio?.sfx('reveal'); } }, 2950);
      },
    });
  }

  // 23b ─ Your signature ─────────────────────────────────────────────────────
  if (ins?.signature) {
    const th = personaTheme(ins.persona?.id);
    const dark = [C.night, C.forest, C.plum, C.wine, C.ink].includes(th.bg);
    add({
      id: 'signature', duration: 9500, transition: 'iris',
      theme: theme(C.ink, C.cream, dark ? th.ac : th.bg, C.butter, { amb: dark ? th.ac : th.bg }),
      html: () => `
        <div class="slide-bg"><div class="halo" style="top:47%"></div></div>
        <div class="slide-body center s-signature">
          <p class="kicker rv" style="--d:100">Your signature</p>
          <h2 class="h-lg">${lines(v('sig', [['No one else', 'had this year.'], ['One of one.', 'Literally.'], ['This is', 'your year, drawn.']]), 200)}</h2>
          <div class="sig-big">${signatureSVG(s, { animate: true })}</div>
          <p class="sig-id rv" style="--d:2600">No. ${esc(ins.signature.id)}</p>
          <p class="small rv" style="--d:3000">24 petals for your hours · 12 arcs for your months · a dot for every day of ${y}.</p>
        </div>`,
    });
  }

  // 24 ─ Receipt ────────────────────────────────────────────────────────────
  {
    const rows = [
      ['Prompts', fmt(t.prompts)],
      ['Minutes together', fmt(t.activeMinutes)],
      ['Sessions', fmt(t.sessions)],
      t.toolCalls ? ['Tool calls', fmt(t.toolCalls)] : null,
      t.linesAdded ? ['Lines of code', fmt(t.linesAdded)] : null,
      s.tokens?.total ? ['Tokens', compact(s.tokens.total).text] : null,
      ['Words from Claude', fmt(t.replyWords)],
      ['"Please"', fmt(s.phrases.please)],
      s.claude.emDash ? ['Em dashes (Claude)', fmt(s.claude.emDash)] : null,
      t.images + t.attachments ? ['Screenshots & files', fmt(t.images + t.attachments)] : null,
      ['Longest streak', plural(s.time.streak.length, 'day')],
    ].filter(Boolean);
    const dots = (k, v) => `<div class="row"><span>${esc(k.toUpperCase())} ${'.'.repeat(40)}</span><span>${esc(v)}</span></div>`;
    add({
      id: 'receipt', duration: 10000, transition: 'wipe-up',
      theme: theme(C.coral, C.ink, C.cream, C.butter),
      html: () => `
        <div class="slide-bg"><div class="stripes" style="--ac:${C.cream}"></div></div>
        <div class="slide-body">
          <p class="kicker rv" style="--d:100">Itemised</p>
          <h2 class="h-lg rv" style="--d:150">Your receipt.</h2>
          <div class="printer">
            <div class="printer-slot"></div>
            <div class="receipt-clip"><div class="receipt">
              <h4>CLAUDE WRAPPED ${y}</h4>
              <div class="ctr">ORDER #${y}-${fmt(t.prompts).replace(/,/g, '')}<br/>${esc((name || 'VALUED HUMAN').toUpperCase())}</div>
              <hr/>
              ${rows.map(([k, v]) => dots(k, v)).join('')}
              <hr/>
              <div class="row"><span>TOP GENRE</span><span>${esc(trunc(s.genres[0]?.name || '—', 22))}</span></div>
              <div class="row total"><span>TOTAL</span><span>${esc(v('total', ['1 LEGENDARY YEAR', '1 YEAR, NO NOTES', 'PRICELESS', '1 VERY GOOD YEAR']))}</span></div>
              <hr/>
              <div class="ctr">${esc(v('foot', ['THANK YOU FOR PROMPTING', 'COME BACK SOON', 'KEEP THE CHANGE (LOG)']))}<br/>NO REFUNDS ON BUGS</div>${ins?.signature ? `<div class="ctr">SIG ${esc(ins.signature.id)}</div>` : ''}
              <div class="barcode"></div>
            </div></div>
          </div>
        </div>`,
      enter: (el, api) => api.audio?.sfx('print'),
    });
  }

  // 25 ─ Summary card ───────────────────────────────────────────────────────
  {
    const pe = ins?.persona;
    const th = personaTheme(pe?.id);
    const leftTitle = code && s.projects.length ? 'Top projects' : 'Top chats';
    const leftList = code && s.projects.length ? s.projects.map((p) => p.name) : s.chats.map((c) => c.title);
    const stat4 = t.linesAdded > 200 ? ['Lines of code', compact(t.linesAdded).text] : ['Words from Claude', compact(t.replyWords).text];
    add({
      id: 'summary', duration: Infinity, last: true, transition: 'iris',
      theme: { bg: th.bg, fg: th.fg, ac: th.ac, ac2: th.ac2, chrome: th.fg, amb: th.bg },
      html: () => `
        <div class="slide-bg">${sparkles(5, 66)}</div>
        <div class="slide-body s-summary">
          <div class="sum-card pop" style="--d:100">
            <div class="sc-bg"><i style="width:60cqw;height:60cqw;right:-20cqw;top:-20cqw;background:${th.bg === C.night ? C.lilac : th.bg}"></i><i style="width:40cqw;height:40cqw;left:-14cqw;bottom:10cqw;background:${C.coral}"></i></div>
            <div class="sum-head"><span data-mascot="mini">${mascotSVG({ bob: false })}</span>Claude Wrapped ${y}${ins?.signature ? `<span class="sum-no">No. ${esc(ins.signature.id)}</span>` : ''}</div>
            <div class="sum-sig" aria-hidden="true">${signatureSVG(s)}</div>
            <div class="sum-persona"><small>${esc(name ? `${name} is` : "I'm")}</small>${esc(pe?.name || 'One of a kind')}${pe?.rising ? `<em>${esc(pe.rising)} rising</em>` : ''}</div>
            <div class="sum-cols">
              <div><h5>${leftTitle}</h5><ol>${leftList.slice(0, 5).map((x) => `<li>${esc(trunc(x, 19))}</li>`).join('')}</ol></div>
              <div><h5>Top genres</h5><ol>${s.genres.slice(0, 5).map((g) => `<li>${esc(g.name)}</li>`).join('')}</ol></div>
            </div>
            <div class="sum-stats">
              <div><span>Minutes</span><b>${fmt(t.activeMinutes)}</b></div>
              <div><span>Prompts</span><b>${fmt(t.prompts)}</b></div>
              <div><span>${stat4[0]}</span><b>${stat4[1]}</b></div>
              <div><span>Peak hour</span><b>${hourLabel(s.time.peakHour)}</b></div>
            </div>
          </div>
          <div class="sum-actions rv" style="--d:700" data-interactive>
            <button type="button" class="primary" data-act="save"><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 17v3h16v-3" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Save image</button>
            <button type="button" data-act="share"><svg viewBox="0 0 24 24"><path d="M12 15V3m0 0-4 4m4-4 4 4M5 12v8h14v-8" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Share</button>
            <button type="button" data-act="replay"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Replay</button>
          </div>
          <p class="sign-off rv" style="--d:1100">${esc(v('signoff', ['Thanks for a great year. Same time next year? — Claude', `Thanks for every prompt. See you in ${y + 1}. — Claude`, 'It was a pleasure. Truly. — Claude', "Can't wait to see what you make next. — Claude"]))}</p>
        </div>`,
      enter: (el, api) => {
        el.querySelector('.sum-actions')?.addEventListener('click', (e) => {
          const b = e.target.closest('[data-act]');
          if (!b) return;
          api.action(b.dataset.act);
        });
      },
    });
  }

  return list;
}

/* ── Illustrations ──────────────────────────────────────────────────────── */

function sceneSVG(pl, seed) {
  const r = rng(seed + 99);
  const skies = {
    morning: ['#ffd7a8', '#ffb38a', '#ff9a7a'],
    afternoon: ['#86cfff', '#bfe6ff', '#fff1d6'],
    evening: ['#5b3a8c', '#ff5fa2', '#ffa26b'],
    night: ['#0c0a2a', '#1f1a5c', '#3d2f8f'],
  };
  const [a, b, c] = skies[pl.sky] || skies.evening;
  const night = pl.sky === 'night';
  const dusk = pl.sky === 'evening';
  let stars = '';
  if (night || dusk) for (let i = 0; i < 40; i++) stars += `<circle cx="${r() * 200}" cy="${r() * 70}" r="${0.3 + r() * 0.8}" fill="#fff" opacity="${0.3 + r() * 0.7}"/>`;
  const orb = night
    ? '<circle cx="150" cy="30" r="13" fill="#fff6d8"/><circle cx="156" cy="26" r="12" fill="' + b + '"/>'
    : `<circle cx="${dusk ? 100 : 145}" cy="${dusk ? 78 : 32}" r="${dusk ? 30 : 16}" fill="${dusk ? '#ffd86b' : '#fff3b0'}" opacity=".95"/>`;
  let land = '';
  const ink = night ? '#0a0820' : dusk ? '#2b1640' : '#3a2a4a';
  if (pl.land === 'hills' || pl.land === 'desert') {
    const fill1 = pl.land === 'desert' ? (night ? '#3b2a3f' : '#e9a85f') : night ? '#16123d' : '#5d8f5a';
    const fill2 = pl.land === 'desert' ? (night ? '#241a33' : '#d38b45') : night ? '#0d0b2a' : '#3f6e45';
    land = `<path d="M0 88 Q40 62 80 80 T160 74 T200 82 V120 H0Z" fill="${fill1}"/><path d="M0 100 Q50 80 100 96 T200 92 V120 H0Z" fill="${fill2}"/>`;
    if (pl.land === 'desert') land += `<path d="M150 96v-20M150 76c-8-6-14-2-16 2M150 76c8-6 14-2 16 2M150 78c-6-10-12-10-14-8M150 78c6-10 12-10 14-8" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }
  if (pl.land === 'city' || pl.land === 'coast') {
    const base = pl.land === 'coast' ? 86 : 120;
    let x = -4;
    while (x < 204) {
      const w = 10 + r() * 16;
      const h = 22 + r() * (pl.land === 'coast' ? 26 : 50);
      land += `<rect x="${x}" y="${base - h}" width="${w}" height="${h + 40}" fill="${ink}"/>`;
      if (night || dusk) for (let wy = base - h + 4; wy < base - 4; wy += 6) for (let wx = x + 2.5; wx < x + w - 3; wx += 5) if (r() < 0.35) land += `<rect x="${wx}" y="${wy}" width="2.4" height="3" fill="#ffd86b" opacity=".9"/>`;
      x += w + 1;
    }
    if (pl.land === 'coast') {
      land += `<rect x="0" y="86" width="200" height="40" fill="${night ? '#120f3a' : '#3b8fd1'}"/>`;
      for (let i = 0; i < 6; i++) land += `<path d="M${-10 + i * 40} ${94 + (i % 2) * 8} q10 -4 20 0 t20 0" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" fill="none"/>`;
    }
  }
  return `<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky${seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><rect width="200" height="120" fill="url(#sky${seed})"/>${stars}${orb}${land}</svg>`;
}

// A drawing of your year that no one else gets: 24 petals for your hours of the day,
// 12 arcs for your months and a dot for every day. Shades of one colour only.
export function signatureSVG(s, { animate = false } = {}) {
  const h = s.time.hours, m = s.time.months, days = s.time.heat.days;
  const hm = Math.max(...h, 1), mm = Math.max(...m, 1);
  const nz = days.filter(Boolean).sort((a, b) => a - b);
  const q = (p) => nz[Math.floor((nz.length - 1) * p)] || 1;
  const lv = (x) => (!x ? 0.07 : x <= q(0.33) ? 0.35 : x <= q(0.66) ? 0.6 : 0.95);
  const pk = s.time.peakHour;
  const petals = h.map((x, i) => {
    const len = 8 + (x / hm) * 38;
    const wid = 2.2 + (x / hm) * 3.2;
    const cy = 100 - 14 - len / 2;
    return `<g transform="rotate(${i * 15} 100 100)"><ellipse class="sp" style="--i:${i}" cx="100" cy="${cy.toFixed(2)}" rx="${wid.toFixed(2)}" ry="${(len / 2).toFixed(2)}" fill="${i === pk ? 'var(--ac)' : 'currentColor'}" opacity="${i === pk ? 1 : (0.18 + (x / hm) * 0.6).toFixed(2)}"/></g>`;
  }).join('');
  const arc = (r, a0, a1) => {
    const p = (a) => [100 + Math.cos(((a - 90) * Math.PI) / 180) * r, 100 + Math.sin(((a - 90) * Math.PI) / 180) * r];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  };
  const months = m.map((x, i) => `<path class="sm" style="--i:${i}" d="${arc(70, i * 30 + 2.5, i * 30 + 27.5)}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="${(1.2 + (x / mm) * 4.2).toFixed(2)}" opacity="${(0.2 + (x / mm) * 0.75).toFixed(2)}"/>`).join('');
  const dots = days.map((x, i) => {
    const a = ((i / days.length) * 360 - 90) * (Math.PI / 180);
    return `<circle class="sd" style="--i:${i}" cx="${(100 + Math.cos(a) * 84).toFixed(2)}" cy="${(100 + Math.sin(a) * 84).toFixed(2)}" r="${x ? 1.15 : 0.7}" fill="currentColor" opacity="${lv(x)}"/>`;
  }).join('');
  return `<svg class="sig${animate ? ' sig-anim' : ''}" viewBox="0 0 200 200"><g class="sig-days">${dots}</g><g class="sig-months">${months}</g><g class="sig-hours">${petals}</g><circle cx="100" cy="100" r="4" fill="var(--ac)"/><circle cx="100" cy="100" r="9" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width=".8"/></svg>`;
}

function sigilSVG(type) {
  const ring = '<g class="spin"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 5"/></g><circle cx="50" cy="50" r="38" fill="var(--ac)" stroke="currentColor" stroke-width="2.4"/>';
  const g = {
    moon: '<path d="M60 26a26 26 0 1 0 14 40A22 22 0 0 1 60 26z" fill="currentColor"/><path d="M36 30l1.6 4 4 1.6-4 1.6L36 41l-1.6-3.8-4-1.6 4-1.6z" fill="currentColor"/>',
    heart: '<path d="M50 72S26 58 26 42a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 16-24 30-24 30z" fill="currentColor"/>',
    bolt: '<path d="M55 20L30 55h17l-5 25 26-37H51z" fill="currentColor"/>',
    grid: '<g stroke="currentColor" stroke-width="2"><path d="M30 34h40M30 50h40M30 66h40M34 30v40M50 30v40M66 30v40" opacity=".5"/><path d="M50 26l16 40-16-8-16 8z" fill="currentColor"/></g>',
    swirl: '<path d="M50 50m0-4a4 4 0 1 1-4 4 10 10 0 0 1 10-10 16 16 0 0 1 16 16 22 22 0 0 1-22 22 28 28 0 0 1-28-28" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
    spark: '<path d="M42 40a9 9 0 1 1 13 8c-4 2-5 4-5 8" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="67" r="4" fill="currentColor"/>',
    stack: '<g fill="currentColor"><rect x="30" y="60" width="40" height="10" rx="3"/><rect x="34" y="47" width="32" height="10" rx="3"/><rect x="38" y="34" width="24" height="10" rx="3"/><path d="M50 18l5 9H45z"/></g>',
    sun: '<g fill="currentColor"><path d="M28 62h44a22 22 0 0 0-44 0z"/><rect x="24" y="66" width="52" height="4" rx="2"/></g><g stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M50 26v6M30 34l4 4M70 34l-4 4M22 50h5M78 50h-5"/></g>',
    flag: '<g fill="currentColor"><rect x="32" y="22" width="5" height="56" rx="2.5"/><path d="M37 25c10-5 18 5 30 0v22c-12 5-20-5-30 0z"/></g>',
    hourglass: '<path d="M34 24h32M34 76h32M37 24c0 16 26 16 26 26S37 60 37 76M63 24c0 16-26 16-26 26s26 10 26 26" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><path d="M42 72c0-6 16-6 16 0z" fill="currentColor"/>',
    scissors: '<g fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"><circle cx="36" cy="66" r="8"/><circle cx="64" cy="66" r="8"/><path d="M41 60l25-36M59 60L34 24"/></g>',
    nodes: '<g stroke="currentColor" stroke-width="3.5"><path d="M50 32L30 64M50 32l20 32M30 64h40" fill="none"/></g><g fill="currentColor"><circle cx="50" cy="30" r="8"/><circle cx="30" cy="66" r="7"/><circle cx="70" cy="66" r="7"/></g>',
    prism: '<path d="M50 24L74 70H26z" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M14 52l24-2M62 46l22-8M63 52l22 0M62 58l22 8"/></g>',
  }[type] || '';
  return `<svg viewBox="0 0 100 100">${ring}${g}</svg>`;
}
