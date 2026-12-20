import test from 'node:test';
import assert from 'node:assert/strict';
import { checkStats, checkReport } from '../web/core/check.js';
import { buildDemoStats } from '../web/core/demo.js';
import { buildSlides } from '../web/js/slides.js';
import { createAnalyzer } from '../web/core/analyzer.js';
import { ingestJsonl, ingestChatText } from '../web/core/ingest.js';
import { codeSession, chatExport, arrayLines } from './helpers.js';

const fresh = () => structuredClone(buildDemoStats(2026));
const ids = (s) => s.checks.issues.map((i) => i.id);
const DEC = new Date(2026, 11, 11).getTime();

test('good data passes untouched', () => {
  const s = checkStats(fresh(), { now: DEC });
  assert.deepEqual(s.checks.issues.filter((i) => i.level !== 'note'), []);
  assert.deepEqual(s.checks.hide, []);
});

test('impossible numbers are repaired', () => {
  const s = fresh();
  s.totals.linesAdded = NaN;
  s.totals.toolErrors = s.totals.toolCalls + 50;
  s.totals.activeDays = 900;
  s.totals.activeMinutes = 10 ** 9;
  s.tokens.total = 1;
  s.phrases.please = s.totals.prompts * 10;
  checkStats(s, { now: DEC });
  assert.equal(s.totals.linesAdded, 0);
  assert.equal(s.totals.toolErrors, s.totals.toolCalls);
  assert.ok(s.totals.activeDays <= 366);
  assert.ok(s.totals.activeMinutes <= s.totals.activeDays * 20 * 60);
  assert.equal(s.tokens.total, s.tokens.input + s.tokens.output + s.tokens.cacheRead + s.tokens.cacheWrite);
  assert.equal(s.phrases.please, s.totals.prompts * 4);
  for (const id of ['bad-number:linesAdded', 'tool-errors', 'active-days', 'minutes-cap', 'tokens-total', 'phrase:please']) assert.ok(ids(s).includes(id), id);
});

test('slides with missing data are skipped instead of showing 0', () => {
  const s = fresh();
  Object.assign(s.tokens, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 });
  checkStats(s, { now: DEC });
  assert.ok(s.checks.hide.includes('tokens'));
  assert.ok(!buildSlides(s).some((sl) => sl.id === 'tokens'));
});

test('a login name like "admin" is not used as your name', () => {
  for (const login of ['admin', 'user01', 'PC']) {
    const s = fresh();
    s.user.name = login;
    assert.equal(checkStats(s, { now: DEC }).user.name, null, login);
  }
  const s = fresh();
  s.user.name = 'alex';
  assert.equal(checkStats(s, { now: DEC }).user.name, 'Alex');
});

test('deleted Claude Code history gets a note, a late start does not', () => {
  const earliest = DEC - 29 * 86400000;
  const deleted = checkStats(fresh(), { now: DEC, earliestCode: earliest, firstStart: new Date(2026, 1, 1).getTime() });
  assert.match(deleted.checks.notes[0], /deleted your chats/);
  const newUser = checkStats(fresh(), { now: DEC, earliestCode: earliest, firstStart: earliest - 86400000 });
  assert.deepEqual(newUser.checks.notes, []);
  const longAgo = checkStats(fresh(), { now: DEC, earliestCode: new Date(2026, 4, 30).getTime(), firstStart: new Date(2026, 1, 21).getTime() });
  assert.deepEqual(longAgo.checks.notes, []);
});

test('the analyzer runs the check, and no slide shows a row of zeros', async () => {
  const code = createAnalyzer();
  await ingestJsonl(code, arrayLines(codeSession()), 'a.jsonl');
  const chat = createAnalyzer();
  ingestChatText(chat, JSON.stringify(chatExport()));
  for (const s of [code.finish({ year: 2026 }), chat.finish({ year: 2026 })]) {
    assert.ok(s.checks, 'stats carry the check result');
    const manners = buildSlides(s).find((sl) => sl.id === 'manners');
    if (manners) assert.doesNotMatch(manners.html(), /<b>0<\/b>/);
  }
});

test('the report has numbers only, never prompts or titles', () => {
  const s = checkStats(fresh(), { now: DEC });
  const report = checkReport(s, { version: '1.0.0', files: 3 });
  assert.match(report, /totals: prompts=/);
  assert.ok(!report.includes(s.firstPrompt?.text?.slice(0, 20) || '\u0000'));
  for (const p of s.projects) assert.ok(!report.includes(p.name), p.name);
});
