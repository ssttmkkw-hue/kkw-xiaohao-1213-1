// Optional companion server for the Explorable Novels.
//   • serves the static site (so one process is enough for a demo)
//   • /api/health      → which capabilities are live
//   • /api/intent      → free-text → ONE action from the game's own vocabulary (+ optional in-character line)
//   • /api/chronicle   → a literary rewrite of the player's chapter, from facts only
//   • /api/tts         → dynamic speech for text that was not pre-baked (DashScope qwen-tts)
//
// Keys live ONLY in environment variables on this machine; the browser never sees them.
//   ANTHROPIC_API_KEY  → Claude (official SDK: `npm i` in this folder)        [outside mainland China]
//   DASHSCOPE_API_KEY  → Qwen chat + qwen-tts via Alibaba Cloud DashScope     [reachable from mainland China]
//   LLM_PROVIDER=anthropic|dashscope (optional; default: whichever key exists, Anthropic first)
//   LLM_PROVIDER=mock → offline stand-in for testing the plumbing
//   PORT=8787  ALLOW_ORIGIN=https://your.site (optional CORS)
//
// The AI never changes the world: it may only *propose* an action, which the game's rule engine
// (engine/state.js Executor) then accepts or refuses. A proposal outside the allowed vocabulary is dropped here
// and again in the browser.
//
// STATUS: written against the documented APIs but NOT exercised end-to-end in this repository's
// environment (no keys were available). The games run fully without this server.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const PORT = +process.env.PORT || 8787;
const PROVIDER = process.env.LLM_PROVIDER || (process.env.ANTHROPIC_API_KEY ? 'anthropic' : process.env.DASHSCOPE_API_KEY ? 'dashscope' : null);
const TTS = !!process.env.DASHSCOPE_API_KEY;
const { PERSONA } = await import('../works/fog-harbor/content.js');

// ───────── LLM adapters: (system, user, schema) → parsed JSON ─────────
let anthropic = null;
async function askClaude(system, user, schema) {
  if (!anthropic) { const { default: Anthropic } = await import('@anthropic-ai/sdk'); anthropic = new Anthropic(); }
  const r = await anthropic.beta.messages.create({
    model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
    max_tokens: 4000,
    system,
    messages: [{ role: 'user', content: user }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema } }, // low effort: an NPC reply must feel immediate
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',          // a declined request is re-run on a fallback model
  });
  if (r.stop_reason === 'refusal') return null;
  const block = r.content.find(b => b.type === 'text');
  return block ? JSON.parse(block.text) : null;
}
async function askQwen(system, user) {
  const r = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', {
    method: 'POST', headers: { authorization: 'Bearer ' + process.env.DASHSCOPE_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.QWEN_MODEL || 'qwen-plus', response_format: { type: 'json_object' }, temperature: 0.7,
      messages: [{ role: 'system', content: system + '\nReply with a single JSON object only.' }, { role: 'user', content: user }] }),
  });
  if (!r.ok) throw new Error('dashscope ' + r.status);
  const j = await r.json();
  return JSON.parse(j.choices[0].message.content);
}
// LLM_PROVIDER=mock: no network, deterministic answers — for testing the plumbing end to end without a key.
async function askMock(system, user, schema) {
  const u = JSON.parse(user);
  if (schema === CHRONICLE_SCHEMA) return { text: '（mock）' + u.facts.map(f => f.type).join('，') };
  return { action: { verb: 'talk', target: u.focus || null, item: null, topic: null, place: null }, say: '(mock) ' + u.player_text };
}
const ask = (system, user, schema) => (PROVIDER === 'anthropic' ? askClaude(system, user, schema) : PROVIDER === 'mock' ? askMock(system, user, schema) : askQwen(system, user));

