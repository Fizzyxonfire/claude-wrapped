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
