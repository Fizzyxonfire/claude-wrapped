// Synthesizes a believable year for "Alex" and runs it through the real analyzer,
// so the demo exercises exactly the same code path as your own data.
import { createAnalyzer } from './analyzer.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PROJECTS = [
  { name: 'pixel-dungeon', w: 9, ext: ['ts', 'json', 'glsl'], titles: ['Fix enemy pathfinding through doors', 'Add boss fight phase two', 'Procedural dungeon room generator', 'Player inventory drag and drop', 'Make the slime enemy less annoying'] },
  { name: 'moonbase-api', w: 7, ext: ['py', 'sql', 'yaml'], titles: ['Debug auth token refresh bug', 'Refactor database migrations', 'Add rate limiting to the API', 'Fix flaky integration test', 'Speed up the slow search endpoint'] },
  { name: 'portfolio-site', w: 5, ext: ['tsx', 'css', 'html'], titles: ['Landing page hero animation', 'Make the navbar responsive', 'Dark mode toggle for portfolio', 'Center the div (again)'] },
  { name: 'thesis-notes', w: 3, ext: ['md', 'tex', 'py'], titles: ['Explain Bayesian inference like I have an exam tomorrow', 'Statistics homework: probability distributions', 'Study plan for final exams'] },
  { name: 'plant-bot', w: 2, ext: ['ino', 'cpp'], titles: ['ESP32 soil moisture sensor wiring', 'Arduino firmware keeps crashing'] },
];
const CHATS = [
  'Rewrite my cover letter so it sounds less desperate', 'Birthday message for my grandma', 'Plan a 4-day trip to Lisbon', 'What should I cook with leftover rice',
  'Explain how vaccines work', 'Pitch deck for a houseplant subscription startup', 'Write a poem about my cat ignoring me', 'Should I learn Rust or Go next',
  'Marketing copy for the indie game launch', 'Help me write a difficult email to my landlord', 'Workout plan that fits a busy week', 'Analyze my monthly budget spreadsheet',
];
const PROMPTS = [
  'fix the failing test in {f}', 'why is this returning undefined??', 'please refactor {f} into smaller functions', 'continue', 'yes', 'continue', 'go ahead',
  'wait, actually use a map instead of an array', 'thanks! now add dark mode please', 'can you explain what this regex does?', 'no, revert that last change',
  'still not working, same error as before', 'ok this is amazing, thank you', 'make it faster pls', 'add tests for the edge cases please', 'lol it worked',
  'actually, let\'s rename it to something clearer', 'why does it crash only on mobile?', 'fix', 'perfect. commit it', 'how would you structure this?',
  'Please write a detailed plan before touching any code. I want the inventory system to support stacking, splitting and drag and drop, and it has to work with the save system we built last week. Think about edge cases first.',
  'hmm wait', 'can we make the animation feel more premium?', 'continue', 'yes do it', 'sorry, I meant the other file', 'love it!! 🔥',
];
const REPLIES = [
  "You're absolutely right — the issue is in the loop condition. Let me fix that.",
  'Good catch — let me take a look at the test output first.',
  'Done! I refactored the module into three smaller functions — each one now does a single thing.',
  'Let me check how this is wired up before changing anything.',
  "Here's what was happening: the promise resolved before the state updated — so the component rendered stale data.",
  "Perfect! All 42 tests pass now. Here's a summary of what changed.",
];

