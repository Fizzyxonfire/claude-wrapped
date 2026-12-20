<div align="center">

<img src="web/assets/favicon.svg" width="88" alt="">

# Claude Wrapped

**Your year with Claude, unwrapped.**

Every prompt, every late-night fix, every "please", turned into a story you'll actually want to share.
A Wrapped-style year in review for **Claude Code** and **claude.ai**. It runs entirely on your own computer.

**[Open the website](https://fizzyxonfire.github.io/claude-wrapped/)** · **[Watch the demo](https://fizzyxonfire.github.io/claude-wrapped/?demo=1)** · [How to use it](#how-to-get-your-wrapped) · [Troubleshooting](#troubleshooting)

<img src="docs/slide-persona.png" width="210" alt="Your Claude persona">&nbsp;
<img src="docs/slide-cards.png" width="210" alt="Top projects as trading cards">&nbsp;
<img src="docs/slide-lineup.png" width="210" alt="Claude Fest lineup poster">&nbsp;
<img src="docs/slide-receipt.png" width="210" alt="Your year as a receipt">

</div>

---

## How to get your Wrapped

First, pick the option that matches how you use Claude:

| I use… | Do this | Takes |
|---|---|---|
| **Claude Code** (in the terminal, the desktop app's Code tab, or an IDE) | [Option 1: one command](#option-1-claude-code-one-command) | 1 minute |
| **claude.ai** (chatting in the browser, desktop or mobile app) | [Option 2: export your chats](#option-2-claudeai-export-your-chats) | Depends on the export email |
| **Both** | [Option 3: combine them](#option-3-both-claude-code-and-claudeai) | 2 minutes |
| **Claude Code**, but I'd rather not use a terminal | [Option 4: the website](#option-4-claude-code-without-a-terminal) | 1 minute |
| I just want to see what it looks like | [Watch the demo](https://fizzyxonfire.github.io/claude-wrapped/?demo=1) | 0 minutes |

> 🔒 **Your data never leaves your computer.** There's no server and no account, and nothing is uploaded. [More about privacy](#privacy).

### Option 1: Claude Code (one command)

You need **Node.js 18.17 or newer** and **Git**. If you use Claude Code, you almost certainly have both already.

1. **Open a terminal.**
   - **macOS:** press <kbd>⌘ Cmd</kbd> + <kbd>Space</kbd>, type `Terminal`, press <kbd>Enter</kbd>.
   - **Windows:** press the <kbd>⊞ Win</kbd> key, type `Terminal` (or `PowerShell`), press <kbd>Enter</kbd>.
   - **Linux:** open your usual terminal app.

2. **Check that Node.js is installed.** Type this and press <kbd>Enter</kbd>:

   ```bash
   node --version
   ```

   You should see something like `v22.11.0`. If you get an error, or a version lower than `v18.17`, install the **LTS** version from [nodejs.org](https://nodejs.org), then close the terminal and open a new one.

3. **Run Claude Wrapped.** Copy this line, paste it into the terminal and press <kbd>Enter</kbd>:

   ```bash
   npx github:fizzyxonfire/claude-wrapped
   ```

   The first time, npm asks `Ok to proceed? (y)`. Type `y` and press <kbd>Enter</kbd>.

4. **Wait a few seconds.** You'll see a progress bar while it reads your history, then a short teaser of your stats. Your browser opens on its own at `http://localhost:4826`. If it doesn't, copy that address from the terminal into your browser.

5. **Tap the gift** 🎁 and turn your sound on. [Here's how to move through the story](#watching-your-wrapped).

6. **When you're done,** go back to the terminal and press <kbd>Ctrl</kbd> + <kbd>C</kbd> to stop it.

### Option 2: claude.ai (export your chats)

**Step 1: request your data from Claude.**

1. Go to [claude.ai](https://claude.ai) and sign in.
2. Open **Settings** (click your name or initials in the bottom-left corner).
3. Go to **Privacy** and click **Export data**.
4. Anthropic emails you a download link. It can take a little while. Download the `.zip` file it links to, and **don't unzip it**.

**Step 2: open your Wrapped.** Choose whichever is easier for you:

- **No install (easiest):** go to **[fizzyxonfire.github.io/claude-wrapped](https://fizzyxonfire.github.io/claude-wrapped/)** and drag the `.zip` onto the **Drop your export** box (or click the box and choose the file). Your browser reads the file itself, so nothing gets uploaded.
- **With the terminal:** follow [Option 1](#option-1-claude-code-one-command), but add `--chat` and the path to your zip at the end of the command:

  ```bash
  npx github:fizzyxonfire/claude-wrapped --chat ~/Downloads/your-export.zip
  ```

  > 💡 You don't have to type the path. Type the command up to `--chat ` (with a space at the end), then drag the zip file into the terminal window and the path appears.

### Option 3: Both Claude Code and claude.ai

Get your claude.ai export first ([Option 2, step 1](#option-2-claudeai-export-your-chats)), then run:

```bash
npx github:fizzyxonfire/claude-wrapped --chat ~/Downloads/your-export.zip
```

This picks up your Claude Code history automatically and adds your claude.ai chats, so you get one Wrapped that covers both.

### Option 4: Claude Code without a terminal

1. Go to **[fizzyxonfire.github.io/claude-wrapped](https://fizzyxonfire.github.io/claude-wrapped/)** in Chrome, Edge, Firefox or Safari (a recent version).
2. In the **Claude Code** box, click **Choose ~/.claude folder**.
3. Select the `.claude` folder in your home folder:
   - **Windows:** `C:\Users\<your name>\.claude`
   - **macOS:** `/Users/<your name>/.claude`. It's hidden: press <kbd>⌘ Cmd</kbd> + <kbd>Shift</kbd> + <kbd>.</kbd> in the file picker to show it.
   - **Linux:** `/home/<your name>/.claude`
4. Your browser may ask whether to let the site see the files. Click **Upload**. Despite the name, nothing is sent anywhere: the page reads the files inside your browser.

You can also drag the `.claude` folder straight onto the page.

## Watching your Wrapped

It plays like stories on Instagram or Spotify: each screen moves on by itself after a few seconds.

| To… | On a phone | On a computer |
|---|---|---|
| Go to the next screen | Tap the right side | <kbd>→</kbd> or click the right side |
| Go back | Tap the left side | <kbd>←</kbd> or click the left side |
| Pause | Press and hold | <kbd>Space</kbd>, or the ⏸ button |
| Mute or unmute the music | 🔊 button | <kbd>M</kbd> |
| Close | ✕ button | <kbd>Esc</kbd> |

The **pop quiz** waits until you pick an answer. On the **last screen** you can:

- **Save image**: downloads a 1080×1920 picture of your Wrapped, sized for Instagram, TikTok and WhatsApp stories.
- **Share**: opens your device's share menu. If your browser doesn't have one, it copies the image instead (or saves it).
- **Replay**: watch it all again from the start.

## What's inside

Up to 30 screens, with page transitions (iris, blinds, 3D flips, wipes), music that's generated live in your browser, and plenty of jokes at your expense:

| | |
|---|---|
| **Your opening line** | The first prompt you sent this year, typed out again |
| **Time together** | Your minutes with Claude, compared to watching all the Lord of the Rings films back to back |
| **The word count** | How many novels Claude wrote you, measured in copies of *The Great Gatsby* |
| **Tokens** | Billions of them, and how many were Claude re-reading your code |
| **Time machine** | Your year month by month, your peak hour and your longest streak |
| **The longest break** | The stretch of days you didn't prompt at all, and your comeback |
| **Weekly rhythm** | Which days you showed up, and whether you're a weekend warrior |
| **The marathon** | Your longest session, on a stopwatch |
| **Pop quiz** | Guess your #1 genre before it's revealed |
| **Your genres** | Your chats sorted into genres like *Debug-core*, *Front-end Funk* and *Existential Jazz* |
| **Claude Fest** | A festival poster headlined by your models, tools and languages |
| **On repeat** | Claude's most-played tools, plus your favorite shell command |
| **Trading cards** | Your top projects as holographic cards (move your mouse over them) |
| **The manners report** | How many times you said please, thanks and sorry to an AI |
| **Claude's catchphrase** | How often you heard "You're absolutely right", plus the em-dash count |
| **Prompting age** | How old your prompts sound, with the evidence |
| **Your Claude place** | A postcard from the city your prompts feel like |
| **Your year as a book** | The novel your year would be (*Of Mice and Meshes*, anyone?) |
| **The latest line** | Your most recent prompt, the bookend to your opening line |
| **Your persona** | One of 13, from *The 3 AM Wizard* to *The Ruthless Editor*, plus a "rising sign" for your second-strongest trait |
| **Your signature** | A drawing of your hours, months and days that's unique to you, with its own edition number |
| **The receipt** | Your whole year, itemized |

Some screens only appear when they fit your data. Someone who only uses claude.ai won't get a "lines of code" screen, for example, and you only get "The longest break" if you took one. Much of the wording also changes from person to person, so two Wrappeds rarely read the same.

Press the pause button (or space) and it turns into a small "Paused" pill in the corner. Press and hold anywhere on the slide to pause and hide the controls while you look.

## Privacy

Your Claude history is personal, so Claude Wrapped is built so it never leaves your computer:

- **No server.** The terminal version only serves the page to your own computer (`127.0.0.1`). The website is a plain static page, and your files are read by your own browser.
- **No uploads, accounts, analytics or tracking.** The only things fetched from the internet are the page itself and its fonts (from Google Fonts).
- **Nothing is saved.** Close the tab and it's gone. The share image is created on your device and only goes where you send it.
- **You can check.** It's open source. Everything that touches your data is in [`web/core`](web/core).

## Troubleshooting

<details>
<summary><b><code>node</code> or <code>npx</code> is "not recognized" / "command not found"</b></summary>

Node.js isn't installed, or the terminal was open before you installed it. Install the **LTS** version from [nodejs.org](https://nodejs.org), then close the terminal and open a new one.
</details>

<details>
<summary><b>Windows: "running scripts is disabled on this system"</b></summary>

PowerShell is blocking `npx`. Use `npx.cmd` instead; it does exactly the same thing:

```powershell
npx.cmd github:fizzyxonfire/claude-wrapped
```
</details>

<details>
<summary><b>"git" errors, or "spawn git ENOENT"</b></summary>

Installing straight from GitHub needs Git. Either install it from [git-scm.com](https://git-scm.com), or use the download option:

1. On this page, click the green **Code** button → **Download ZIP**, and unzip it.
2. Open a terminal in the unzipped folder. On Windows, right-click inside the folder and choose **Open in Terminal**. On macOS, right-click the folder and choose **New Terminal at Folder**.
3. Run:
   ```bash
   node bin/unwrap-claude.js
   ```
   All the options below work here too, for example `node bin/unwrap-claude.js --chat ~/Downloads/your-export.zip`.
</details>

<details>
<summary><b>"Hmm, no Claude history found"</b></summary>

Claude Code keeps its history in the `.claude` folder in your home folder. If yours is somewhere else, tell Claude Wrapped where it is:

```bash
npx github:fizzyxonfire/claude-wrapped --dir /path/to/.claude
```

If you only use claude.ai, you need an export instead: see [Option 2](#option-2-claudeai-export-your-chats).
</details>

<details>
<summary><b>Some numbers look wrong, or show 0</b></summary>

Claude Wrapped checks its own numbers before showing them. It compares figures that have to agree (for example, failed tool calls can't outnumber tool calls, and you can't have more active days than the year has had so far). It fixes what it can, and skips a slide rather than show you an empty or impossible number. The check is plain arithmetic: it takes milliseconds and runs on your computer.

If something still looks off, run the same command with `--check` added:

```bash
npx github:fizzyxonfire/claude-wrapped --check
```

It prints a short report with numbers only: no prompts, no chat titles, no names. Paste it into a [GitHub issue](https://github.com/fizzyxonfire/claude-wrapped/issues) and say which screen looked wrong.
</details>

<details>
<summary><b>My year looks shorter than it should</b></summary>

Claude Wrapped can only count history that's still on your computer. By default, Claude Code deletes conversation transcripts after 30 days. To keep them longer, set `cleanupPeriodDays` in your Claude Code settings (`~/.claude/settings.json`). For claude.ai, request a new export so it includes your latest chats.
</details>

<details>
<summary><b>The browser didn't open</b></summary>

Copy the `http://localhost:…` address the terminal printed into any browser. If you're on a remote machine over SSH, add `--no-open`, and forward the port or use the [website](https://fizzyxonfire.github.io/claude-wrapped/) instead.
</details>

<details>
<summary><b>"permission denied" or "address in use" on a port</b></summary>

Some computers block certain ports. Windows often reserves whole ranges of them for Hyper-V, WSL or Docker, and that shows up as `listen EACCES: permission denied 127.0.0.1:4826`. Claude Wrapped now moves to a free port on its own, but you can also pick one yourself:

```bash
npx github:fizzyxonfire/claude-wrapped --port 8080
```

Or set `CLAUDE_WRAPPED_PORT=8080` in your environment. On Windows, `netsh interface ipv4 show excludedportrange protocol=tcp` lists the ports it has reserved.
</details>

<details>
<summary><b>There's no sound</b></summary>

Check the 🔊 button in the top corner (or press <kbd>M</kbd>) and your device volume. On iPhone, also flip the silent switch off.
</details>

<details>
<summary><b>Can I see last year's Wrapped?</b></summary>

Yes, if the history is still there: add `--year 2025` to the command. The website automatically shows the most recent year in your files.
</details>

## All options

Add any of these to the end of the command:

| Option | What it does |
|---|---|
| `--chat <file>` | Add a claude.ai export: the `.zip`, the unzipped folder, or `conversations.json` |
| `--dir <path>` | Where your Claude Code history is (default: `~/.claude`, or `$CLAUDE_CONFIG_DIR`) |
| `--year <yyyy>` | Which year to wrap (default: this year) |
| `--name <name>` | What to call you (default: your computer's user name, or the name in your claude.ai export) |
| `--port <n>` | Which local port to use (default: 4826, or `$CLAUDE_WRAPPED_PORT`). If it's taken or blocked, it tries the next few and then any free port. `0` means any free port |
| `--no-open` | Don't open the browser automatically |
| `--demo` | Ignore your data and play the demo |
| `--check` | Print a numbers-only report (no prompts, titles or names) to share when something looks wrong |
| `--json` | Print the raw stats as JSON and exit |
| `--out <file>` | Also save the raw stats to a JSON file |
| `--help` | Show all of this in the terminal |

Example: `npx github:fizzyxonfire/claude-wrapped --name Sam --year 2026`

## How it works

```
bin/unwrap-claude.js   The terminal command: finds your history, analyzes it, serves the page locally
web/core/              The analysis. No dependencies; runs in Node, browsers and web workers
  analyzer.js          Turns history into per-year stats
  check.js             Checks those stats add up before any slide shows them
  ingest.js            Reads Claude Code .jsonl files, claude.ai .json files and .zip exports
  zip.js               A tiny ZIP reader
  topics.js            Sorts conversations into genres
  insights.js          Personas, prompting age, places and book titles
  demo.js              Makes up Alex's year for the demo
web/js/                The experience: player, slides, transitions, soundtrack, share image
```

There's no build step and no dependencies. The music is synthesized with the Web Audio API, and the share image is drawn on a canvas.

**What gets counted:** Claude Code saves one `.jsonl` file per session in `~/.claude/projects/`. Your prompts are the messages you typed; tool output, slash commands and system notes are skipped. Claude's replies are counted once each, even though they're saved in pieces. "Time together" adds up each session's active stretches, and breaks of 15 minutes or more don't count. Huge pastes (300+ words) count as prompts, but they're left out of your vocabulary stats so a pasted log doesn't become your "favorite word".

## Contributing

Ideas welcome: new screens, more personas and genres, translations, support for more Claude apps.

```bash
git clone https://github.com/fizzyxonfire/claude-wrapped.git
cd claude-wrapped
npm run demo     # play the demo
npm start        # use your own data
npm test         # run the tests (no install needed)
```

While working on a screen, add `?slide=<id>` to the address to jump straight to it, for example `http://localhost:4826/?demo=1&slide=persona`. Slide ids are in [`web/js/slides.js`](web/js/slides.js). To add a screen, add a `{ id, duration, transition, theme, html, enter }` object in `buildSlides()`, and skip it when it doesn't fit someone's data.

### Host your own copy

The `web/` folder is a static website. This repo includes a GitHub Actions workflow that publishes it to GitHub Pages: in your fork, go to **Settings → Pages**, set **Source** to **GitHub Actions**, and push to `main`.

---

<sub>Claude Wrapped is an unofficial fan project. It is not affiliated with, sponsored or endorsed by Anthropic or Spotify. "Claude" is a trademark of Anthropic. The Wrapped-style format is a love letter to the year-in-review genre. Made with Claude.</sub>

## License

[MIT](LICENSE)
