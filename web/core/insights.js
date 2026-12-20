// The fun, derived stuff: persona, prompting age, place and your year as a book.
// Deterministic: the same stats always give the same results.

const hash = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
};
const pick = (arr, seed) => arr[hash(seed) % arr.length];
const fmt = (n) => Math.round(n).toLocaleString('en-US');

export const PERSONAS = {
  owl: {
    name: 'The 3 AM Wizard',
    line: 'Your best ideas show up after midnight. So do your worst ones. Claude was there for both.',
    sigil: 'moon',
  },
  diplomat: {
    name: 'The Velvet Diplomat',
    line: "You say please to a language model. When historians write about this era, you'll be in the nice chapter.",
    sigil: 'heart',
  },
  speedrunner: {
    name: 'The Speedrunner',
    line: '"fix." "yes." "go." You prompt like a chess grandmaster: few words, total devastation.',
    sigil: 'bolt',
  },
  architect: {
    name: 'The Grand Architect',
    line: 'Your prompts have structure, context and the occasional appendix. Claude has never felt so briefed.',
    sigil: 'grid',
  },
  chaos: {
    name: 'The Lovable Chaos Agent',
    line: '"wait." "no." "actually—" You keep Claude on its toes and, honestly? It\'s kind of thriving.',
    sigil: 'swirl',
  },
  curious: {
    name: 'The Endless Question Mark',
    line: 'Why? How? But why though? Your curiosity is a renewable energy source.',
    sigil: 'spark',
  },
  builder: {
    name: 'The Shipping Machine',
    line: "You didn't just chat. You shipped. Somewhere a deploy button is asking for a day off.",
    sigil: 'stack',
  },
  early: {
    name: 'The Sunrise Shipper',
    line: 'While the world hit snooze, you were already three prompts deep. Coffee in one hand, context in the other.',
    sigil: 'sun',
  },
  weekend: {
    name: 'The Weekend Warrior',
    line: "Monday to Friday is for other people. Saturday is when the real work happens, and you've got the commits to prove it.",
    sigil: 'flag',
  },
  monk: {
    name: 'The Deep-Focus Monk',
    line: "Your sessions don't end, they conclude. Long, quiet, unbroken stretches of actually getting somewhere.",
    sigil: 'hourglass',
  },
  editor: {
    name: 'The Ruthless Editor',
    line: 'You delete with conviction. Every line that survived your year had to earn its place.',
    sigil: 'scissors',
  },
  ringleader: {
    name: 'The Ringleader',
    line: "Why ask one Claude when you can send a whole team? You don't prompt, you conduct.",
    sigil: 'nodes',
  },
  polymath: {
    name: 'The Polymath',
    line: 'Code on Monday, cooking on Tuesday, philosophy by Thursday. Claude never knew what was coming next, and loved it.',
    sigil: 'prism',
  },
};


function persona(s) {
  const n = Math.max(1, s.totals.prompts);
  const h = s.time.hours;
  const night = [22, 23, 0, 1, 2, 3, 4].reduce((a, i) => a + h[i], 0) / n;
  const p = s.phrases;
  const learning = s.genres.find((g) => g.id === 'learning')?.share || 0;
  const w = s.time.weekdays || [];
  const weekendShare = ((w[0] || 0) + (w[6] || 0)) / n;
  const early = [5, 6, 7, 8, 9].reduce((a, i) => a + h[i], 0) / n;
  const avgSession = s.totals.activeMinutes / Math.max(1, s.totals.sessions);
  const t = s.totals;
  const spread = s.genres.filter((g) => g.share >= 0.08).length;
  const scores = {
    owl: night * 3.2,
    diplomat: ((p.please + p.thanks) / n) * 2.4,
    speedrunner: (s.style.short6 / n) * 1.45,
    architect: Math.min(s.totals.medianPromptWords / 38, 1.6),
    chaos: ((s.totals.interrupts + p.wait + p.actually + p.no + p.shouting + p.spicy + p.stillBroken) / n) * 3.2,
    curious: (p.questions / n) * 1.0 + learning * 0.9,
    builder: s.sources.code ? Math.min(s.totals.linesAdded / 60000, 1) + Math.min(s.totals.toolCalls / n / 40, 0.3) : 0,
    early: early * 3.4,
    weekend: Math.max(0, weekendShare - 2 / 7) * 5,
    monk: avgSession >= 35 && s.totals.sessions >= 5 ? Math.min(avgSession / 70, 1.5) : 0,
    editor: t.linesAdded > 2000 ? Math.min((t.linesRemoved / t.linesAdded) * 1.6, 1.6) : 0,
    ringleader: n >= 50 && (t.agents || 0) >= 20 ? Math.min(Math.max(0, (t.agents || 0) / n - 0.1) * 4, 1.4) : 0,
    polymath: spread >= 4 ? (spread - 2.5) * 0.4 : 0,
  };
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const id = ranked[0][0];
  const runnerUp = ranked[1] && ranked[1][1] > 0 ? ranked[1][0] : null;
  return { id, ...PERSONAS[id], runnerUp, rising: runnerUp ? PERSONAS[runnerUp].name : null, scores, metrics: { night, early, weekendShare, avgSession, spread } };
}

