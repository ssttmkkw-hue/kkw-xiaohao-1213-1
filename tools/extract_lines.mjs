// Collect every voiced line of every work into one job list for tools/bake_tts.py.
// usage: node tools/extract_lines.mjs > /tmp/lines.json
import { writeFileSync } from 'node:fs';

// Voice casting. model: v11 = Kokoro v1.1-zh (best Chinese), v10 = Kokoro v1.0 (best English).
const CAST = {
  'fog-harbor': {
    zh: { n: ['v11', 80, 0.95], lin: ['v11', 25, 0.88], che: ['v11', 89, 1.0], zhou: ['v11', 62, 0.86], wei: ['v11', 37, 0.95] },
    en: { n: ['v10', 25, 0.95], lin: ['v10', 21, 0.9], che: ['v10', 18, 1.0], zhou: ['v10', 17, 0.88], wei: ['v10', 3, 0.95] },
  },
  'dead-letters': {
    zh: { n: ['v11', 80, 0.95], boy: ['v11', 82, 0.95], girl: ['v11', 11, 1.05], self: ['v11', 31, 0.95] },
    en: { n: ['v10', 25, 0.95], boy: ['v10', 12, 0.95], girl: ['v10', 10, 1.0], self: ['v10', 2, 0.95] },
  },
  'bottle-island': {
    zh: { n: ['v11', 80, 0.95], nell: ['v11', 45, 0.92], boat: ['v11', 70, 0.92], w: ['v11', 80, 0.9] },
    en: { n: ['v10', 26, 0.92], nell: ['v10', 21, 0.9], boat: ['v10', 24, 0.92], w: ['v10', 21, 0.85] },
  },
  // 上元夜 is Chinese-only: 书外旁白 (calm woman), 说书人老顾 (old man), 顾小满, 阿蘅, 康大
  'changan': {
    zh: { n: ['v11', 45, 0.92], shu: ['v11', 62, 0.9], man: ['v11', 89, 0.98], heng: ['v11', 37, 0.95], kang: ['v11', 70, 0.95], tan: ['v11', 25, 0.9] },
  },
};
// Pronunciation respellings used only for baking (the page still shows the original text)
const FIXES = {};
const WORKS = {
  'fog-harbor': async () => { const m = await import('../works/fog-harbor/content.js'); return { ...m.L, ...m.C }; },
  'dead-letters': async () => { const m = await import('../works/dead-letters/content.js'); return m.L; },
  // + one English clip per glossary word (spoken slowly by Nell's voice), id w_<word>
  'bottle-island': async () => { const m = await import('../works/bottle-island/content.js'); return { ...m.L, ...Object.fromEntries(Object.keys(m.GLOSS).map(k => ['w_' + k, ['w', '', k + '.']])) }; },
  'changan': async () => { const m = await import('../works/changan/content.js'); FIXES.changan = m.TTS_FIX; return { ...m.L, ...m.C, ...m.HM_SAY, ...Object.fromEntries(Object.entries(m.HM).map(([k, v]) => ['hm_' + k, ['shu', (Array.isArray(v) ? v[0] : v) + '。']])) }; },
};
const extra = process.argv[2] ? JSON.parse(process.argv[2]) : null;
const jobs = [];
for (const [work, load] of Object.entries(WORKS)) {
  const lines = await load();
  for (const [id, [spk, zh, en]] of Object.entries(lines)) {
    for (const [lang, text] of [['zh', zh], ['en', en]]) {
      if (!text || !CAST[work][lang]) continue;
      const [model, sid, speed] = CAST[work][lang][spk] || CAST[work][lang].n;
      let said = text; for (const [a, b] of FIXES[work] || []) said = said.split(a).join(b);
      jobs.push({ work, id, lang, spk, text: said, model, sid, speed });
    }
  }
}
process.stdout.write(JSON.stringify(jobs));
