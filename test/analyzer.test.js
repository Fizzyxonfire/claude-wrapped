import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnalyzer, prettyModel, prettyTool } from '../web/core/analyzer.js';
import { ingestJsonl, ingestChatText, ingestZip, kindOf } from '../web/core/ingest.js';
import { listZip, readZipText } from '../web/core/zip.js';
import { classifyTopic } from '../web/core/topics.js';
import { buildDemoStats } from '../web/core/demo.js';
import { codeSession, chatExport, makeZip, bufferSource, arrayLines } from './helpers.js';

test('counts prompts, dedupes split assistant lines, and finds the project', async () => {
  const an = createAnalyzer();
  await ingestJsonl(an, arrayLines(codeSession()), 'projects/rocket/s1.jsonl');
  const s = an.finish({ year: 2026 });
  assert.equal(s.totals.prompts, 2);
  assert.equal(s.totals.replies, 2, 'one reply per message.id, not per line');
  assert.equal(s.tokens.output, 200);
  assert.equal(s.projects[0].name, 'rocket-game');
  assert.equal(s.tools[0].name, 'Edit');
  assert.equal(s.phrases.please, 1);
  assert.equal(s.phrases.thanks, 1);
  assert.equal(s.claude.absolutelyRight, 2);
  assert.equal(s.time.peakHour, 23);
  assert.ok(s.insights.persona.name);
});

test('the same event read twice is only counted once', async () => {
  const an = createAnalyzer();
  await ingestJsonl(an, arrayLines(codeSession()), 'a.jsonl');
  await ingestJsonl(an, arrayLines(codeSession()), 'a-copy.jsonl');
  assert.equal(an.finish({ year: 2026 }).totals.prompts, 2);
});

test('skips meta lines, slash-command noise and tool results', async () => {
  const an = createAnalyzer();
  const noise = [
    { type: 'user', uuid: 'n1', isMeta: true, timestamp: '2026-02-01T10:00:00Z', message: { content: 'Caveat: internal' } },
    { type: 'user', uuid: 'n2', timestamp: '2026-02-01T10:00:00Z', message: { content: '<command-name>/compact</command-name>' } },
    { type: 'user', uuid: 'n3', timestamp: '2026-02-01T10:00:00Z', message: { content: [{ type: 'tool_result', content: 'ok' }] } },
    { type: 'user', uuid: 'n4', timestamp: '2026-02-01T10:00:00Z', message: { content: 'a real prompt' } },
  ];
  await ingestJsonl(an, arrayLines(noise), 'x.jsonl');
  assert.equal(an.finish({ year: 2026 }).totals.prompts, 1);
});

test('reads a claude.ai export from a ZIP', async () => {
  const zip = makeZip({ 'conversations.json': JSON.stringify(chatExport()), 'users.json': JSON.stringify([{ full_name: 'Robin Example' }]) });
  const entries = await listZip(bufferSource(zip));
  assert.deepEqual(entries.map((e) => e.name).sort(), ['conversations.json', 'users.json']);
  assert.match(await readZipText(bufferSource(zip), entries.find((e) => e.name === 'users.json')), /Robin/);

  const an = createAnalyzer();
  await ingestZip(an, bufferSource(zip));
  const s = an.finish({ year: 2026 });
  assert.equal(s.user.name, 'Robin');
  assert.equal(s.totals.prompts, 2);
  assert.equal(s.chats[0].title, 'Plan a weekend in Lisbon');
  assert.equal(s.claude.greatQuestion, 1);
  assert.equal(s.sources.chat, true);
});

test('an explicit name beats the one in the export', () => {
  const an = createAnalyzer();
  ingestChatText(an, JSON.stringify(chatExport()));
  an.setUserName('Robin');
  an.setUserName('Sam', true);
  assert.equal(an.finish({ year: 2026 }).user.name, 'Sam');
});

test('falls back to the latest year that has data', async () => {
  const an = createAnalyzer();
  await ingestJsonl(an, arrayLines(codeSession()), 'a.jsonl');
  assert.equal(an.finish({ year: 2031 }).year, 2026);
  assert.equal(createAnalyzer().finish(), null);
});

test('file kinds', () => {
  assert.equal(kindOf('export.zip'), 'zip');
  assert.equal(kindOf('a/b/session.jsonl'), 'jsonl');
  assert.equal(kindOf('users.json'), 'users');
  assert.equal(kindOf('conversations.json'), 'chat');
  assert.equal(kindOf('photo.png'), null);
});

test('topics, models and tools get friendly names', () => {
  assert.equal(classifyTopic([['fix the unity player movement and enemy spawn', 1]]), 'games');
  assert.equal(classifyTopic([['center the div with flexbox in my react component', 1]]), 'web');
  assert.equal(prettyModel('claude-opus-5-5'), 'Claude Opus 5.5');
  assert.equal(prettyTool('mcp__github__create_issue').name, 'create issue');
});

test('demo stats are complete and stable', () => {
  const a = buildDemoStats(2026);
  const b = buildDemoStats(2026);
  assert.equal(a.user.name, 'Alex');
  assert.ok(a.totals.prompts > 500);
  assert.equal(a.genres.length > 3, true);
  assert.deepEqual(a.totals, b.totals);
});

// ── Data accuracy ─────────────────────────────────────────────────────────
import { lineDiff, isScratchPath } from '../web/core/analyzer.js';
import { at } from './helpers.js';

