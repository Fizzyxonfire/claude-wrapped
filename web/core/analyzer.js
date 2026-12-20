// Claude Wrapped analyzer. Runs in the browser, in a Web Worker and in Node.
// Feed it raw Claude Code JSONL events and/or claude.ai export conversations,
// then call finish() to get a plain JSON stats object. Nothing leaves the device.

import { classifyTopic, GENRES } from './topics.js';
import { buildInsights } from './insights.js';
import { checkStats } from './check.js';

// How much of the year's first and last prompt to keep: enough for the slides to show whole sentences.
export const FIRST_PROMPT_CHARS = 1000;

const MINUTE = 60000;
const IDLE_GAP = 15 * MINUTE; // gaps longer than this don't count as time together

const STOPWORDS = new Set(
  `a about above after again against all am an and any are aren't as at be because been before being below between both but by
  can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't
  have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is
  isn't it it's its itself let's me more most mustn't my myself nor not of off on once only or other ought our ours ourselves out
  over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then
  there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll
  we're we've were weren't what what's when when's where where's which while who who's whom why why's with won't would wouldn't you
  you'd you'll you're you've your yours yourself yourselves also just like get got make made want need use using used one two now new
  will dont im lets yes yeah okay sure please pls thanks thank thx really still even way much many well back see look etc thing things
  stuff give take put going gonna wanna gotta able might must claude can't it's i'm don't also every any some more than then them
  here there your our its into onto upon via per lol okay hey hi hello`
    .split(/\s+/)
    .filter(Boolean)
);

