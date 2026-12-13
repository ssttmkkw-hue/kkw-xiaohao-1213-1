// Intent understanding: natural language (zh/en) -> structured action.
//
// LocalIntentParser works fully offline with a per-work lexicon. It is deliberately simple
// and predictable: verbs + entities + a few syntactic patterns, with scene context used to
// resolve who "he/她" refers to.
// RemoteIntentProvider asks the optional server (LLM) and *still* returns only actions from
// the allowed verb/entity vocabulary; anything else is discarded and we fall back locally.

export class LocalIntentParser {
  // lexicon: { verbs: {verb: {zh:[], en:[], prio}}, entities: {id: {kind, zh:[], en:[]}}, patterns: [...] }
  constructor(lexicon) { this.lx = lexicon; }

  _find(text, table, lang) {
    const hits = [];
    const low = text.toLowerCase();
    for (const [id, def] of Object.entries(table)) {
      for (const alias of [...(def.zh || []), ...(def.en || [])]) {
        const a = alias.toLowerCase();
        let i = -1;
        while ((i = low.indexOf(a, i + 1)) !== -1) {
          // english: whole-word-ish match
          if (/^[a-z]/.test(a)) {
            const pre = low[i - 1], post = low[i + a.length];
            if ((pre && /[a-z]/.test(pre)) || (post && /[a-z]/.test(post) && !/^(s|es|ed|ing)\b/.test(low.slice(i + a.length)))) continue;
          }
          hits.push({ id, pos: i, len: a.length, def });
        }
      }
    }
    // longest-match wins on overlaps
    hits.sort((x, y) => x.pos - y.pos || y.len - x.len);
    const out = [];
    for (const h of hits) { if (!out.some(o => h.pos < o.pos + o.len && o.pos < h.pos + h.len)) out.push(h); }
    return out;
  }

  parse(text, ctx = {}) {
    const raw = text.trim();
    if (!raw) return null;
    const lx = this.lx;
    // explicit patterns first (e.g. "给X看" = show) force the verb
    let forced = null;
    for (const p of lx.patterns || []) { if (p.re.test(raw)) { forced = p.verb; break; } }
    const verbs = this._find(raw, lx.verbs);
    // an entity alias inside a verb phrase ("不信" contains "信") is not an entity
    const ents = this._find(raw, lx.entities).filter(e => !verbs.some(v => e.pos >= v.pos && e.pos + e.len <= v.pos + v.len && v.len > e.len));
    const neg = /(不要|别|不想|不愿|不再|拒绝|don'?t|do not|never|refuse|stop)/i.test(raw);
    let verb = forced;
    if (!verb && verbs.length) verb = verbs.slice().sort((a, b) => (b.def.prio || 0) - (a.def.prio || 0) || a.pos - b.pos)[0].id;

    const people = ents.filter(e => e.def.kind === 'person');
    const items = ents.filter(e => e.def.kind === 'item');
    const places = ents.filter(e => e.def.kind === 'place');
    const topics = ents.filter(e => e.def.kind === 'topic');
    const present = ctx.present || [];

    // pronoun resolution: 他/她/him/her -> last talked-to or only present npc
    let target = null;
    const pres = people.filter(p => present.includes(p.id));
    const solo = ctx.focus || (present.length === 1 ? present[0] : null);
    if (pres.length) target = pres[0].id;
    else if (/(他|她|你|him|her|them|you)/i.test(raw) && solo) target = solo;
    else if (people.length && solo && !people.some(p => p.id === solo)) { target = solo; if (!verb) verb = 'ask'; }
    else if (people.length && !['tell', 'ask'].includes(verb)) target = people[0].id;
    else if (!people.length && solo && ['ask', 'tell', 'talk', 'doubt', 'persuade', 'help', 'rude', 'show', 'give'].includes(verb)) target = solo;

    let topic = null;
    const topicCands = [...people.filter(p => p.id !== target), ...topics, ...items, ...places];
    if (topicCands.length) topic = topicCands.sort((a, b) => a.pos - b.pos)[0].id;
    const item = items.length ? items[0].id : null;
    const place = places.length ? places[0].id : null;

    if (!verb) {
      // infer from entities alone
      if (place && !people.length) verb = 'go';
      else if (target && topic) verb = 'ask';
      else if (item && !target) verb = 'look';
      else if (target) verb = 'talk';
      else return { verb: 'unknown', raw, confidence: 0 };
    }
    return { verb, target, item, topic, place, neg, raw, confidence: verbs.length ? 0.7 : 0.4 };
  }
}

export class RemoteIntentProvider {
  constructor(api, local, allowed) { this.api = api; this.local = local; this.allowed = allowed; this.ok = false; }
  async init() {
    if (!this.api) return this;
    try { const j = await (await fetch(this.api + '/health')).json(); this.ok = !!j.llm; } catch (e) { this.ok = false; }
    return this;
  }
  async parse(text, ctx) {
    const local = this.local.parse(text, ctx);
    if (!this.ok) return local;
    try {
      const r = await fetch(this.api + '/intent', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, ctx, allowed: this.allowed }),
      });
      const j = await r.json();
      const a = j && j.action;
      if (a && this.allowed.verbs.includes(a.verb)) {
        for (const k of ['target', 'item', 'topic', 'place']) if (a[k] && !this.allowed.entities.includes(a[k])) a[k] = null;
        return { ...a, raw: text, confidence: 0.95, ai: true, say: j.say || null };
      }
    } catch (e) { console.warn('remote intent failed; local fallback', e); }
    return local;
  }
}