function promptAge(s) {
  const n = Math.max(1, s.totals.prompts);
  const st = s.style;
  const f = [
    ['emoji', -(st.emojiPrompts / n) * 45, `You used ${fmt(st.emoji)} emoji. Your keyboard has a whole face section and you're not afraid of it.`],
    ['slang', -Math.min((st.slang / n) * 55, 14), `"ngl", "fr", "pls": you speak fluent group chat.`],
    ['lower', -(st.lowerStart / n) * 12, `${Math.round((st.lowerStart / n) * 100)}% of your prompts start lowercase. Capital letters are more of a suggestion.`],
    ['lol', -Math.min((s.phrases.lol / n) * 40, 8), `You typed "lol" or "haha" ${fmt(s.phrases.lol)} times. To a computer. Who you made laugh, presumably.`],
    ['proper', (st.properEnd / n) * 16, `You end ${Math.round((st.properEnd / n) * 100)}% of prompts with proper punctuation. Your English teacher would be proud.`],
    ['formal', Math.min((st.formal / n) * 140, 22), `You've written "kindly" and "regards". To a chatbot. Respect.`],
    ['ellipsis', Math.min((st.ellipsis / n) * 30, 10), `You love an ellipsis... a lot... like... a lot...`],
    ['double', Math.min((st.doubleSpace / n) * 220, 18), 'Two spaces after a full stop. Typewriter energy.'],
    ['polite', Math.min(((s.phrases.please + s.phrases.thanks) / n) * 10, 7), `${fmt(s.phrases.please)} pleases and ${fmt(s.phrases.thanks)} thank-yous. Raised right.`],
    ['long', s.totals.medianPromptWords > 45 ? 6 : 0, `Your typical prompt is ${s.totals.medianPromptWords} words long. You write emails, not texts.`],
    ['short', s.totals.medianPromptWords < 8 ? -5 : 0, `Your typical prompt is ${s.totals.medianPromptWords} words. You text Claude like it's your group chat.`],
  ];
  let age = 31 + f.reduce((a, [, v]) => a + v, 0);
  age = Math.max(13, Math.min(88, Math.round(age)));
  const reasons = f
    .filter(([, v]) => Math.abs(v) >= 1.2)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 3)
    .map(([key, , text]) => ({ key, text }));
  if (!reasons.length) reasons.push({ key: 'balanced', text: 'Perfectly balanced, as all prompts should be. Not too formal, not too unhinged.' });
  const label =
    age < 18 ? 'Chronically online, in the best way'
    : age < 26 ? 'Main-character energy'
    : age < 36 ? 'Certified millennial-coded'
    : age < 50 ? 'Effortlessly Gen X'
    : age < 65 ? 'Distinguished and well-punctuated'
    : 'A wise elder of the internet';
  return { age, label, reasons };
}