const USER_PHRASES = [
  ['please', /\b(?:please|pls|plz|plis|pleas+e+)\b/gi],
  ['thanks', /\b(?:thanks|thank you|thank u|thx|tysm|cheers|merci|danke|hvala)\b/gi],
  ['sorry', /\b(?:sorry|my bad|apologies|oops)\b/gi],
  ['wait', /\bwait\b/gi],
  ['actually', /\bactually\b/gi],
  ['why', /\bwhy\b/gi],
  ['fix', /\bfix(?:ed|es|ing)?\b/gi],
  ['no', /^(?:no|nope|nah)\b/i],
  ['lol', /\b(?:lol|lmao|lmfao|rofl|haha+|hehe+)\b/gi],
  ['spicy', /\b(?:fuck\w*|shit\w*|damn\w*|wtf|crap|goddamn\w*)\b/gi],
  ['stillBroken', /\b(?:still (?:not|doesn'?t|broken|wrong|the same|failing)|not working|doesn'?t work|didn'?t work|isn'?t working|same error|broken again)\b/gi],
  ['compliments', /\b(?:good job|great job|nice work|well done|amazing|awesome|brilliant|love it|you(?:'re| are) (?:the best|amazing|a genius)|excellent|nailed it|perfect)\b/gi],
  ['continue', /^(?:continue|go on|keep going|go ahead|proceed|carry on|next)\b/i],
  ['yes', /^(?:yes|yep|yeah|yup|sure|ok|okay|do it|sounds good)\b/i],
  ['questions', /\?/g],
  ['exclaims', /!/g],
];

const CLAUDE_PHRASES = [
  ['absolutelyRight', /\byou(?:'|’)?re absolutely right\b|\byou are absolutely right\b/gi],
  ['greatQuestion', /\bgreat question\b/gi],
  ['perfect', /\bperfect!/gi],
  ['apologies', /\b(?:i apologi[sz]e|my apologies|sorry about that|my mistake)\b/gi],
  ['emDash', /—/g],
  ['letMe', /\blet me\b/gi],
  ['happyToHelp', /\b(?:happy to help|glad (?:i could|to) help)\b/gi],
];

const STYLE = {
  emoji: /\p{Extended_Pictographic}/gu,
  slang: /\b(?:lol|lmao|ngl|fr|bruh|idk|tbh|imo|rn|u|ur|pls|plz|thx|omg|btw|lowkey|highkey|bestie|slay|sus|yall|ya|gonna|wanna|kinda|tho|cuz|bc)\b/gi,
  formal: /\b(?:kindly|regards|dear|sincerely|furthermore|moreover|would you be so kind|good morning|good afternoon|good evening|i would appreciate|much obliged|hereby)\b/gi,
  ellipsis: /\.\.\.|…/g,
  doubleSpace: /[.!?] {2,}\p{Lu}/gu,
};

const WORD_RE = /\p{L}[\p{L}']{2,}/gu;

const LANGS = {
  js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript',
  py: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', kts: 'Kotlin', swift: 'Swift', c: 'C', h: 'C',
  cpp: 'C++', cc: 'C++', hpp: 'C++', cs: 'C#', php: 'PHP', html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'CSS', sass: 'CSS',
  less: 'CSS', vue: 'Vue', svelte: 'Svelte', json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', md: 'Markdown', mdx: 'Markdown',
  sql: 'SQL', sh: 'Shell', bash: 'Shell', zsh: 'Shell', ps1: 'PowerShell', psm1: 'PowerShell', lua: 'Lua', luau: 'Luau',
  dart: 'Dart', r: 'R', scala: 'Scala', ex: 'Elixir', exs: 'Elixir', hs: 'Haskell', clj: 'Clojure', zig: 'Zig', gd: 'GDScript',
  glsl: 'GLSL', hlsl: 'HLSL', wgsl: 'WGSL', xml: 'XML', svg: 'SVG', ino: 'Arduino', tex: 'LaTeX', txt: 'Plain text',
  csv: 'CSV', ipynb: 'Jupyter', astro: 'Astro', prisma: 'Prisma', graphql: 'GraphQL', tf: 'Terraform', sol: 'Solidity',
};

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inc = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by);
const countWords = (t) => (t.match(/\S+/g) || []).length;
const lineCount = (t) => (typeof t === 'string' && t.length ? t.split('\n').length : 0);
// Lines added and removed between two versions of some text. Unchanged lines (in any order)
// don't count, so an edit that tweaks one line of a ten-line block is +1 -1, not +10 -10.
export function lineDiff(before, after) {
  const a = typeof before === 'string' && before.length ? before.split('\n') : [];
  const b = typeof after === 'string' && after.length ? after.split('\n') : [];
  const pool = new Map();
  for (const l of a) pool.set(l, (pool.get(l) || 0) + 1);
  let added = 0;
  for (const l of b) {
    const n = pool.get(l);
    if (n) pool.set(l, n - 1);
    else added++;
  }
  let removed = 0;
  for (const n of pool.values()) removed += n;
  return { added, removed };
}
const MAX_TRACKED = 400000; // don't keep the text of huge files around
// Claude's own throwaway files (its scratchpad, the system temp folder) aren't code it wrote for you.
const SCRATCH_PATH = /[\\/]scratchpad[\\/]|[\\/]AppData[\\/]Local[\\/]Temp[\\/]|^\/(?:private\/)?(?:tmp|var\/folders)\//i;
export const isScratchPath = (fp) => SCRATCH_PATH.test(String(fp || ''));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const topN = (map, n, mapFn) =>
  [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(mapFn || (([k, v]) => ({ name: k, count: v })));

export function prettyModel(id) {
  if (!id) return 'Unknown model';
  const s = String(id).replace(/^(?:anthropic[./]|us\.anthropic\.)/, '').replace(/-\d{8}(?:-v\d+(?::\d+)?)?$/, '').replace(/@.*/, '');
  let m = s.match(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:\b|$)/);
  if (m) return `Claude ${cap(m[1])} ${m[2]}${m[3] ? '.' + m[3] : ''}`;
  m = s.match(/^claude-(\d+)(?:[-.](\d+))?-([a-z]+)/);
  if (m) return `Claude ${cap(m[3])} ${m[1]}${m[2] ? '.' + m[2] : ''}`;
  return s;
}

export function prettyTool(name) {
  const m = String(name).match(/^mcp__(.+?)__(.+)$/);
  if (!m) return { name: String(name), server: null };
  let server = m[1];
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(server)) server = 'Connector';
  server = server.replace(/^plugin_[^_]+_/, '').replace(/[_-]+/g, ' ').trim();
  return { name: m[2].replace(/_/g, ' '), server };
}

function newBucket(year) {
  return {
    year,
    prompts: 0, promptWords: 0, promptChars: 0, replies: 0, replyWords: 0,
    months: Array(12).fill(0), hours: Array(24).fill(0), weekdays: Array(7).fill(0),
    days: new Map(), sessions: new Map(),
    tools: new Map(), commands: new Map(), slash: new Map(), models: new Map(), modelOut: new Map(), langs: new Map(),
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    toolCalls: 0, thinkingMs: 0, linesAdded: 0, linesRemoved: 0, files: new Set(), filesRead: 0,
    interrupts: 0, images: 0, attachments: 0, compactions: 0, agents: 0, webSearches: 0, toolErrors: 0,
    phrases: Object.fromEntries(USER_PHRASES.map(([k]) => [k, 0]).concat([['shouting', 0]])),
    claude: Object.fromEntries(CLAUDE_PHRASES.map(([k]) => [k, 0])),
    style: { emoji: 0, emojiPrompts: 0, slang: 0, formal: 0, ellipsis: 0, doubleSpace: 0, lowerStart: 0, properEnd: 0, short6: 0 },
    words: new Map(), short: new Map(), promptLengths: [],
    first: null, last: null, longest: null,
  };
}

export function createAnalyzer() {
  const buckets = new Map();
  const titles = new Map(); // sessionId -> { ai, custom }
  const seen = new Set(); // event uuids, so resumed/copied sessions aren't double counted
  const seenMsg = new Set(); // assistant message ids (one API message spans several JSONL lines)
  const repliedMsg = new Set(); // assistant messages that ended a turn (an actual reply, not a tool step)
  const fileText = new Map(); // last known text of files Claude wrote, so rewrites only count what changed
  const meta = { name: null, sources: { code: false, chat: false }, earliestCode: null };

  const bucketFor = (ts) => {
    const y = new Date(ts).getFullYear();
    let b = buckets.get(y);
    if (!b) buckets.set(y, (b = newBucket(y)));
    return b;
  };

  function session(b, id, init) {
    let s = b.sessions.get(id);
    if (!s) {
      s = {
        id, source: init.source, project: init.project || null, prompts: 0, replies: 0, tools: 0,
        start: init.ts, end: init.ts, activeMs: 0, lastTs: 0, stretchMs: 0, bestStretchMs: 0, months: Array(12).fill(0), firstPrompt: null,
        linesAdded: 0, toolCounts: new Map(), langs: new Map(),
      };
      b.sessions.set(id, s);
    }
    if (!s.project && init.project) s.project = init.project;
    return s;
  }

  function touch(s, ts) {
    if (s.lastTs && ts > s.lastTs) {
      if (ts - s.lastTs < IDLE_GAP) {
        s.activeMs += ts - s.lastTs;
        s.stretchMs += ts - s.lastTs;
        if (s.stretchMs > s.bestStretchMs) s.bestStretchMs = s.stretchMs;
      } else s.stretchMs = 0; // a long pause ends the sitting
    }
    if (ts > s.lastTs) s.lastTs = ts;
    if (ts < s.start) s.start = ts;
    if (ts > s.end) s.end = ts;
  }

  function ingestPrompt(b, s, ts, raw) {
    const text = raw.replace(/’/g, "'").trim();
    if (!text) return;
    const d = new Date(ts);
    const words = countWords(text);
    b.prompts++;
    b.promptWords += words;
    b.promptChars += text.length;
    s.prompts++;
    s.months[d.getMonth()]++;
    if (!s.firstPrompt) s.firstPrompt = text.slice(0, 600);
    b.months[d.getMonth()]++;
    b.hours[d.getHours()]++;
    b.weekdays[d.getDay()]++;
    inc(b.days, dayKey(d));
    if (!b.first || ts < b.first.ts) b.first = { ts, text: text.slice(0, FIRST_PROMPT_CHARS), source: s.source };
    if (!b.last || ts > b.last.ts) b.last = { ts, text: text.slice(0, FIRST_PROMPT_CHARS), source: s.source };
    if (!b.longest || words > b.longest.words) b.longest = { ts, words };

    b.promptLengths.push(words);
    // Huge prompts are usually pasted logs or code: they'd drown out how you actually write.
    const pasted = words > 300;
    for (const [key, re] of USER_PHRASES) {
      const m = text.match(re);
      if (m) b.phrases[key] += Math.min(m.length, pasted ? 1 : 4);
    }
    const letters = text.replace(/[^\p{L}]/gu, '');
    if (letters.length >= 8 && letters.replace(/[^\p{Lu}]/gu, '').length / letters.length > 0.7) b.phrases.shouting++;

    const st = b.style;
    if (pasted) return;
    const emoji = text.match(STYLE.emoji);
    if (emoji) { st.emoji += emoji.length; st.emojiPrompts++; }
    st.slang += (text.match(STYLE.slang) || []).length;
    st.formal += (text.match(STYLE.formal) || []).length;
    st.ellipsis += (text.match(STYLE.ellipsis) || []).length;
    st.doubleSpace += (text.match(STYLE.doubleSpace) || []).length;
    if (/^\p{Ll}/u.test(text)) st.lowerStart++;
    if (/[.!?)]$/.test(text)) st.properEnd++;
    if (words <= 6) st.short6++;

    if (words <= 4 && text.length <= 32) {
      const norm = text.toLowerCase().replace(/[\s.!?,;:]+$/g, '').replace(/\s+/g, ' ');
      if (norm.length > 1) inc(b.short, norm);
    }
    {
      const clean = text.toLowerCase().replace(/https?:\/\/\S+/g, ' ').replace(/(?:[a-z]:)?[\\/][^\s]*/g, ' ');
      const uniq = new Set(clean.match(WORD_RE) || []);
      for (const w of uniq) if (w.length >= 3 && !STOPWORDS.has(w) && !w.includes("'")) inc(b.words, w);
    }
  }

  function ingestReplyText(b, text) {
    if (!text) return;
    b.replyWords += countWords(text);
    for (const [key, re] of CLAUDE_PHRASES) {
      const m = text.match(re);
      if (m) b.claude[key] += m.length;
    }
  }

  function addLines(b, s, fp, added, removed) {
    if (isScratchPath(fp)) return;
    b.linesAdded += added;
    b.linesRemoved += removed;
    if (s) s.linesAdded += added;
    const ext = fp ? String(fp).split(/[\\/]/).pop().split('.').pop().toLowerCase() : '';
    const lang = LANGS[ext];
    if (lang && added) {
      inc(b.langs, lang, added);
      if (s) inc(s.langs, lang, added);
    }
  }

  function countCommands(b, cmd) {
    const firstLine = String(cmd).split('\n')[0];
    for (let seg of firstLine.split(/&&|\|\||;|\|/)) {
      seg = seg.trim().replace(/^(?:[A-Z_][A-Z0-9_]*=\S*\s+)+/, '').replace(/^(?:sudo|time|nohup|exec)\s+/, '');
      let w = seg.split(/\s+/)[0];
      if (!w) continue;
      w = w.replace(/^["'&(]+|["')]+$/g, '').split(/[\\/]/).pop().replace(/\.exe$/i, '').toLowerCase();
      if (!w || w === 'cd' || w.length > 24 || /^[-$#{<>0-9@]/.test(w)) continue;
      inc(b.commands, w);
    }
  }

  function ingestTool(b, s, name, input) {
    if (!name) return;
    b.toolCalls++;
    inc(b.tools, name);
    if (s) { s.tools++; inc(s.toolCounts, name); }
    input = input && typeof input === 'object' ? input : {};
    const fp = input.file_path || input.notebook_path || input.path;
    const key = fp ? String(fp).replace(/\\/g, '/').toLowerCase() : null;
    const remember = (text) => { if (key) { if (typeof text === 'string' && text.length <= MAX_TRACKED) fileText.set(key, text); else fileText.delete(key); } };
    const edit = (oldS, newS, all) => {
      const { added, removed } = lineDiff(oldS, newS);
      addLines(b, s, fp, added, removed);
      const cur = key && fileText.get(key);
      if (typeof cur === 'string' && typeof oldS === 'string' && oldS && cur.includes(oldS)) remember(all ? cur.split(oldS).join(newS) : cur.replace(oldS, () => newS));
      else if (key) fileText.delete(key);
    };
    if (name === 'Write' && typeof input.content === 'string') {
      // Rewriting a file Claude wrote before only counts the lines that changed.
      const prev = key ? fileText.get(key) : undefined;
      const { added, removed } = typeof prev === 'string' ? lineDiff(prev, input.content) : { added: lineCount(input.content), removed: 0 };
      addLines(b, s, fp, added, removed);
      remember(input.content);
    } else if (name === 'Edit' && typeof input.new_string === 'string') edit(input.old_string, input.new_string, input.replace_all);
    else if (name === 'MultiEdit' && Array.isArray(input.edits)) { for (const e of input.edits) if (e && typeof e.new_string === 'string') edit(e.old_string, e.new_string, e.replace_all); }
    else if (name === 'NotebookEdit' && typeof input.new_source === 'string') addLines(b, s, fp, lineCount(input.new_source), 0);
    else if (name === 'Read') b.filesRead++;
    if (fp && /^(?:Write|Edit|MultiEdit|NotebookEdit)$/.test(name)) b.files.add(String(fp));
    if ((name === 'Bash' || name === 'PowerShell') && typeof input.command === 'string') countCommands(b, input.command);
    if (name === 'Task' || name === 'Agent') b.agents++;
    if (/^(?:WebSearch|WebFetch|web_search|web_fetch)$/.test(name)) b.webSearches++;
  }

  const projectFromCwd = (cwd) => {
    if (!cwd) return null;
    const parts = String(cwd).split(/[\\/]+/).filter(Boolean);
    const name = parts.length ? parts[parts.length - 1] : null;
    // The desktop app's throwaway "no folder" workspaces aren't projects you'd recognise.
    if (!name || /^scratch-\d{4}-\d{2}-\d{2}-[0-9a-f]+$/i.test(name) || parts.some((p) => p === 'scratch-workspaces')) return null;
    return name;
  };

  /** One parsed line of a Claude Code transcript (~/.claude/projects/**\/*.jsonl). */
  function addCodeEvent(o, ctx = {}) {
    if (!o || typeof o !== 'object') return;
    meta.sources.code = true;
    // The oldest Claude Code event of all, to spot history that Claude Code already deleted.
    if (o.timestamp) { const ts = Date.parse(o.timestamp); if (ts && (!meta.earliestCode || ts < meta.earliestCode)) meta.earliestCode = ts; }
    switch (o.type) {
      case 'ai-title':
        if (o.sessionId && o.aiTitle) (titles.get(o.sessionId) || titles.set(o.sessionId, {}).get(o.sessionId)).ai = o.aiTitle;
        return;
      case 'custom-title':
        if (o.sessionId && o.customTitle) (titles.get(o.sessionId) || titles.set(o.sessionId, {}).get(o.sessionId)).custom = o.customTitle;
        return;
      case 'summary':
        if (o.summary) ctx.summary = o.summary;
        return;
      case 'system':
        if (o.subtype === 'compact_boundary' && o.timestamp && !(o.uuid && seen.has(o.uuid))) {
          if (o.uuid) seen.add(o.uuid);
          bucketFor(Date.parse(o.timestamp)).compactions++;
        }
        return;
      case 'user':
      case 'assistant':
        break;
      default:
        return;
    }
    if (o.uuid) {
      if (seen.has(o.uuid)) return;
      seen.add(o.uuid);
    }
    const ts = Date.parse(o.timestamp);
    if (!Number.isFinite(ts)) return;
    const sid = o.sessionId || ctx.sessionId || 'unknown';
    if (ctx.summary && !titles.has(sid)) titles.set(sid, { ai: ctx.summary });
    const side = !!(o.isSidechain || ctx.subagent);
    const b = bucketFor(ts);
    const s = session(b, 'code:' + sid, { source: 'code', ts, project: projectFromCwd(o.cwd) });
    const msg = o.message || {};

    if (o.type === 'user') {
      // Turns the app or a tool sent on your behalf aren't yours: compaction summaries,
      // scheduled tasks, background-task notices and SDK calls.
      const turn = o.turnOrigin;
      const automated = o.isCompactSummary || o.isVisibleInTranscriptOnly || o.promptSource === 'system'
        || (o.origin && o.origin.kind && o.origin.kind !== 'human')
        || (typeof turn === 'string' && turn !== 'human');
      const content = msg.content;
      const blocks = typeof content === 'string' ? [{ type: 'text', text: content }] : Array.isArray(content) ? content : [];
      for (const block of blocks) {
        if (!block) continue;
        if (block.type === 'image') { b.images++; continue; }
        if (block.type === 'tool_result') { if (block.is_error) b.toolErrors++; continue; }
        if (block.type !== 'text' || typeof block.text !== 'string' || side || o.isMeta || automated) continue;
        // Notes the app adds go first; text you pasted counts, but your own words around it
        // are what we read your style from.
        let text = block.text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '');
        let pasted = '';
        text = text.replace(/<pasted_content\b[^>]*>([\s\S]*?)<\/pasted_content\b[^>]*>/g, (_, inner) => { pasted += inner + '\n'; return ' '; });
        if (!text.trim() && pasted.trim()) text = pasted;
        if (text.startsWith('[Request interrupted by user')) { b.interrupts++; continue; }
        const slash = text.match(/<command-name>\/?([^<\s]+)<\/command-name>/);
        if (slash) { inc(b.slash, '/' + slash[1]); continue; }
        if (/^\s*</.test(text) || text.startsWith('Caveat:') || /^\[(?:Usage limit|Earlier usage)/.test(text)) continue;
        const imgs = text.match(/\[Image[^\]]*\]/g);
        if (imgs) { b.images += imgs.length; text = text.replace(/\[Image[^\]]*\]\s*/g, ''); }
        if (!text.trim()) continue;
        touch(s, ts);
        ingestPrompt(b, s, ts, text);
      }
      return;
    }

    // assistant
    const firstOfMessage = !msg.id || !seenMsg.has(msg.id);
    if (msg.id) seenMsg.add(msg.id);
    const model = msg.model && msg.model !== '<synthetic>' ? msg.model : null;
    if (firstOfMessage) {
      if (model) inc(b.models, model);
      const u = msg.usage;
      if (u) {
        b.tokens.input += u.input_tokens || 0;
        b.tokens.output += u.output_tokens || 0;
        b.tokens.cacheRead += u.cache_read_input_tokens || 0;
        b.tokens.cacheWrite += u.cache_creation_input_tokens || 0;
        if (model) inc(b.modelOut, model, u.output_tokens || 0);
      }
      if (typeof o.thinkingDurationMs === 'number') b.thinkingMs += o.thinkingDurationMs;
    }
    // Claude Code logs every step of a turn as its own message. Only the one that ends the
    // turn (stop_reason end_turn and friends) is a reply you'd recognise. Older logs without
    // stop_reason fall back to counting messages that contain text.
    const stop = msg.stop_reason;
    const hasText = Array.isArray(msg.content) && msg.content.some((c) => c && c.type === 'text' && typeof c.text === 'string' && c.text.trim());
    const isReply = stop ? stop !== 'tool_use' : stop === undefined && hasText;
    const replyKey = msg.id || o.uuid;
    if (!side && isReply && !(replyKey && repliedMsg.has(replyKey))) {
      if (replyKey) repliedMsg.add(replyKey);
      b.replies++;
      s.replies++;
    }
    const content = Array.isArray(msg.content) ? msg.content : typeof msg.content === 'string' ? [{ type: 'text', text: msg.content }] : [];
    for (const block of content) {
      if (!block) continue;
      if (block.type === 'text' && !side) ingestReplyText(b, block.text);
      else if (block.type === 'tool_use') ingestTool(b, s, block.name, block.input);
    }
    if (!side) touch(s, ts);
  }

  /** One conversation from a claude.ai data export (conversations.json). */
  function addChatConversation(conv) {
    if (!conv || typeof conv !== 'object') return;
    meta.sources.chat = true;
    const id = 'chat:' + (conv.uuid || conv.id || Math.random().toString(36).slice(2));
    const title = conv.name || conv.title || conv.summary || '';
    if (title) titles.set(id, { ai: title });
    const msgs = (conv.chat_messages || conv.messages || [])
      .map((m) => ({ m, ts: Date.parse(m.created_at || m.create_time || m.updated_at) }))
      .filter((x) => Number.isFinite(x.ts))
      .sort((a, b) => a.ts - b.ts);
    for (const { m, ts } of msgs) {
      const b = bucketFor(ts);
      const s = session(b, id, { source: 'chat', ts });
      const sender = m.sender || m.role || '';
      const human = sender === 'human' || sender === 'user';
      const blocks = Array.isArray(m.content) ? m.content : [];
      let text = typeof m.text === 'string' && m.text.trim() ? m.text : '';
      if (!text) text = blocks.filter((c) => c && c.type === 'text' && typeof c.text === 'string').map((c) => c.text).join('\n');
      for (const c of blocks) {
        if (!c) continue;
        if (c.type === 'tool_use' && c.name) ingestTool(b, s, c.name, c.input);
        if (c.type === 'thinking' && c.start_timestamp && c.stop_timestamp) {
          const dt = Date.parse(c.stop_timestamp) - Date.parse(c.start_timestamp);
          if (dt > 0 && dt < 3600000) b.thinkingMs += dt;
        }
      }
      touch(s, ts);
      if (human) {
        b.attachments += (m.attachments || []).length + (m.files || []).length;
        if (text.trim()) ingestPrompt(b, s, ts, text);
      } else {
        b.replies++;
        s.replies++;
        ingestReplyText(b, text);
      }
    }
  }

  // First name wins unless forced (an explicit --name beats the export's name).
  function setUserName(name, force = false) {
    if (name && typeof name === 'string' && (force || !meta.name)) meta.name = name.trim().split(/\s+/)[0].slice(0, 24);
  }

  function finish(opts = {}) {
    const withData = [...buckets.values()].filter((b) => b.prompts > 0).map((b) => b.year).sort((a, b) => a - b);
    if (!withData.length) return null;
    const now = new Date();
    let year = Number(opts.year) || now.getFullYear();
    if (!withData.includes(year)) year = withData[withData.length - 1];
    const b = buckets.get(year);
    const stats = summarize(b, { year, yearsAvailable: withData, now, titles, meta });
    // Check the numbers before anyone sees them: repair what's wrong, hide what's empty.
    return checkStats(stats, { now: now.getTime(), cleanupDays: opts.cleanupDays ?? null, firstStart: opts.firstStart ?? null, earliestCode: meta.earliestCode });
  }

  return { addCodeEvent, addChatConversation, setUserName, finish };
}

function summarize(b, { year, yearsAvailable, now, titles, meta }) {
  const sessions = [...b.sessions.values()].filter((s) => s.prompts > 0 || s.replies > 0);
  const titleOf = (s) => {
    const t = titles.get(s.id.replace(/^code:/, '')) || titles.get(s.id) || {};
    return t.custom || t.ai || null;
  };

  // Genres: every session is filed under one, weighted by how many prompts it had.
  const genreAgg = new Map();
  const monthGenre = Array.from({ length: 12 }, () => new Map());
  for (const s of sessions) {
    s.title = titleOf(s);
    s.genre = classifyTopic([[s.title, 3], [s.firstPrompt, 1], [s.project, 1]]);
    const g = genreAgg.get(s.genre) || { sessions: 0, prompts: 0 };
    g.sessions++;
    g.prompts += Math.max(1, s.prompts);
    genreAgg.set(s.genre, g);
    s.months.forEach((n, i) => n && inc(monthGenre[i], s.genre, n));
  }
  const genreTotal = [...genreAgg.values()].reduce((a, g) => a + g.prompts, 0) || 1;
  const genres = [...genreAgg.entries()]
    .sort((a, b) => b[1].prompts - a[1].prompts)
    .map(([id, g]) => ({ id, name: GENRES[id].name, blurb: GENRES[id].blurb, sessions: g.sessions, prompts: g.prompts, share: g.prompts / genreTotal }));

  // Time
  const hours = b.hours;
  const peakHour = hours.indexOf(Math.max(...hours));
  const peakWeekday = b.weekdays.indexOf(Math.max(...b.weekdays));
  const peakMonth = b.months.indexOf(Math.max(...b.months));
  const part = (from, to) => { let n = 0; for (let h = from; h !== to; h = (h + 1) % 24) n += hours[h]; return n; };
  const dayparts = { morning: part(5, 12), afternoon: part(12, 17), evening: part(17, 22), night: part(22, 5) };
  const daypart = Object.entries(dayparts).sort((a, c) => c[1] - a[1])[0][0];

  const start = new Date(year, 0, 1);
  const lastDay = year === now.getFullYear() ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date(year, 11, 31);
  const heat = [];
  let run = 0, best = { length: 0, start: null, end: null }, runStart = null, activeDays = 0;
  let busiestDay = { date: null, prompts: 0 };
  for (let d = new Date(start); d <= lastDay; d.setDate(d.getDate() + 1)) {
    const k = dayKey(d);
    const n = b.days.get(k) || 0;
    heat.push(n);
    if (n > 0) {
      activeDays++;
      if (run === 0) runStart = k;
      run++;
      if (run > best.length) best = { length: run, start: runStart, end: k };
      if (n > busiestDay.prompts) busiestDay = { date: k, prompts: n };
    } else run = 0;
  }

  // Projects (Claude Code) and conversations (claude.ai)
  const projects = new Map();
  for (const s of sessions) {
    if (s.source !== 'code' || !s.project) continue;
    const p = projects.get(s.project) || { name: s.project, sessions: 0, prompts: 0, activeMs: 0, linesAdded: 0, tools: new Map(), langs: new Map(), genres: new Map(), first: s.start, last: s.end };
    p.sessions++;
    p.prompts += s.prompts;
    p.activeMs += s.activeMs;
    p.linesAdded += s.linesAdded;
    for (const [k, v] of s.toolCounts) inc(p.tools, k, v);
    for (const [k, v] of s.langs) inc(p.langs, k, v);
    inc(p.genres, s.genre, Math.max(1, s.prompts));
    p.first = Math.min(p.first, s.start);
    p.last = Math.max(p.last, s.end);
    projects.set(s.project, p);
  }
  const topProjects = [...projects.values()]
    .sort((a, c) => c.prompts - a.prompts || c.activeMs - a.activeMs)
    .slice(0, 5)
    .map((p) => ({
      name: p.name,
      sessions: p.sessions,
      prompts: p.prompts,
      activeMinutes: Math.round(p.activeMs / MINUTE),
      linesAdded: p.linesAdded,
      topTool: (() => { const t = topN(p.tools, 1)[0]; if (!t) return null; const pt = prettyTool(t.name); return pt.server ? `${pt.name} (${pt.server})` : pt.name; })(),
      topLanguage: topN(p.langs, 1)[0]?.name || null,
      genre: topN(p.genres, 1)[0]?.name || 'other',
      first: p.first,
      last: p.last,
    }));
  const topChats = sessions
    .filter((s) => s.source === 'chat')
    .sort((a, c) => c.prompts + c.replies - (a.prompts + a.replies))
    .slice(0, 5)
    .map((s) => ({ title: s.title || 'Untitled chat', messages: s.prompts + s.replies, prompts: s.prompts, activeMinutes: Math.round(s.activeMs / MINUTE), genre: s.genre, first: s.start, last: s.end }));

  const longestSession = sessions.slice().sort((a, c) => c.bestStretchMs - a.bestStretchMs)[0];

  const activeMs = sessions.reduce((a, s) => a + s.activeMs, 0) + sessions.length * MINUTE;
  // mcp__ccd_* are Claude desktop app plumbing, not tools you'd recognise.
  const visibleTools = new Map([...b.tools].filter(([id]) => !/^mcp__ccd_/.test(id)));
  const tools = topN(visibleTools, 12, ([id, count]) => ({ id, ...prettyTool(id), count }));
  const servers = new Map();
  for (const [id, count] of visibleTools) { const t = prettyTool(id); if (t.server) inc(servers, t.server, count); }

  const favorite = topN(b.short, 5, ([text, count]) => ({ text, count }));

  const stats = {
    version: 1,
    year,
    yearsAvailable,
    generatedAt: new Date().toISOString(),
    user: { name: meta.name },
    sources: {
      code: sessions.some((s) => s.source === 'code'),
      chat: sessions.some((s) => s.source === 'chat'),
    },
    totals: {
      prompts: b.prompts,
      promptWords: b.promptWords,
      avgPromptWords: b.prompts ? Math.round(b.promptWords / b.prompts) : 0,
      medianPromptWords: (() => { const a = b.promptLengths.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; })(),
      replies: b.replies,
      replyWords: b.replyWords,
      sessions: sessions.length,
      codeSessions: sessions.filter((s) => s.source === 'code').length,
      chatSessions: sessions.filter((s) => s.source === 'chat').length,
      projects: projects.size,
      activeMinutes: Math.round(activeMs / MINUTE),
      activeDays,
      toolCalls: b.toolCalls,
      toolErrors: b.toolErrors,
      images: b.images,
      attachments: b.attachments,
      interrupts: b.interrupts,
      compactions: b.compactions,
      agents: b.agents,
      webSearches: b.webSearches,
      filesTouched: b.files.size,
      filesRead: b.filesRead,
      linesAdded: b.linesAdded,
      linesRemoved: b.linesRemoved,
      thinkingMinutes: Math.round(b.thinkingMs / MINUTE),
    },
    tokens: { ...b.tokens, total: b.tokens.input + b.tokens.output + b.tokens.cacheRead + b.tokens.cacheWrite },
    time: {
      months: b.months,
      hours,
      weekdays: b.weekdays,
      peakHour,
      peakWeekday,
      peakMonth,
      daypart,
      dayparts,
      busiestDay,
      streak: best,
      heat: { start: dayKey(start), days: heat },
    },
    firstPrompt: b.first,
    lastPrompt: b.last,
    longestPrompt: b.longest,
    longestSession: longestSession
      ? { title: longestSession.title || longestSession.project || 'Untitled', minutes: Math.round(longestSession.bestStretchMs / MINUTE), totalMinutes: Math.round(longestSession.activeMs / MINUTE), prompts: longestSession.prompts, source: longestSession.source }
      : null,
    genres,
    monthGenres: monthGenre.map((m) => (m.size ? topN(m, 1)[0].name : null)),
    projects: topProjects,
    chats: topChats,
    tools,
    servers: topN(servers, 6),
    commands: topN(b.commands, 8),
    slash: topN(b.slash, 5),
    models: (() => {
      // Dated and undated ids of one model ("claude-haiku-4-5-20251001") collapse into one row.
      const merged = new Map();
      for (const [id, count] of b.models) {
        const name = prettyModel(id);
        const m = merged.get(name) || { id, name, messages: 0, outputTokens: 0 };
        m.messages += count;
        m.outputTokens += b.modelOut.get(id) || 0;
        merged.set(name, m);
      }
      return [...merged.values()].sort((a, c) => c.messages - a.messages).slice(0, 6);
    })(),
    languages: topN(b.langs, 8, ([name, lines]) => ({ name, lines })),
    phrases: b.phrases,
    claude: b.claude,
    style: b.style,
    words: topN(b.words, 15, ([word, count]) => ({ word, count })),
    favorites: favorite,
  };
  stats.insights = buildInsights(stats);
  return stats;
}