export function buildDemoStats(year = new Date().getFullYear()) {
  const r = rng(1337);
  const an = createAnalyzer();
  an.setUserName('Alex');
  const pickW = (arr) => { const tot = arr.reduce((a, x) => a + x.w, 0); let v = r() * tot; for (const x of arr) if ((v -= x.w) <= 0) return x; return arr[0]; };
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const hourDist = [3, 2, 1, 0, 0, 0, 0, 1, 2, 3, 5, 6, 4, 4, 6, 7, 6, 5, 4, 5, 7, 8, 9, 7];
  const hourPick = () => { const tot = hourDist.reduce((a, b) => a + b, 0); let v = r() * tot; for (let h = 0; h < 24; h++) if ((v -= hourDist[h]) <= 0) return h; return 22; };
  const now = new Date();
  const end = year === now.getFullYear() ? now : new Date(year, 11, 31, 23, 59);
  let uuid = 0;
  const id = () => `demo-${++uuid}`;

  for (let d = new Date(year, 0, 1); d <= end; d.setDate(d.getDate() + 1)) {
    const month = d.getMonth();
    const ramp = 0.35 + month * 0.06 + (month === 9 ? 0.35 : 0);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    if (r() > ramp * (weekend ? 0.75 : 1)) continue;
    const sessions = 1 + (r() < 0.3 ? 1 : 0) + (r() < 0.08 ? 2 : 0);
    for (let si = 0; si < sessions; si++) {
      const chat = r() < 0.28;
      const start = new Date(d);
      start.setHours(hourPick(), Math.floor(r() * 60), Math.floor(r() * 60));
      let t = start.getTime();
      if (chat) {
        const msgs = [];
        const turns = 2 + Math.floor(r() * 9);
        for (let i = 0; i < turns; i++) {
          msgs.push({ uuid: id(), sender: 'human', text: i === 0 ? pick(CHATS) : pick(PROMPTS).replace('{f}', 'the intro'), created_at: new Date(t).toISOString(), attachments: r() < 0.1 ? [{ file_name: 'notes.txt' }] : [], files: [] });
          t += 20000 + r() * 60000;
          msgs.push({ uuid: id(), sender: 'assistant', text: pick(REPLIES) + ' ' + 'Here are a few options to consider. '.repeat(6 + Math.floor(r() * 30)), created_at: new Date(t).toISOString() });
          t += 60000 + r() * 240000;
        }
        an.addChatConversation({ uuid: id(), name: pick(CHATS), created_at: start.toISOString(), chat_messages: msgs });
        continue;
      }
      const p = pickW(PROJECTS);
      const sid = id();
      const cwd = `/Users/alex/code/${p.name}`;
      an.addCodeEvent({ type: 'ai-title', sessionId: sid, aiTitle: pick(p.titles) });
      const turns = 3 + Math.floor(r() * 22);
      for (let i = 0; i < turns; i++) {
        const f = `src/${pick(['main', 'player', 'utils', 'api', 'store', 'index', 'render'])}.${pick(p.ext)}`;
        const text = i === 0 ? pick(p.titles) : pick(PROMPTS).replace('{f}', f);
        an.addCodeEvent({ type: 'user', uuid: id(), sessionId: sid, cwd, timestamp: new Date(t).toISOString(), message: { role: 'user', content: text } });
        if (r() < 0.04) an.addCodeEvent({ type: 'user', uuid: id(), sessionId: sid, cwd, timestamp: new Date(t + 5000).toISOString(), message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user]' }] } });
        const steps = 1 + Math.floor(r() * 7);
        for (let k = 0; k < steps; k++) {
          t += 4000 + r() * 30000;
          const tool = pick(['Edit', 'Edit', 'Read', 'Read', 'Bash', 'Bash', 'Write', 'Grep', 'Glob', 'WebSearch', 'Task']);
          const input =
            tool === 'Edit' ? { file_path: f, old_string: 'a\nb', new_string: Array.from({ length: 3 + Math.floor(r() * 30) }, () => 'x').join('\n') }
            : tool === 'Write' ? { file_path: f, content: Array.from({ length: 20 + Math.floor(r() * 160) }, () => 'y').join('\n') }
            : tool === 'Bash' ? { command: pick(['npm test', 'git status', 'npm run build', 'git diff', 'python -m pytest', 'ls -la', 'node scripts/check.js', 'git add -A && git commit -m "wip"']) }
            : { file_path: f, pattern: 'TODO' };
          const mid = id();
          an.addCodeEvent({
            type: 'assistant', uuid: id(), sessionId: sid, cwd, timestamp: new Date(t).toISOString(),
            message: {
              id: mid, model: r() < 0.62 ? 'claude-opus-5-5' : r() < 0.7 ? 'claude-sonnet-5-5' : 'claude-haiku-5-5',
              content: [...(k === steps - 1 ? [{ type: 'text', text: pick(REPLIES) }] : []), { type: 'tool_use', name: tool, input }],
              usage: { input_tokens: 40, output_tokens: 300 + Math.floor(r() * 2500), cache_read_input_tokens: 40000 + Math.floor(r() * 160000), cache_creation_input_tokens: Math.floor(r() * 8000) },
            },
            thinkingDurationMs: r() < 0.4 ? Math.floor(r() * 20000) : undefined,
          });
        }
        t += 30000 + r() * 200000;
      }
      if (r() < 0.05) an.addCodeEvent({ type: 'system', subtype: 'compact_boundary', uuid: id(), timestamp: new Date(t).toISOString() });
    }
  }
  return an.finish({ year });
}
