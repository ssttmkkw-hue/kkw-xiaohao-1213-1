// World — the single source of truth for a story world.
//
// Two layers:
//   facts  : append-only event log. Nothing (no AI, no UI) may rewrite it.
//   state  : derived, mutable snapshot (time, place, inventory, trust, knowledge, flags).
//
// All changes go through actions registered with the Executor. An action declares
// preconditions (`can`) and effects (`run`). AI may *propose* actions; only the executor
// decides whether they happen. This is what keeps open-ended input from breaking the world.

export class World {
  constructor(initial, { key = 'en-save', version = 1 } = {}) {
    this.key = key; this.version = version;
    this.initial = JSON.parse(JSON.stringify(initial));
    this.reset();
    this.listeners = new Set();
  }
  reset() {
    this.s = JSON.parse(JSON.stringify(this.initial));
    this.log = [];
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  _notify(ev) { this.listeners.forEach(fn => { try { fn(ev, this); } catch (e) { console.error(e); } }); }

  // --- state access ---
  get time() { return this.s.time; }
  has(item) { return this.s.inv.includes(item); }
  give(item) { if (!this.has(item)) this.s.inv.push(item); }
  drop(item) { this.s.inv = this.s.inv.filter(i => i !== item); }
  flag(k, v) { if (v === undefined) return this.s.flags[k]; this.s.flags[k] = v; }
  npc(id) { return this.s.npcs[id]; }
  knows(npcId, topic) { const n = this.npc(npcId); return !!(n && n.knows.includes(topic)); }
  learn(npcId, topic) { const n = this.npc(npcId); if (n && !n.knows.includes(topic)) { n.knows.push(topic); return true; } return false; }
  trust(npcId, delta) { const n = this.npc(npcId); if (delta === undefined) return n.trust; n.trust = Math.max(-3, Math.min(5, n.trust + delta)); return n.trust; }
  advance(min) { const before = this.s.time; this.s.time += min; this._notify({ type: '_tick', from: before, to: this.s.time }); }

  // --- facts ---
  record(type, data = {}) {
    const ev = { type, t: this.s.time, at: this.s.place, ...data };
    this.log.push(ev);
    this._notify(ev);
    return ev;
  }
  happened(type, pred = () => true) { return this.log.some(e => e.type === type && pred(e)); }
  count(type, pred = () => true) { return this.log.filter(e => e.type === type && pred(e)).length; }

  // --- persistence ---
  save(slot = 'auto') {
    try { localStorage.setItem(`${this.key}:${slot}`, JSON.stringify({ v: this.version, s: this.s, log: this.log, at: Date.now() })); } catch (e) {}
  }
  load(slot = 'auto') {
    try {
      const raw = localStorage.getItem(`${this.key}:${slot}`); if (!raw) return false;
      const d = JSON.parse(raw); if (d.v !== this.version) return false;
      this.s = d.s; this.log = d.log; return true;
    } catch (e) { return false; }
  }
  hasSave(slot = 'auto') { try { return !!localStorage.getItem(`${this.key}:${slot}`); } catch (e) { return false; } }
  clearSave(slot = 'auto') { try { localStorage.removeItem(`${this.key}:${slot}`); } catch (e) {} }
}

// Executor — validates and runs actions.
// action = { verb, target?, item?, topic?, raw? }
// handler = { can(world, a) -> true | reasonString, run(world, a, ctx) -> Result }
export class Executor {
  constructor(world) { this.world = world; this.handlers = {}; this.fallback = null; }
  define(verb, handler) { this.handlers[verb] = handler; return this; }
  check(a) {
    const h = this.handlers[a.verb];
    if (!h) return { ok: false, reason: 'unknown_verb' };
    const r = h.can ? h.can(this.world, a) : true;
    return r === true ? { ok: true } : { ok: false, reason: r };
  }
  async run(a, ctx) {
    const c = this.check(a);
    if (!c.ok) return { ok: false, reason: c.reason, action: a };
    const res = await this.handlers[a.verb].run(this.world, a, ctx);
    return { ok: true, action: a, ...(res || {}) };
  }
}

// Compact event-log codec for share links: JSON -> deflate-free base64url.
export function encodeLog(obj) {
  const s = JSON.stringify(obj);
  const b = btoa(unescape(encodeURIComponent(s)));
  return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeLog(str) {
  try {
    const b = str.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(b))));
  } catch (e) { return null; }
}
