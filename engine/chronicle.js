// Chronicle — turning what the player actually did back into a novel.
//
// Base mode (no AI): "fact-grounded fragment assembly".
//   A work provides a rule list mapping facts (events in the log + final state) to
//   pre-written literary fragments. Every fragment is authored prose with its own
//   pre-baked voice clip, so the player's personal chapter is narrated at full quality
//   without any live TTS. Variation comes from ordering, selection and conditional variants.
//
// AI mode: the server receives the *facts only* and a style brief, writes freer prose,
//   and the client verifies the result against the fact vocabulary (no invented people,
//   items or outcomes) before accepting it. Rejected → fragment version is used.

export class ChronicleComposer {
  // rules: [{ id, when(ev, ctx) | whenState(state, log), frag: id | (ev, ctx) => id, para?: true, once?: true, scene? }]
  constructor({ rules, interludes = [], fragments }) {
    this.rules = rules; this.interludes = interludes; this.fragments = fragments;
  }
  compose(log, state) {
    const out = []; const used = new Set(); const ctx = { log, state, seen: new Set() };
    let para = [];
    const push = (fid, newPara) => {
      if (!fid || !this.fragments[fid] || used.has(fid)) return;
      if (newPara && para.length) { out.push(para); para = []; }
      used.add(fid); para.push(fid);
    };
    let lastHour = null;
    for (let i = 0; i < log.length; i++) {
      const ev = log[i]; ctx.i = i;
      for (const it of this.interludes) {
        const f = it(ev, lastHour, ctx); if (f) { push(f, true); }
      }
      lastHour = Math.floor(ev.t / 60);
      for (const r of this.rules) {
        if (!r.when) continue;
        if (r.once && ctx.seen.has(r.id)) continue;
        if (r.when(ev, ctx)) {
          const fid = typeof r.frag === 'function' ? r.frag(ev, ctx) : r.frag;
          if (fid) { push(fid, r.para); ctx.seen.add(r.id); }
        }
      }
    }
    if (para.length) out.push(para);
    // state-level closing rules (ending, who remembers, ...)
    const tail = [];
    for (const r of this.rules) {
      if (!r.whenState) continue;
      const fid = r.whenState(state, log, ctx);
      if (fid) (Array.isArray(fid) ? fid : [fid]).forEach(f => { if (this.fragments[f] && !used.has(f)) { used.add(f); tail.push(f); } });
    }
    if (tail.length) out.push(tail);
    return out;
  }
}

// Remove any sentence that mentions an entity the player never encountered.
export function verifyAgainstFacts(text, lexicon, allowedIds) {
  const violations = [];
  for (const [id, def] of Object.entries(lexicon.entities)) {
    if (allowedIds.includes(id)) continue;
    for (const a of [...(def.zh || []), ...(def.en || [])]) {
      if (a.length >= 2 && text.includes(a)) { violations.push({ id, alias: a }); break; }
    }
  }
  return violations;
}

// Ask the optional server to write a chapter from facts; returns null on failure/violation.
export async function remoteChronicle(api, { facts, lang, style, lexicon, allowedIds }) {
  if (!api) return null;
  try {
    const r = await fetch(api + '/chronicle', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ facts, lang, style }) });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j.text) return null;
    const v = verifyAgainstFacts(j.text, lexicon, allowedIds);
    if (v.length) { console.warn('AI chronicle rejected, invented:', v); return null; }
    return j.text;
  } catch (e) { return null; }
}
