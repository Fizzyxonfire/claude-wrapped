// Self-check for the finished stats, run before any slide is built.
//
// Every rule compares numbers that have to agree with each other (or with the
// calendar), repairs what can be repaired, and hides what can't, so a slide never
// shows a number we know is wrong or empty. It's plain arithmetic: it takes a few
// milliseconds and nothing leaves the computer.
//
// The result is stored in stats.checks:
//   issues: [{ id, level: 'fixed' | 'hidden' | 'note', message }]
//   hide:   ids of slides that would show missing or impossible data
//   notes:  short messages worth showing the person (e.g. history that was deleted)

const DAY = 86400000;

// Login names that aren't a person's name ("Hey admin." would be wrong).
const NOT_A_NAME = /^(admin|administrator|user|users|owner|pc|desktop|laptop|root|guest|default|me|home|test|dev|ubuntu|vagrant|runner|codespace|node|local|windows|mac|macbook|imac)$/i;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const countDays = (year, now) => {
  const start = new Date(year, 0, 1).getTime();
  const end = Math.min(new Date(year + 1, 0, 1).getTime(), Math.max(start + DAY, now));
  return Math.max(1, Math.ceil((end - start) / DAY));
};

/**
 * @param {object} s finished stats from the analyzer (changed in place and returned)
 * @param {{ now?: number, cleanupDays?: number|null, earliestCode?: number|null, firstStart?: number|null }} ctx
 */
export function checkStats(s, ctx = {}) {
  if (!s) return s;
  const now = ctx.now ?? Date.now();
  const issues = [];
  const hide = new Set();
  const notes = [];
  const fixed = (id, message) => issues.push({ id, level: 'fixed', message });
  const hidden = (id, slide, message) => { hide.add(slide); issues.push({ id, level: 'hidden', message }); };
  const t = s.totals;

  // 1. Every count is a whole, non-negative, finite number.
  for (const group of [t, s.tokens]) {
    for (const [k, v] of Object.entries(group)) {
      if (!isNum(v) || v < 0) { group[k] = 0; fixed(`bad-number:${k}`, `${k} was ${v}; set to 0`); }
      else if (!Number.isInteger(v)) group[k] = Math.round(v);
    }
  }
  for (const arr of [s.time.months, s.time.hours, s.time.weekdays]) {
    arr.forEach((v, i) => { if (!isNum(v) || v < 0) { arr[i] = 0; fixed('bad-number:time', 'a time bucket was not a number; set to 0'); } });
  }

  // 2. Totals that are sums or averages of other numbers.
  const tokenSum = s.tokens.input + s.tokens.output + s.tokens.cacheRead + s.tokens.cacheWrite;
  if (s.tokens.total !== tokenSum) { s.tokens.total = tokenSum; fixed('tokens-total', 'token total did not match its parts'); }
  const avg = t.prompts ? Math.round(t.promptWords / t.prompts) : 0;
  if (t.avgPromptWords !== avg) { t.avgPromptWords = avg; fixed('avg-words', 'average prompt length did not match the word count'); }
  const sessionsSum = t.codeSessions + t.chatSessions;
  if (sessionsSum && t.sessions !== sessionsSum) { t.sessions = sessionsSum; fixed('sessions-sum', 'session count did not match Claude Code + claude.ai sessions'); }
  const monthSum = s.time.months.reduce((a, b) => a + b, 0);
  if (monthSum !== t.prompts) issues.push({ id: 'months-sum', level: 'note', message: `prompts per month add up to ${monthSum}, total says ${t.prompts}` });

  // 3. Limits set by the calendar.
  const daysSoFar = countDays(s.year, now);
  if (t.activeDays > daysSoFar) { t.activeDays = daysSoFar; fixed('active-days', 'more active days than days in the year so far'); }
  if (s.time.streak?.length > t.activeDays) { s.time.streak.length = t.activeDays; fixed('streak', 'streak was longer than the number of active days'); }
  // Nobody spends more than 20 hours a day with Claude, every day.
  const maxMinutes = t.activeDays * 20 * 60;
  if (t.activeMinutes > maxMinutes && maxMinutes > 0) { t.activeMinutes = maxMinutes; fixed('minutes-cap', 'more minutes than fit in the active days'); }
  if (!t.activeMinutes && t.prompts) { t.activeMinutes = Math.max(1, Math.round(t.prompts * 0.5)); fixed('minutes-zero', 'no time recorded; estimated from the number of prompts'); }
  for (const key of ['firstPrompt', 'lastPrompt']) {
    const p = s[key];
    if (p && new Date(p.ts).getFullYear() !== s.year) { s[key] = null; key === 'firstPrompt' ? hidden('first-prompt-year', 'opening', `first prompt is not from ${s.year}`) : fixed('last-prompt-year', `last prompt is not from ${s.year}`); }
  }

  // 4. Parts can't be bigger than the whole.
  if (t.toolErrors > t.toolCalls) { t.toolErrors = t.toolCalls; fixed('tool-errors', 'more failed tool calls than tool calls'); }
  if (t.replies && t.replyWords < t.replies) issues.push({ id: 'reply-words', level: 'note', message: 'some replies had no readable text' });
  if (t.promptWords < t.prompts) { t.promptWords = Math.max(t.promptWords, t.prompts); fixed('prompt-words', 'fewer words than prompts'); }
  for (const list of [s.projects, s.chats]) {
    for (const p of list || []) {
      if (p.prompts > t.prompts) { p.prompts = t.prompts; fixed('item-prompts', `"${p.name || p.title}" had more prompts than the whole year`); }
      if (p.activeMinutes > t.activeMinutes) { p.activeMinutes = t.activeMinutes; fixed('item-minutes', `"${p.name || p.title}" had more minutes than the whole year`); }
    }
  }
  // Each prompt counts a phrase at most 4 times, so more than that is a counting error.
  for (const [k, v] of Object.entries(s.phrases || {})) {
    if (v > t.prompts * 4) { s.phrases[k] = t.prompts * 4; fixed(`phrase:${k}`, `"${k}" was counted more often than possible`); }
  }

  // 5. Slides that would only show an empty or meaningless number.
  if (s.sources.code && !s.tokens.total) hidden('tokens-missing', 'tokens', 'Claude Code history had no token usage');
  if (!t.linesAdded && !t.linesRemoved) hide.add('code');
  if (t.prompts < 15) hidden('age-too-little', 'age', 'too few prompts to guess a prompting age');
  if (t.prompts < 8) hidden('persona-too-little', 'quiz', 'too few prompts for the genre quiz');

  // 6. The name: a computer login like "admin" or "pc" isn't a name.
  const name = s.user?.name;
  if (name) {
    if (NOT_A_NAME.test(name) || /\d/.test(name) || name.length < 2) {
      s.user.name = null;
      fixed('name', 'the login name did not look like a real name, so the Wrapped says "you"');
    } else if (name === name.toLowerCase()) {
      s.user.name = name[0].toLocaleUpperCase() + name.slice(1);
    }
  }

  // 7. History Claude Code has already deleted. By default it keeps 30 days of transcripts.
  // firstStart (from ~/.claude.json) says when Claude Code was first used, if we know it.
  if (s.sources.code && ctx.earliestCode && new Date(ctx.earliestCode).getFullYear() === s.year) {
    const limit = ctx.cleanupDays ?? 30;
    const from = new Date(ctx.earliestCode).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    const yearStart = new Date(s.year, 0, 1).getTime();
    const usedBefore = ctx.firstStart ? ctx.firstStart < ctx.earliestCode - 3 * DAY : null;
    // Only when the history starts right where the cleanup would cut it: otherwise it's just
    // when you started using Claude Code (an install date can be long before real use).
    const nearLimit = (now - ctx.earliestCode) / DAY <= limit + 2;
    if (!nearLimit || usedBefore === false) {
      // nothing deleted that we can tell
    } else if (usedBefore && ctx.earliestCode - Math.max(ctx.firstStart, yearStart) > 3 * DAY) {
      notes.push(`Heads up: Claude Code deleted your chats from before ${from} (it deletes chats older than ${limit} days), so this Wrapped starts there.`);
      issues.push({ id: 'history-deleted', level: 'note', message: `Claude Code history starts ${from}, but it was first used earlier (cleanupPeriodDays = ${limit})` });
    } else if (usedBefore === null && ctx.earliestCode - yearStart > 3 * DAY) {
      notes.push(`Your Claude Code history starts on ${from}. If you used it before that, those chats are gone: Claude Code deletes chats older than ${limit} days.`);
      issues.push({ id: 'history-maybe-deleted', level: 'note', message: `Claude Code history starts ${from}, within the ${limit}-day cleanup window` });
    }
  }

  s.checks = { issues, hide: [...hide], notes };
  return s;
}