const PLACES = {
  web: {
    night: { city: 'Seoul', scene: 'A neon PC bang in Hongdae, 1 AM', vibe: 'RGB keyboards, instant noodles, flexbox' },
    day: { city: 'Lisbon', scene: 'A tiled café in Alfama with very good Wi-Fi', vibe: 'pastel de nata, padding: 24px' },
    land: 'coast',
  },
  code: {
    night: { city: 'Tokyo', scene: 'A ramen counter in Shinjuku at 2 AM', vibe: 'neon, steam and one more hot fix' },
    day: { city: 'Berlin', scene: 'A converted-warehouse co-working loft in Kreuzberg', vibe: 'oat flat whites, mechanical keyboards' },
    land: 'city',
  },
  games: {
    night: { city: 'Osaka', scene: 'An arcade in Den Den Town at closing time', vibe: 'coin slots, chiptunes, one more level' },
    day: { city: 'Montréal', scene: 'A sunlit indie studio above a bagel shop', vibe: 'playtests, pixel art and sesame seeds' },
    land: 'city',
  },
  ai: {
    night: { city: 'San Francisco', scene: 'A fog-wrapped rooftop in the Mission at midnight', vibe: 'big ideas, bigger context windows' },
    day: { city: 'London', scene: 'A King\'s Cross café full of whiteboard sketches', vibe: 'agents, tea, slightly too many tabs' },
    land: 'hills',
  },
  writing: {
    night: { city: 'Paris', scene: 'A candlelit corner table in a Montmartre bistro', vibe: 'red wine, rewrites, dramatic sighs' },
    day: { city: 'Dublin', scene: 'A sunny window seat in a Georgian bookshop', vibe: 'tea, tote bags, the perfect sentence' },
    land: 'city',
  },
  learning: {
    night: { city: 'Oxford', scene: 'The last open desk in a 400-year-old library', vibe: 'lamplight, flashcards, quiet panic' },
    day: { city: 'Boston', scene: 'A sunny bench by the Charles River', vibe: 'highlighters and big brain energy' },
    land: 'coast',
  },
  media: {
    night: { city: 'Los Angeles', scene: 'An editing suite in Silver Lake at 3 AM', vibe: 'render bars, cold brew, "one more cut"' },
    day: { city: 'Barcelona', scene: 'A sun-soaked studio above a vinyl shop', vibe: 'keyframes, bass lines, tapas' },
    land: 'hills',
  },
  design: {
    night: { city: 'Milan', scene: 'A gallery after-party in Brera', vibe: 'black turtlenecks and strong opinions about kerning' },
    day: { city: 'Copenhagen', scene: 'A white studio with far too many plants', vibe: 'hygge, grids, the right shade of beige' },
    land: 'coast',
  },
  business: {
    night: { city: 'New York', scene: 'A 40th-floor office in Midtown, lights still on', vibe: 'pitch decks and takeout' },
    day: { city: 'Singapore', scene: 'A glass co-working tower overlooking Marina Bay', vibe: 'growth charts and iced kopi' },
    land: 'city',
  },
  data: {
    night: { city: 'Zürich', scene: 'An observatory above the lake, counting stars', vibe: 'precision, dashboards, Swiss calm' },
    day: { city: 'Amsterdam', scene: 'A canal-side office with a whiteboard full of charts', vibe: 'bikes, pivot tables, stroopwafels' },
    land: 'coast',
  },
  hardware: {
    night: { city: 'Shenzhen', scene: 'A component market stall at closing time', vibe: 'solder smoke and blinking LEDs' },
    day: { city: 'Helsinki', scene: 'A garage workshop with a sauna next door', vibe: 'multimeters, rye bread, mild danger' },
    land: 'hills',
  },
  life: {
    night: { city: 'Lisbon', scene: 'A rooftop in Bairro Alto, fado drifting up', vibe: 'big questions, small glasses of port' },
    day: { city: 'Kyoto', scene: 'A quiet tea house garden after rain', vibe: 'moss, matcha and gentle life advice' },
    land: 'hills',
  },
  other: {
    night: { city: 'Reykjavík', scene: 'Under the northern lights, laptop balanced on a rock', vibe: 'genre-less, timeless, slightly cold' },
    day: { city: 'Marrakech', scene: 'A courtyard riad with a mosaic fountain', vibe: 'unclassifiable, gorgeous, mint tea' },
    land: 'desert',
  },
};

function place(s) {
  const g = s.genres[0]?.id || 'other';
  const def = PLACES[g] || PLACES.other;
  const night = s.time.daypart === 'night' || s.time.daypart === 'evening';
  const p = night ? def.night : def.day;
  return { ...p, genre: g, sky: s.time.daypart, land: def.land };
}

