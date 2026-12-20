#!/usr/bin/env node
// Claude Wrapped CLI: reads your local Claude Code history (and optionally a
// claude.ai export), crunches it on your machine, and opens your Wrapped.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createAnalyzer } from '../web/core/analyzer.js';
import { ingestJsonl, ingestChatText, ingestUsersText, ingestZip, kindOf } from '../web/core/ingest.js';
import { checkReport } from '../web/core/check.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(here, '..', 'web');
const pkg = JSON.parse(fs.readFileSync(path.join(here, '..', 'package.json'), 'utf8'));

const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code) => (s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const bold = c(1), dim = c(2), coral = c('38;5;209'), cream = c('38;5;230'), lime = c('38;5;156'), pink = c('38;5;212');

const HELP = `
  ${bold(coral('✦ Claude Wrapped'))} ${dim('v' + pkg.version)}
  Your year with Claude, unwrapped. Runs 100% locally.

  ${bold('Usage')}
    npx github:fizzyxonfire/claude-wrapped [options]
    (or, from a downloaded copy:  node bin/unwrap-claude.js [options])

  ${bold('Options')}
    --chat <file>    Add a claude.ai export (.zip or conversations.json)
    --dir <path>     Claude config dir to scan (default: ~/.claude, or $CLAUDE_CONFIG_DIR)
    --year <yyyy>    Which year to wrap (default: this year)
    --name <name>    What to call you
    --port <n>       Local port (default: 4826, or $CLAUDE_WRAPPED_PORT;
                     0 lets your computer pick any free port)
    --no-open        Don't open the browser automatically
    --demo           Skip your data and play the demo
    --check          Print a numbers-only report (no prompts or titles) to share when something looks wrong
    --json           Print the stats as JSON and exit
    --out <file>     Also save the stats JSON to a file
    -h, --help       Show this help
`;

const DEFAULT_PORT = 4826;

function parsePort(value, from) {
  const n = Number(value);
  if (value === undefined || value === '' || !Number.isInteger(n) || n < 0 || n > 65535) {
    console.error(`  ${pink('Invalid port')} from ${from}: ${value ?? '(missing)'}. Use a whole number from 0 to 65535 (0 = pick any free port).`);
    process.exit(1);
  }
  return n;
}

function parseArgs(argv) {
  const envPort = process.env.CLAUDE_WRAPPED_PORT;
  const o = { dirs: [], chats: [], open: true, port: DEFAULT_PORT };
  if (envPort) o.port = parsePort(envPort, 'CLAUDE_WRAPPED_PORT');
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '-h' || a === '--help') o.help = true;
    else if (a === '-v' || a === '--version') o.version = true;
    else if (a === '--chat' || a === '--export') o.chats.push(next());
    else if (a === '--dir') o.dirs.push(next());
    else if (a === '--year') o.year = Number(next());
    else if (a === '--name') o.name = next();
    else if (a === '--port' || a.startsWith('--port=')) o.port = parsePort(a === '--port' ? next() : a.slice('--port='.length), '--port');
    else if (a === '--no-open') o.open = false;
    else if (a === '--demo') o.demo = true;
    else if (a === '--json') o.json = true;
    else if (a === '--check') o.check = true;
    else if (a === '--out') o.out = next();
    else if (!a.startsWith('-') && fs.existsSync(a)) o.chats.push(a);
    else { console.error(`Unknown option: ${a}\n${HELP}`); process.exit(1); }
  }
  return o;
}

function claudeDirs(extra) {
  const home = os.homedir();
  const list = extra.length
    ? extra
    : [
        ...(process.env.CLAUDE_CONFIG_DIR ? process.env.CLAUDE_CONFIG_DIR.split(path.delimiter) : []),
        path.join(home, '.claude'),
        path.join(home, '.config', 'claude'),
      ];
  const seen = new Set();
  return list
    .map((d) => path.resolve(d.replace(/^~(?=$|[\\/])/, home)))
    .filter((d) => (seen.has(d) ? false : seen.add(d)))
    .filter((d) => fs.existsSync(path.join(d, 'projects')) || fs.existsSync(d));
}