// ───────── endpoints ─────────
const INTENT_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['action', 'say'],
  properties: {
    action: { type: 'object', additionalProperties: false, required: ['verb', 'target', 'item', 'topic', 'place'],
      properties: { verb: { type: 'string' }, target: { type: ['string', 'null'] }, item: { type: ['string', 'null'] }, topic: { type: ['string', 'null'] }, place: { type: ['string', 'null'] } } },
    say: { type: ['string', 'null'] },
  },
};
async function intent({ text, ctx = {}, allowed = {} }) {
  const lang = ctx.lang === 'en' ? 'English' : 'Simplified Chinese';
  const present = (ctx.present || []).filter(id => PERSONA[id]);
  const system = [
    'You translate a player\'s free-text intention in an interactive novel into exactly one game action.',
    `Allowed verbs: ${(allowed.verbs || []).join(', ')}. Allowed entity ids: ${(allowed.entities || []).join(', ')}.`,
    'Use null for fields that do not apply. If nothing fits, use verb "unknown". Never invent entities or verbs.',
    'You do not decide whether the action succeeds; the game\'s rules do. Do not narrate outcomes or new facts.',
    'If (and only if) the verb is "talk" or "unknown" and a character is present, "say" may hold that character\'s short in-character reply',
    `(1–2 sentences, ${lang}) that reveals nothing the character does not know, given the state below. Otherwise "say" is null.`,
    present.length ? 'Characters present:\n' + present.map(id => `- ${id}: ${PERSONA[id]}`).join('\n') : 'No one is present.',
  ].join('\n');
  const user = JSON.stringify({ player_text: String(text).slice(0, 300), place: ctx.place, focus: ctx.focus, inventory: ctx.inventory, time: ctx.time, npcs: ctx.npcs });
  const out = await ask(system, user, INTENT_SCHEMA);
  if (!out || !out.action || !(allowed.verbs || []).includes(out.action.verb)) return { action: null };
  for (const k of ['target', 'item', 'topic', 'place']) if (out.action[k] && !(allowed.entities || []).includes(out.action[k])) out.action[k] = null;
  return { action: out.action, say: typeof out.say === 'string' ? out.say.slice(0, 200) : null };
}
const CHRONICLE_SCHEMA = { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } };
async function chronicle({ facts = [], lang = 'zh', style = '' }) {
  const system = [
    'You are the narrator of a literary novel rewriting one chapter from a list of facts about what the reader actually did.',
    'Hard rules: use only the people, places, objects and events in the facts; do not add events, outcomes, dialogue that changes facts, or new characters.',
    'You may add sensory detail (fog, light, sound, weather) and inner feeling. Keep the order of events.',
    `Write in ${lang === 'en' ? 'English' : 'Simplified Chinese'}. Style: ${style || 'quiet, literary, first person past tense'}.`,
  ].join('\n');
  const out = await ask(system, JSON.stringify({ facts: facts.slice(0, 120) }), CHRONICLE_SCHEMA);
  return { text: out && typeof out.text === 'string' ? out.text.slice(0, 4000) : null };
}
const QWEN_VOICES = { n: 'Ethan', lin: 'Cherry', che: 'Dylan', zhou: 'Ethan', wei: 'Serena', nell: 'Cherry', boat: 'Dylan' };
async function tts({ text, speaker = 'n' }, res) {
  const r = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation', {
    method: 'POST', headers: { authorization: 'Bearer ' + process.env.DASHSCOPE_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.QWEN_TTS_MODEL || 'qwen-tts', input: { text: String(text).slice(0, 300), voice: QWEN_VOICES[speaker] || 'Cherry' } }),
  });
  if (!r.ok) throw new Error('tts ' + r.status);
  const j = await r.json(); const url = j.output && j.output.audio && j.output.audio.url;
  if (!url) throw new Error('tts: no audio');
  const a = await fetch(url); const buf = Buffer.from(await a.arrayBuffer());
  res.writeHead(200, { 'content-type': a.headers.get('content-type') || 'audio/wav', 'cache-control': 'no-store', ...cors() }); res.end(buf);
}

// ───────── plumbing ─────────
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const cors = () => (process.env.ALLOW_ORIGIN ? { 'access-control-allow-origin': process.env.ALLOW_ORIGIN, 'access-control-allow-headers': 'content-type' } : {});
const hits = new Map(); // naive per-IP rate limit: 30 AI calls / minute
function limited(ip) { const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h); return h.length > 30; }
async function body(req) { let s = ''; for await (const c of req) { s += c; if (s.length > 64000) throw new Error('too large'); } return JSON.parse(s || '{}'); }
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json', ...cors() }); res.end(JSON.stringify(o)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      if (req.method === 'OPTIONS') { res.writeHead(204, cors()); return res.end(); }
      if (url.pathname === '/api/health') return json(res, 200, { llm: !!PROVIDER, tts: TTS, provider: PROVIDER });
      if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
      if (limited(req.socket.remoteAddress)) return json(res, 429, { error: 'slow down' });
      const b = await body(req);
      if (url.pathname === '/api/intent') return PROVIDER ? json(res, 200, await intent(b)) : json(res, 503, { error: 'no llm configured' });
      if (url.pathname === '/api/chronicle') return PROVIDER ? json(res, 200, await chronicle(b)) : json(res, 503, { error: 'no llm configured' });
      if (url.pathname === '/api/tts') return TTS ? await tts(b, res) : json(res, 503, { error: 'no tts configured' });
      return json(res, 404, { error: 'unknown endpoint' });
    }
    // static files (no directory escapes)
    let p = normalize(join(ROOT, decodeURIComponent(url.pathname)));
    if (!p.startsWith(ROOT) || /[\\/](\.git|server|node_modules)([\\/]|$)/.test(p.slice(ROOT.length))) { res.writeHead(403); return res.end(); }
    if ((await stat(p).catch(() => null))?.isDirectory()) p = join(p, 'index.html');
    const data = await readFile(p);
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': /\.(mp3|woff2)$/.test(p) ? 'public, max-age=604800' : 'no-cache' });
    res.end(data);
  } catch (e) {
    if (e.code === 'ENOENT') { res.writeHead(404); return res.end('not found'); }
    console.error(e); json(res, 500, { error: 'server error' });
  }
}).listen(PORT, () => console.log(`Explorable Novels on http://localhost:${PORT}  (llm: ${PROVIDER || 'off'}, tts: ${TTS ? 'dashscope' : 'off'})`));
