// Shared ingestion helpers used by the browser worker and the Node CLI.
import { listZip, readZipText } from './zip.js';

/** Split an async iterable of text chunks into lines. */
export async function* lines(chunks) {
  let rest = '';
  for await (const chunk of chunks) {
    rest += chunk;
    let i;
    while ((i = rest.indexOf('\n')) >= 0) {
      yield rest.slice(0, i);
      rest = rest.slice(i + 1);
    }
  }
  if (rest) yield rest;
}

/** Feed Claude Code JSONL lines. `path` is used to spot subagent transcripts. */
export async function ingestJsonl(analyzer, lineIter, path = '') {
  const ctx = { subagent: /[\\/]subagents[\\/]/.test(path) || /agent-[\w-]+\.jsonl$/.test(path), summary: null };
  let n = 0;
  for await (const line of lineIter) {
    if (!line || line.charCodeAt(0) !== 123 /* { */) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    analyzer.addCodeEvent(o, ctx);
    n++;
  }
  return n;
}

/** Feed a claude.ai export conversations.json (array, wrapped object or JSONL). */
export function ingestChatText(analyzer, text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text.split('\n').filter((l) => l.trim().startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  }
  const convs = Array.isArray(data) ? data : Array.isArray(data?.conversations) ? data.conversations : [];
  let n = 0;
  for (const c of convs) {
    if (c && (c.chat_messages || c.messages)) { analyzer.addChatConversation(c); n++; }
  }
  return n;
}

export function ingestUsersText(analyzer, text) {
  try {
    const data = JSON.parse(text);
    const u = Array.isArray(data) ? data[0] : data;
    analyzer.setUserName(u?.full_name || u?.name || u?.display_name);
  } catch { /* optional */ }
}

/** Classify a file by name. */
export function kindOf(name) {
  const base = String(name).split(/[\\/]/).pop().toLowerCase();
  if (base.endsWith('.zip')) return 'zip';
  if (base.endsWith('.jsonl')) return 'jsonl';
  if (base === 'users.json') return 'users';
  if (base.endsWith('.json')) return base.includes('conversation') ? 'chat' : 'json';
  return null;
}

/** Feed everything useful inside a ZIP (claude.ai export or a zipped ~/.claude folder). */
export async function ingestZip(analyzer, src, onProgress) {
  const entries = await listZip(src);
  let done = 0;
  const useful = entries.filter((e) => kindOf(e.name));
  for (const e of useful) {
    const kind = kindOf(e.name);
    const text = await readZipText(src, e);
    if (kind === 'jsonl') await ingestJsonl(analyzer, text.split('\n'), e.name);
    else if (kind === 'users') ingestUsersText(analyzer, text);
    else if (kind === 'chat' || kind === 'json') ingestChatText(analyzer, text);
    onProgress?.(++done / useful.length, e.name);
  }
  return useful.length;
}