// Claude Code deletes transcripts older than cleanupPeriodDays (30 unless changed in settings.json).
function cleanupDays(dirs) {
  for (const d of dirs) {
    try {
      const v = JSON.parse(fs.readFileSync(path.join(d, 'settings.json'), 'utf8')).cleanupPeriodDays;
      if (Number.isFinite(v)) return v;
    } catch { /* no settings file */ }
  }
  return null;
}

// When Claude Code was first started on this computer (~/.claude.json), to tell deleted history from a new user.
function firstStart() {
  try {
    const t = Date.parse(JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude.json'), 'utf8')).firstStartTime);
    return Number.isFinite(t) ? t : null;
  } catch { return null; }
}

function findJsonl(dir) {
  const out = [];
  const root = fs.existsSync(path.join(dir, 'projects')) ? path.join(dir, 'projects') : dir;
  const walk = (d, depth) => {
    if (depth > 6) return;
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (e.name.endsWith('.jsonl')) out.push(p);
    }
  };
  walk(root, 0);
  return out;
}

const QUIPS = [
  'Counting every "please"…', 'Judging your 3 AM prompts (lovingly)…', 'Measuring your em-dash exposure…',
  'Asking Claude how it feels about you…', 'Sorting your chats into genres…', 'Tallying "you\'re absolutely right"…',
  'Wrapping it all up with a bow…',
];

function progress(done, total, bytes) {
  if (!tty) return;
  const w = 28;
  const f = Math.round((done / Math.max(1, total)) * w);
  const quip = QUIPS[Math.min(QUIPS.length - 1, Math.floor((done / Math.max(1, total)) * QUIPS.length))];
  process.stdout.write(`\r  ${coral('█'.repeat(f))}${dim('░'.repeat(w - f))} ${dim(`${done}/${total} · ${(bytes / 1e6).toFixed(0)} MB`)}  ${cream(quip)}\x1b[K`);
}

async function analyze(opts) {
  const analyzer = createAnalyzer();
  const dirs = claudeDirs(opts.dirs);
  const files = dirs.flatMap(findJsonl);
  const totalBytes = files.reduce((a, f) => a + (fs.statSync(f).size || 0), 0);
  let bytes = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const rl = readline.createInterface({ input: fs.createReadStream(f, { encoding: 'utf8' }), crlfDelay: Infinity });
    await ingestJsonl(analyzer, rl, f);
    bytes += fs.statSync(f).size;
    progress(i + 1, files.length, bytes);
  }
  if (files.length && tty) process.stdout.write('\n');

  for (const chat of opts.chats) {
    const p = path.resolve(chat);
    const kind = kindOf(p);
    if (kind === 'zip') {
      const fd = fs.openSync(p, 'r');
      const size = fs.fstatSync(fd).size;
      const src = {
        size,
        read: async (start, end) => {
          const buf = Buffer.alloc(end - start);
          fs.readSync(fd, buf, 0, end - start, start);
          return new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
        },
      };
      await ingestZip(analyzer, src);
      fs.closeSync(fd);
    } else if (fs.statSync(p).isDirectory()) {
      for (const name of ['users.json', 'conversations.json']) {
        const fp = path.join(p, name);
        if (!fs.existsSync(fp)) continue;
        const text = fs.readFileSync(fp, 'utf8');
        name === 'users.json' ? ingestUsersText(analyzer, text) : ingestChatText(analyzer, text);
      }
    } else {
      ingestChatText(analyzer, fs.readFileSync(p, 'utf8'));
    }
  }

  if (opts.name) analyzer.setUserName(opts.name, true);
  else {
    try { analyzer.setUserName(os.userInfo().username); } catch { /* no username available */ }
  }
  return { stats: analyzer.finish({ year: opts.year, cleanupDays: cleanupDays(dirs), firstStart: firstStart() }), files: files.length, dirs, totalBytes };
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
};

