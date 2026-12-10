// Parses your files off the main thread so the loading animation stays smooth.
import { createAnalyzer } from '../core/analyzer.js';
import { ingestJsonl, ingestChatText, ingestUsersText, ingestZip, kindOf, lines } from '../core/ingest.js';
import { fileSource } from '../core/zip.js';

async function* streamChunks(file) {
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    reader.releaseLock();
  }
}

self.onmessage = async ({ data }) => {
  const { files, year } = data;
  const an = createAnalyzer();
  try {
    const total = files.reduce((a, f) => a + f.file.size, 0) || 1;
    let done = 0;
    let last = 0;
    const report = (label) => {
      const now = Date.now();
      if (now - last < 80) return;
      last = now;
      self.postMessage({ type: 'progress', value: done / total, label, count: files.length });
    };
    for (const { file, path } of files) {
      const name = path || file.name;
      const kind = kindOf(name);
      if (kind === 'jsonl') await ingestJsonl(an, lines(streamChunks(file)), name);
      else if (kind === 'zip') await ingestZip(an, fileSource(file), () => report(name));
      else if (kind === 'users') ingestUsersText(an, await file.text());
      else if (kind) ingestChatText(an, await file.text());
      done += file.size;
      report(name);
    }
    const stats = an.finish({ year });
    self.postMessage(stats ? { type: 'done', stats } : { type: 'error', message: 'No prompts found in those files.' });
  } catch (e) {
    self.postMessage({ type: 'error', message: e?.message || String(e) });
  }
};
