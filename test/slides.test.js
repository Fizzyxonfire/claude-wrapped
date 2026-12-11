import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSlides } from '../web/js/slides.js';
import { buildDemoStats } from '../web/core/demo.js';
import { createAnalyzer } from '../web/core/analyzer.js';
import { ingestChatText, ingestJsonl } from '../web/core/ingest.js';
import { chatExport, codeSession, arrayLines } from './helpers.js';

const textOf = (html) => html.replace(/<[^>]+>/g, ' ');

async function datasets() {
  const chatOnly = createAnalyzer();
  ingestChatText(chatOnly, JSON.stringify(chatExport()));
  const codeOnly = createAnalyzer();
  await ingestJsonl(codeOnly, arrayLines(codeSession()), 'a.jsonl');
  return { demo: buildDemoStats(2026), chatOnly: chatOnly.finish({ year: 2026 }), codeOnly: codeOnly.finish({ year: 2026 }) };
}

test('every slide renders without throwing or printing undefined/NaN', async () => {
  for (const [name, stats] of Object.entries(await datasets())) {
    const slides = buildSlides(stats);
    assert.ok(slides.length >= 10, `${name}: too few slides`);
    assert.equal(slides[0].id, 'hello');
    assert.equal(slides.at(-1).id, 'summary');
    for (const s of slides) {
      const html = s.html();
      assert.doesNotMatch(textOf(html), /\bundefined\b|\bNaN\b|\[object /, `${name}/${s.id}`);
    }
  }
});

test('user text is escaped', async () => {
  const an = createAnalyzer();
  const evil = '<img src=x onerror=alert(1)>';
  ingestChatText(an, JSON.stringify([{ uuid: 'x', name: evil, created_at: '2026-04-01T10:00:00Z', chat_messages: [{ uuid: 'y', sender: 'human', text: evil, created_at: '2026-04-01T10:00:00Z' }] }]));
  const slides = buildSlides(an.finish({ year: 2026 }));
  for (const s of slides) assert.ok(!s.html().includes('<img src=x'), s.id);
});

test('personal slides only appear when the data supports them', async () => {
  const { demo, chatOnly } = await datasets();
  const ids = (st) => buildSlides(st).map((x) => x.id);
  assert.ok(ids(demo).includes('signature'));
  assert.ok(ids(demo).includes('marathon'));
  const quiet = structuredClone(demo);
  quiet.time.heat.days = quiet.time.heat.days.map((n, i) => (i > 40 && i < 80 ? 0 : n || 1));
  assert.ok(ids(quiet).includes('gap'), 'a 39-day break gets its own slide');
  const busy = structuredClone(demo);
  busy.time.heat.days = busy.time.heat.days.map(() => 3);
  assert.ok(!ids(busy).includes('gap'), 'no break, no slide');
  assert.ok(!ids(chatOnly).includes('marathon') || chatOnly.longestSession.minutes >= 40);
});

test('two different people get different signatures and wording', async () => {
  const { demo } = await datasets();
  const other = buildDemoStats(2026);
  other.user.name = 'Sam';
  other.totals.prompts += 1;
  const { buildInsights } = await import('../web/core/insights.js');
  const a = buildInsights(demo).signature.id;
  const b = buildInsights(other).signature.id;
  assert.match(a, /^[0-9A-F]{4}-[0-9A-F]{4}$/);
  assert.notEqual(a, b);
  assert.equal(buildInsights(demo).signature.id, a, 'stable for the same data');
});
