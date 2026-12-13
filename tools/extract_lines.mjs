// Collect every voiced line of every work into one job list for tools/bake_tts.py.
// usage: node tools/extract_lines.mjs > /tmp/lines.json
import { writeFileSync } from 'node:fs';

// Voice casting. model: v11 = Kokoro v1.1-zh (best Chinese), v10 = Kokoro v1.0 (best English).
const CAST = {
  'fog-harbor': {
    zh: { n: ['v11', 80, 0.95], lin: ['v11', 25, 0.88], che: ['v11', 89, 1.0], zhou: ['v11', 62, 0.86], wei: ['v11', 37, 0.95] },
    en: { n: ['v10', 25, 0.95], lin: ['v10', 21, 0.9], che: ['v10', 18, 1.0], zhou: ['v10', 17, 0.88], wei: ['v10', 3, 0.95] },
  },
};
const WORKS = {
  'fog-harbor': async () => { const m = await import('../works/fog-harbor/content.js'); return { ...m.L, ...m.C }; },
};
const extra = process.argv[2] ? JSON.parse(process.argv[2]) : null;
const jobs = [];
for (const [work, load] of Object.entries(WORKS)) {
  const lines = await load();
  for (const [id, [spk, zh, en]] of Object.entries(lines)) {
    for (const [lang, text] of [['zh', zh], ['en', en]]) {
      if (!text) continue;
      const [model, sid, speed] = CAST[work][lang][spk] || CAST[work][lang].n;
      jobs.push({ work, id, lang, spk, text, model, sid, speed });
    }
  }
}
process.stdout.write(JSON.stringify(jobs));
