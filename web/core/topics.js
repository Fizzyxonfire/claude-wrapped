// Topic "genres". Every conversation/session gets sorted into one, like a playlist.
// Matching is keyword-stem based and runs entirely locally.

export const GENRES = {
  web: {
    name: 'Front-end Funk',
    blurb: 'pixels, divs and the eternal question of centering things',
    keywords: ['website', 'web site', 'landing page', 'frontend', 'front-end', 'html', 'css', 'tailwind', 'react', 'next.js', 'nextjs', 'vue', 'svelte', 'component', 'navbar', 'responsive', 'portfolio', 'webpage', 'web page', 'ui ', 'dom', 'vite', 'browser'],
  },
  code: {
    name: 'Debug-core',
    blurb: 'stack traces, hot fixes and "works on my machine"',
    keywords: ['code', 'bug', 'debug', 'fix', 'error', 'function', 'script', 'python', 'javascript', 'typescript', 'node', 'api', 'sql', 'database', 'deploy', 'build', 'refactor', 'test', 'git', 'docker', 'server', 'backend', 'regex', 'compile', 'cli', 'package', 'install', 'rust', 'golang', 'java', 'kotlin', 'swift', 'android', 'ios', 'app', 'crash', 'exception', 'endpoint', 'repo', 'pull request', 'merge', 'lint', 'algorithm', 'class', 'variable', 'powershell', 'bash', 'terminal'],
  },
  games: {
    name: 'Indie Game Dev Rock',
    blurb: 'hitboxes, spawn points and one more playtest',
    keywords: ['game', 'roblox', 'unity', 'unreal', 'godot', 'player', 'level', 'enemy', 'sprite', 'minecraft', 'npc', 'luau', 'gameplay', 'boss', 'shooter', 'platformer', 'multiplayer', 'fnaf', 'horror', 'inventory', 'quest'],
  },
  ai: {
    name: 'Agentic Synthpop',
    blurb: 'prompts about prompts about prompts',
    keywords: ['prompt', 'llm', 'gpt', 'claude', 'agent', 'mcp', 'model', 'ai ', 'artificial intelligence', 'machine learning', 'neural', 'embedding', 'chatbot', 'skill', 'plugin', 'openai', 'anthropic', 'rag'],
  },
  writing: {
    name: 'Wordsmith Wave',
    blurb: 'drafts, redrafts and the perfect opening line',
    keywords: ['write', 'writing', 'essay', 'email', 'letter', 'story', 'poem', 'blog', 'article', 'rewrite', 'draft', 'cover letter', 'resume', 'cv', 'copy', 'caption', 'speech', 'novel', 'script for', 'translate', 'translation', 'grammar', 'proofread', 'wishes', 'message to', 'reply to', 'linkedin', 'tweet', 'post'],
  },
  learning: {
    name: 'Lo-fi Homework Beats',
    blurb: 'explain it like I have an exam tomorrow',
    keywords: ['explain', 'math', 'homework', 'exam', 'study', 'learn', 'physics', 'chemistry', 'biology', 'history', 'equation', 'calculus', 'proof', 'theorem', 'euler', 'integral', 'derivative', 'geometry', 'algebra', 'probability', 'statistics', 'quiz', 'lecture', 'course', 'tutor', 'what is', 'how does', 'preparation', 'olympiad', 'school', 'university'],
  },
  media: {
    name: 'Studio Shoegaze',
    blurb: 'renders, beats, cuts and keyframes',
    keywords: ['video', 'music', 'song', 'audio', 'animation', 'animate', 'render', 'blender', '3d', 'film', 'edit the', 'trailer', 'intro', 'beat', 'lyrics', 'podcast', 'youtube', 'tiktok', 'reel', 'motion', 'camera', 'shader'],
  },
  design: {
    name: 'Pixel Dream Pop',
    blurb: 'kerning, colour palettes and "make it pop"',
    keywords: ['design', 'logo', 'brand', 'colour', 'color', 'font', 'typography', 'poster', 'figma', 'mockup', 'ux', 'icon', 'illustration', 'layout', 'aesthetic', 'canva', 'slides', 'presentation', 'deck'],
  },
  business: {
    name: 'Hustle Hop',
    blurb: 'pitch decks, pricing pages and big plans',
    keywords: ['business', 'marketing', 'startup', 'sales', 'strategy', 'pitch', 'finance', 'budget', 'invoice', 'meeting', 'product', 'customer', 'client', 'revenue', 'pricing', 'seo', 'growth', 'investor', 'contract', 'legal', 'company', 'brand strategy', 'launch', 'ads', 'campaign'],
  },
  data: {
    name: 'Spreadsheet Soul',
    blurb: 'pivot tables with feelings',
    keywords: ['data', 'analysis', 'analyze', 'research', 'chart', 'excel', 'spreadsheet', 'csv', 'dashboard', 'report', 'compare', 'metrics', 'graph', 'dataset', 'survey', 'sheet'],
  },
  hardware: {
    name: 'Solder Metal',
    blurb: 'blinking LEDs and suspicious burning smells',
    keywords: ['esp32', 'arduino', 'raspberry', 'circuit', 'sensor', 'firmware', 'hardware', '3d print', 'pcb', 'microcontroller', 'voltage', 'led', 'robot', 'servo', 'bluetooth', 'wifi', 'iot', 'drone'],
  },
  life: {
    name: 'Existential Jazz',
    blurb: 'advice, recipes and 1 AM life questions',
    keywords: ['advice', 'relationship', 'health', 'fitness', 'workout', 'diet', 'sleep', 'travel', 'trip', 'recipe', 'cook', 'gift', 'birthday', 'feel', 'mental', 'friend', 'dating', 'meaning', 'life', 'plan my', 'should i', 'career', 'job', 'interview', 'moving', 'apartment', 'pet', 'dog', 'cat'],
  },
  other: {
    name: 'Experimental Noise',
    blurb: 'genre-defying. Unclassifiable. Avant-garde, even.',
    keywords: [],
  },
};

export const GENRE_IDS = Object.keys(GENRES);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MATCHERS = Object.fromEntries(
  Object.entries(GENRES)
    .filter(([, g]) => g.keywords.length)
    .map(([id, g]) => [
      id,
      new RegExp(
        '(?:^|[^\\p{L}\\p{N}])(?:' +
          g.keywords
            // Short keywords must be whole words ("led" shouldn't match "ledger").
            .map((k) => (k.trim().length <= 3 ? escape(k.trim()) + '(?![\\p{L}\\p{N}])' : escape(k)))
            .join('|') +
          ')',
        'giu'
      ),
    ])
);

/** Classify a conversation into a genre id from weighted text signals. */
export function classifyTopic(signals) {
  const scores = {};
  for (const [text, weight] of signals) {
    if (!text) continue;
    const t = ' ' + String(text).toLowerCase().slice(0, 1500) + ' ';
    for (const [id, re] of Object.entries(MATCHERS)) {
      re.lastIndex = 0;
      const hits = t.match(re);
      if (hits) scores[id] = (scores[id] || 0) + Math.min(hits.length, 4) * weight;
    }
  }
  let best = 'other';
  let bestScore = 0;
  for (const id of GENRE_IDS) {
    if ((scores[id] || 0) > bestScore) {
      best = id;
      bestScore = scores[id];
    }
  }
  return best;
}