const BOOKS = {
  web: ['Fifty Shades of Hex', 'The Divs of March', 'Gone with the Viewport'],
  code: ['War and Peace and Merge Conflicts', "The Hitchhiker's Guide to the Stack Trace", 'Moby-Diff', 'Crime and Debugging'],
  games: ['Of Mice and Meshes', 'Ready Player Prompt', 'The Lord of the Respawns'],
  ai: ['Do Androids Dream of Context Windows?', 'The Prompt Whisperer', 'Brave New Tokens'],
  writing: ['Prompts and Prejudice', 'The Great Draftsby', 'A Tale of Two Revisions'],
  learning: ['A Brief History of Homework', 'Crime and Calculus', 'The Catcher in the Syllabus'],
  media: ['The Render of the Rings', 'One Flew Over the Timeline', 'Keyframes at Tiffany\'s'],
  design: ['The Picture of Dorian Grayscale', 'Kerning Is Coming', 'The Grid of Monte Cristo'],
  business: ['Think and Grow Prompts', 'The 4-Hour Context Window', 'The Lean Prompt'],
  data: ['Pivot Tables and Peace', 'Moneyball, But Spreadsheets', 'The Girl with the Data Tattoo'],
  hardware: ['Zen and the Art of Soldering', 'Do Androids Dream of ESP32s?', 'The Old Man and the Breadboard'],
  life: ['Eat, Pray, Prompt', 'The Subtle Art of Asking Claude', 'Atomic Prompts'],
  other: ['One Hundred Years of Prompting', 'Infinite Chat', 'The Unbearable Lightness of Prompting'],
};

function book(s, personaId) {
  const g = s.genres[0]?.id || 'other';
  const title = pick(BOOKS[g] || BOOKS.other, `${s.totals.prompts}:${s.year}`);
  const chapters = Math.max(1, s.totals.sessions);
  const tagline = {
    owl: 'A gripping late-night thriller',
    diplomat: 'A heartwarming tale of good manners',
    speedrunner: 'A very short novel. Very.',
    architect: 'An epic in several meticulously planned volumes',
    chaos: 'A twisty comedy of errors (and interruptions)',
    curious: 'A coming-of-age story, mostly questions',
    builder: 'A blockbuster about shipping on time',
    early: 'A bright, early-rising feel-good story',
    weekend: 'A Saturday-night page-turner',
    monk: 'A slow-burning, deeply focused epic',
    editor: 'A lean, tightly edited thriller',
    ringleader: 'An ensemble cast with a brilliant director',
    polymath: 'An anthology. Every chapter a new genre.',
  }[personaId];
  const reviews = [
    '"Couldn\'t put it down. Kept typing." — You',
    '"A page-turner. Literally 40 pages of logs." — Claude',
    '"Absolutely right, in every sense." — Claude',
    '"Better than the sequel to my last bug." — A rubber duck',
    '"I laughed, I cried, I asked it to fix the CSS." — You',
  ];
  return { title, tagline, chapters, review: pick(reviews, title), genre: s.genres[0]?.name || 'Experimental Noise' };
}

// A short code that's unique to this exact year of data, like an edition number.
function signature(s) {
  const key = [s.year, s.user?.name, s.totals.prompts, s.totals.sessions, s.totals.activeMinutes, s.time.hours.join('.'), s.time.months.join('.')].join('|');
  const a = hash(key).toString(16).toUpperCase().padStart(8, '0');
  const b = hash(key + '✦').toString(16).toUpperCase().padStart(8, '0');
  return { id: `${a.slice(0, 4)}-${b.slice(0, 4)}`, seed: hash(key) };
}

export function buildInsights(stats) {
  const p = persona(stats);
  return { persona: p, promptAge: promptAge(stats), place: place(stats), book: book(stats, p.id), signature: signature(stats) };
}

// Picks one of several ways to say something, the same way every time for the same person,
// so two people with similar numbers still get stories that read differently.
export function voice(stats) {
  const base = `${stats.user?.name || ''}|${stats.totals.prompts}|${stats.totals.sessions}|${stats.year}`;
  return (key, options) => options[hash(`${base}|${key}`) % options.length];
}