/** A report with numbers only (no prompts, titles or names), safe to paste when asking for help. */
export function checkReport(s, extra = {}) {
  const lines = [];
  lines.push(`Claude Wrapped check · ${new Date().toISOString().slice(0, 10)}`);
  if (extra.version) lines.push(`version ${extra.version} · node ${extra.node || '?'} · ${extra.platform || '?'}`);
  if (extra.files != null) lines.push(`files read: ${extra.files}${extra.bytes ? ` (${Math.round(extra.bytes / 1048576)} MB)` : ''}`);
  if (!s) return [...lines, 'no stats: nothing with prompts was found'].join('\n');
  lines.push(`year ${s.year} (years with data: ${s.yearsAvailable.join(', ')}) · sources: ${[s.sources.code && 'Claude Code', s.sources.chat && 'claude.ai'].filter(Boolean).join(' + ')}`);
  lines.push(`totals: ${Object.entries(s.totals).map(([k, v]) => `${k}=${v}`).join(' ')}`);
  lines.push(`tokens: ${Object.entries(s.tokens).map(([k, v]) => `${k}=${v}`).join(' ')}`);
  lines.push(`prompts per month: ${s.time.months.join(' ')}`);
  lines.push(`lists: projects=${s.projects.length} chats=${s.chats.length} tools=${s.tools.length} genres=${s.genres.length} models=${s.models.length}`);
  const c = s.checks || { issues: [], hide: [] };
  lines.push(`slides hidden: ${c.hide.length ? c.hide.join(', ') : 'none'}`);
  lines.push(c.issues.length ? 'checks:' : 'checks: everything adds up');
  // Item names can be project or chat titles, so the report keeps only the rule id.
  for (const i of c.issues) lines.push(`  - [${i.level}] ${i.id}${/"/.test(i.message) ? '' : `: ${i.message}`}`);
  return lines.join('\n');
}