const ev = (o) => ({ sessionId: 'x', cwd: '/home/me/code/app', ...o });
const user = (uuid, ts, content, extra = {}) => ev({ type: 'user', uuid, timestamp: ts, message: { role: 'user', content }, ...extra });
const asst = (uuid, ts, id, content, stop) => ev({ type: 'assistant', uuid, timestamp: ts, message: { id, model: 'claude-opus-5-5', content, stop_reason: stop } });

test('only counts prompts you wrote yourself', () => {
  const an = createAnalyzer();
  an.addCodeEvent(user('u1', at(6, 1, 10), 'fix the login page please'));
  an.addCodeEvent(user('u2', at(6, 1, 10, 1), 'This session is being continued from a previous conversation. ' + 'word '.repeat(2000), { isCompactSummary: true, isVisibleInTranscriptOnly: true }));
  an.addCodeEvent(user('u3', at(6, 1, 10, 2), 'Reply with only the word ok.', { promptSource: 'sdk', turnOrigin: 'sdk' }));
  an.addCodeEvent(user('u4', at(6, 1, 10, 3), '<scheduled-task name="x">do it</scheduled-task>', { promptSource: 'system', turnOrigin: 'scheduled', origin: { kind: 'task-notification' } }));
  an.addCodeEvent(user('u5', at(6, 1, 10, 4), 'Background (from the session that started this one): done', { turnOrigin: 'host_synthetic' }));
  an.addCodeEvent(user('u6', at(6, 1, 10, 5), [{ type: 'text', text: '<system-reminder>notes</system-reminder>\nthanks, ship it' }], { turnOrigin: 'human', origin: { kind: 'human' } }));
  an.addCodeEvent(user('u7', at(6, 1, 10, 6), '\n\n<pasted_content id="ab12">Error: cannot read x of undefined</pasted_content id="ab12">\n'));
  const s = an.finish({ year: 2026 });
  assert.equal(s.totals.prompts, 3, 'yours, the one after a system note, and the pasted one');
  assert.ok(s.totals.promptWords < 30, 'the compaction summary is not your writing');
  assert.equal(s.phrases.thanks, 1);
});

test('a reply is the message that ends Claude\'s turn, not every tool step', () => {
  const an = createAnalyzer();
  an.addCodeEvent(user('u1', at(6, 2, 9), 'build it'));
  for (let i = 0; i < 5; i++) an.addCodeEvent(asst(`a${i}`, at(6, 2, 9, i + 1), `m${i}`, [{ type: 'tool_use', name: 'Bash', input: { command: 'ls' } }], 'tool_use'));
  an.addCodeEvent(asst('a9', at(6, 2, 9, 7), 'm9', [{ type: 'text', text: 'Done.' }], 'end_turn'));
  an.addCodeEvent(asst('a10', at(6, 2, 9, 7), 'm9', [{ type: 'text', text: 'Same message, next line.' }], 'end_turn'));
  const s = an.finish({ year: 2026 });
  assert.equal(s.totals.replies, 1);
  assert.equal(s.totals.toolCalls, 5);
});

test('the longest session is the longest unbroken sitting', () => {
  const an = createAnalyzer();
  // 30 minutes on day one, then the same session resumed 2 hours later for 50 minutes.
  for (let m = 0; m <= 30; m += 10) an.addCodeEvent(user(`d1-${m}`, at(6, 3, 9, m), 'next step'));
  for (let m = 0; m <= 50; m += 10) an.addCodeEvent(user(`d2-${m}`, at(6, 3, 12, m), 'keep going'));
  const s = an.finish({ year: 2026 });
  assert.equal(s.longestSession.minutes, 50);
  assert.equal(s.longestSession.totalMinutes, 80);
});

test('lines of code count what changed, and skip Claude\'s scratch files', () => {
  assert.deepEqual(lineDiff('a\nb\nc', 'a\nB\nc'), { added: 1, removed: 1 });
  assert.deepEqual(lineDiff('', 'a\nb'), { added: 2, removed: 0 });
  assert.ok(isScratchPath('C:\\Users\\me\\AppData\\Local\\Temp\\claude\\s\\scratchpad\\probe.mjs'));
  assert.ok(!isScratchPath('/home/me/code/app/main.py'));
  const an = createAnalyzer();
  an.addCodeEvent(user('u1', at(6, 4, 9), 'write it'));
  const ten = Array.from({ length: 10 }, (_, i) => `line ${i}`).join('\n');
  const tool = (uuid, name, input) => an.addCodeEvent(asst(uuid, at(6, 4, 9, 1), uuid, [{ type: 'tool_use', name, input }], 'tool_use'));
  tool('w1', 'Write', { file_path: '/home/me/code/app/a.py', content: ten });
  tool('w2', 'Write', { file_path: '/home/me/code/app/a.py', content: ten.replace('line 3', 'line three') });
  tool('e1', 'Edit', { file_path: '/home/me/code/app/a.py', old_string: 'line 4\nline 5', new_string: 'line 4\nline five' });
  tool('w3', 'Write', { file_path: '/tmp/claude/scratch.py', content: ten });
  const s = an.finish({ year: 2026 });
  assert.equal(s.totals.linesAdded, 12, '10 new, then 1 changed line, then 1 edited line');
  assert.equal(s.totals.linesRemoved, 2);
});

test('the desktop app\'s scratch folders are not projects', () => {
  const an = createAnalyzer();
  an.addCodeEvent(user('u1', at(6, 5, 9), 'hello', { cwd: 'C:\\Users\\me\\AppData\\Local\\Claude-Data\\x\\scratch-workspaces\\a\\b\\scratch-2026-06-05-ab12cd' }));
  assert.equal(an.finish({ year: 2026 }).projects.length, 0);
});
