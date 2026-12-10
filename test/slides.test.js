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