function serve(stats, port) {
  const body = stats ? JSON.stringify(stats) : null;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__wrapped/stats.json' && body) {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(body);
    }
    const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.resolve(WEB, '.' + rel);
    if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  // EADDRINUSE: something else is on the port. EACCES: the OS won't let us bind it,
  // which on Windows usually means Hyper-V / WSL / Docker reserved a whole range of ports
  // (see `netsh interface ipv4 show excludedportrange protocol=tcp`). Try a few neighbours,
  // then let the OS hand us any free port (port 0), which is never in a reserved range.
  const RETRYABLE = new Set(['EADDRINUSE', 'EACCES']);
  const candidates = port === 0 ? [0] : [...Array.from({ length: 10 }, (_, i) => port + i).filter((p) => p <= 65535), 0];
  return new Promise((resolve, reject) => {
    const tryNext = (i, firstErr) => {
      const p = candidates[i];
      server.once('error', (e) => {
        if (RETRYABLE.has(e.code) && i + 1 < candidates.length) return tryNext(i + 1, firstErr || e);
        const err = firstErr || e;
        err.message = `couldn't start the local server on port ${port} (${err.code}).\n  ` +
          `Try another port, for example:  --port 8080` +
          (process.platform === 'win32' && err.code === 'EACCES'
            ? `\n  (Windows reserves some port ranges. See them with:  netsh interface ipv4 show excludedportrange protocol=tcp)`
            : '');
        reject(err);
      });
      server.listen(p, '127.0.0.1', () => {
        const actual = server.address().port;
        if (port !== 0 && actual !== port) {
          const why = firstErr?.code === 'EACCES' ? 'is blocked on this computer' : 'is busy';
          console.log(`  ${dim(`Port ${port} ${why}, so I'm using ${actual} instead (choose one with --port <n>).`)}`);
        }
        resolve({ server, port: actual });
      });
    };
    tryNext(0, null);
  });
}

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '""', url] : [url];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true, windowsVerbatimArguments: process.platform === 'win32' }).unref(); } catch { /* print the URL instead */ }
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) return console.log(HELP);
  if (opts.version) return console.log(pkg.version);
  if (!opts.json) console.log(`\n  ${bold(coral('✦ Claude Wrapped'))} ${dim('· your year with Claude, unwrapped · 100% local')}\n`);

  if (opts.demo) {
    const { port } = await serve(null, opts.port);
    const url = `http://localhost:${port}/?demo=1`;
    console.log(`  ${bold('Demo is ready →')} ${coral(url)}\n  ${dim('Press Ctrl+C when you are done.')}\n`);
    if (opts.open) openBrowser(url);
    return;
  }

  const { stats, files, dirs, totalBytes } = await analyze(opts);
  if (opts.check) {
    console.log(checkReport(stats, { version: pkg.version, node: process.version, platform: process.platform, files, bytes: totalBytes }));
    return;
  }
  if (!stats) {
    console.error(`  ${pink('Hmm, no Claude history found.')}
  Looked in: ${dirs.length ? dirs.join(', ') : '~/.claude (not found)'}${files ? ` (${files} files, but nothing with prompts)` : ''}

  • Using Claude Code? Run the same command again, adding  ${bold('--dir /path/to/.claude')}
  • Using claude.ai? Export your data (Settings → Privacy → Export data), then run it again, adding
      ${bold('--chat ~/Downloads/your-export.zip')}
`);
    process.exit(1);
  }
  if (opts.out) fs.writeFileSync(opts.out, JSON.stringify(stats, null, 2));
  if (opts.json) return console.log(JSON.stringify(stats, null, 2));

  const t = stats.totals;
  console.log(`  ${dim('Your ' + stats.year + ' so far:')}
  ${lime('✦')} ${bold(fmt(t.prompts))} prompts across ${bold(fmt(t.sessions))} sessions
  ${lime('✦')} ${bold(fmt(t.activeMinutes))} minutes together
  ${lime('✦')} top genre: ${bold(stats.genres[0]?.name || '—')}
  ${lime('✦')} you are… ${dim("(no spoilers, it's in the browser)")}
`);
  for (const n of stats.checks?.notes || []) console.log(`  ${pink(n)}\n`);
  const { port } = await serve(stats, opts.port);
  const url = `http://localhost:${port}/`;
  console.log(`  ${bold('Your Wrapped is ready →')} ${coral(url)}\n  ${dim('Press Ctrl+C when you are done.')}\n`);
  if (opts.open) openBrowser(url);
}

main().catch((e) => {
  console.error('\n  Something went wrong:', e?.message || e);
  process.exit(1);
});
