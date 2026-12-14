// 上元夜 — 编排：书场 → 入书 → 灯市里走动 → 出书 → 话本。
import { AudioDirector } from '../../engine/audio.js';
import { VoiceService, revealer } from '../../engine/voice.js';
import { LocalIntentParser, RemoteIntentProvider } from '../../engine/intent.js';
import { encodeLog, decodeLog } from '../../engine/state.js';
import { remoteChronicle } from '../../engine/chronicle.js';
import { L, C, SPEAKERS, UI, ITEMS, HUIMU, CARDS, ENDINGS, DIBEN, RIDDLES, HM, HM_SAY } from './content.js';
import { makeWorld, makeExecutor, SCENES, LEXICON, COST, START, DAWN, geng, fmtTime, present, endingFor, thoughts, makeComposer, dibenCuts, huimuTiles, judgeHuimu } from './logic.js';
import { Painter } from './scenes.js';

const $ = (s) => document.querySelector(s);
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const LINES = { ...L, ...C, ...HM_SAY, ...Object.fromEntries(Object.entries(HM).map(([k, v]) => ['hm_' + k, ['shu', Array.isArray(v) ? v[0] : v]])) };
const params = new URLSearchParams(location.search);
const API = params.get('api') || window.EN_API || null;
const lang = 'zh';
const textOf = (id) => (LINES[id] ? LINES[id][1] : '');
const spkOf = (id) => (LINES[id] ? LINES[id][0] : 'shu');
const nameOf = (spk) => (SPEAKERS[spk] ? SPEAKERS[spk].zh : '');

// ───────── core objects ─────────
const audio = new AudioDirector();
const voices = Object.fromEntries(Object.entries(SPEAKERS).map(([k, v]) => [k, v.web]));
const voice = new VoiceService(audio, { base: '../../assets/audio/changan/', lang, api: API, voices });
const painter = new Painter($('#world'));
painter.font = "'FH Serif','Songti SC',serif";
const w = makeWorld();
const ex = makeExecutor(w);
const localParser = new LocalIntentParser(LEXICON);
const allowed = { verbs: Object.keys(LEXICON.verbs).concat(['unknown', 'anachron', 'harm', 'rule', 'rule_anxi']), entities: Object.keys(LEXICON.entities) };
const parser = new RemoteIntentProvider(API, localParser, allowed);
const composer = makeComposer(LINES);

const S = {
  mode: 'title', scene: 'teahouse', camX: 0, zoom: 1, zoomT: 1,
  player: { x: 640, facing: 1, walk: 0, target: null, onArrive: null, hidden: true, alpha: 1 },
  speaking: false, job: null, busy: false, narrQ: [], focus: null, menuSpot: null, stepT: 0, camLock: null,
  cast: null, shuTalk: false, clapT: -9, oldWoman: 0, willow: false, crowd: 1, crowdA: 1,
};

const SPOT_NAMES = {
  west: '往西市', stall: '灯摊', lane: '永兴坊', dance: '踏歌', wheel: '灯轮', gate: '安福门', exit: '回灯市',
  frames: '灯骨', hook: '空钩子', desk: '灯样', pipa: '琵琶', wine: '酒瓮', lotus: '莲花灯',
};
const SPOT_Y = { west: 380, stall: 330, lane: 330, dance: 420, wheel: 210, gate: 300, exit: 420, frames: 380, hook: 230, desk: 400, pipa: 200, wine: 430, lotus: 300 };
const VERB_LABEL = { riddle: '猜灯谜', look: '看看', buy: '买一盏', dance: '一起踏歌', drink: '喝一杯', open: '翻过来看看' };

const MOODS = {
  teahouse: { root: 196, scale: [0, 2, 4, 7, 9], density: 0.12, drone: 0.2, tempo: 2.6, voice: 'pluck' },
  street: { root: 293.66, scale: [0, 2, 4, 7, 9], density: 0.34, drone: 0.22, tempo: 1.8, voice: 'pluck' },
  shop: { root: 261.63, scale: [0, 2, 5, 7, 9], density: 0.22, drone: 0.35, tempo: 2.4, voice: 'pluck' },
  market: { root: 220, scale: [0, 1, 5, 7, 8], density: 0.42, drone: 0.3, tempo: 1.4, voice: 'pluck' },
  meet: { root: 329.63, scale: [0, 2, 4, 7, 9, 12], density: 0.55, drone: 0.25, tempo: 1.2, voice: 'pluck' },
  dawn: { root: 246.94, scale: [0, 2, 4, 7, 9], density: 0.25, drone: 0.4, tempo: 2.2 },
};
const AMB = {
  teahouse: { room: 0.5, fire: 0.3, crowd: 0.06 }, street: { crowd: 0.65, wind: 0.18 }, shop: { room: 0.3, wind: 0.12, crowd: 0.1 },
  market: { fire: 0.4, room: 0.3, crowd: 0.22 }, dawn: { wind: 0.3, crowd: 0.05 },
};
const LOVE = [[7, 0, 3], [9, 1, 3], [12, 2, 4], [9, 3.5, 3], [7, 4.5, 5], [4, 6, 6]];

// ───────── layers & helpers ─────────
function layer(id, on) { $('#' + id).classList.toggle('on', on); }
function toast(html, ms = 2600) { const el = $('#toast'); el.innerHTML = html; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), ms); }
async function fade(on, paper = false, ms = 1000) { const f = $('#fader'); f.classList.toggle('paper', paper); f.style.transitionDuration = ms + 'ms'; f.classList.toggle('on', on); await sleep(ms); }
async function ink(mode, ms = 1400) { // mode: 'in' 墨从中心化开盖住；'out' 墨从中心退开
  const el = $('#ink'); el.classList.toggle('hole', mode === 'out'); el.classList.add('on');
  const t0 = performance.now();
  await new Promise(res => { const step = () => { const p = Math.min(1, (performance.now() - t0) / ms); const e = 1 - Math.pow(1 - p, 3); el.style.setProperty('--r', (e * 110) + '%'); if (p < 1) requestAnimationFrame(step); else res(); }; step(); });
  if (mode === 'out') { el.classList.remove('on'); el.style.setProperty('--r', '0%'); }
}
function clap() { audio.clap(); S.clapT = painter.t; }

// ───────── geometry ─────────
const sceneW = () => SCENES[S.scene] ? SCENES[S.scene].w : painter.viewW;
const groundAt = () => 560;
function toScreen(x, y) {
  const s = painter.s, z = S.zoom, fx = painter.W / 2, fy = painter.H * 0.62;
  const X = s * (x - S.camX), Y = s * (y + painter.extra * 0.62);
  return [fx + z * (X - fx), fy + z * (Y - fy)];
}
function toWorldX(sx) { const s = painter.s, z = S.zoom, fx = painter.W / 2; return ((sx - fx) / z + fx) / s + S.camX; }

// ───────── speech ─────────
function npcScreenPos(id) { const n = currentNpcs().find(n => n.id === id); if (!n) return null; return toScreen(n.x, 560 - (n.pose === 'sit' ? 110 : 150)); }
function clearSpeech() { $('#bubbles').innerHTML = ''; }
function showPi(text) { // 眉批
  const el = $('#pi'); el.textContent = text; el.classList.add('on'); clearTimeout(showPi._t);
  showPi._t = setTimeout(() => el.classList.remove('on'), 5200 + text.length * 120);
}
async function speakLine(id, { mode } = {}) {
  if (!LINES[id]) return;
  const spk = spkOf(id), text = textOf(id);
  const m = mode || (S.mode === 'cinema' ? 'cine' : S.mode === 'stage' ? 'stage' : 'auto');
  let reveal, anchor = null;
  clearTimeout(speakLine._fade);
  if (m === 'stage') {
    const el = $('#st-text'); el.className = 'st-text ' + spk + (/^f0[45]$/.test(id) ? ' poem' : '');
    $('#st-who').textContent = spk === 'shu' ? '说书人 · 老顾' : '';
    reveal = revealer(el, text, { lang });
  } else if (m === 'cine') {
    const el = $('#cine-text'); el.className = 'cine-text ' + spk; reveal = revealer(el, (spk === 'man' || spk === 'heng') && !/^rp/.test(id) ? `${nameOf(spk)}：${text}` : text, { lang });
  } else if (/^sh_/.test(id)) {
    showPi(text); reveal = () => {};
  } else {
    const pos = (spk === 'man' || spk === 'heng' || spk === 'kang') ? npcScreenPos(spk) : null;
    clearSpeech();
    if (pos) {
      const el = document.createElement('div'); el.className = 'bubble ' + spk;
      el.innerHTML = `<span class="who">${nameOf(spk)}</span><span class="tx"></span>`;
      $('#bubbles').appendChild(el); anchor = spk;
      reveal = revealer(el.querySelector('.tx'), text, { lang }); $('#sub-text').textContent = '';
    } else {
      const el = $('#sub-text'); el.classList.remove('fade');
      reveal = revealer(el, spk === 'shu' || spk === 'n' ? text : `${nameOf(spk)}：${text}`, { lang });
    }
  }
  S.bubbleAnchor = anchor;
  const pos = anchor ? npcScreenPos(anchor) : null;
  const pan = pos ? Math.max(-0.8, Math.min(0.8, (pos[0] / painter.W) * 2 - 1)) : 0;
  S.speaking = true; S.shuTalk = spk === 'shu'; $('#hud').classList.add('speaking');
  const job = voice.speak({ id, text, speaker: spk, pan }, (p) => reveal(p));
  S.job = job; await job.done; reveal(1);
  S.speaking = false; S.shuTalk = false; S.job = null; $('#hud').classList.remove('speaking');
  await sleep(m === 'stage' ? 600 : 360);
  if (m === 'auto') speakLine._fade = setTimeout(() => { $('#sub-text').classList.add('fade'); document.querySelectorAll('.bubble').forEach(b => b.classList.add('fade')); }, 2600);
}
async function speakFree(text, spk) { // AI 即兴的台词（没有预合成音频）
  const pos = npcScreenPos(spk); clearSpeech();
  const el = document.createElement('div'); el.className = 'bubble ' + spk; el.innerHTML = `<span class="who">${nameOf(spk)}</span><span class="tx"></span>`;
  $('#bubbles').appendChild(el); S.bubbleAnchor = pos ? spk : null;
  const reveal = revealer(el.querySelector('.tx'), text, { lang });
  const job = voice.speak({ id: null, text, speaker: spk }, reveal); S.job = job; S.speaking = true; await job.done; S.speaking = false;
}
function skipLine() { if (S.job) S.job.cancel(); }
function queueNarr(id) { S.narrQ.push(id); pumpNarr(); }
async function pumpNarr() {
  if (S.pumping || S.busy || S.mode !== 'explore') return;
  S.pumping = true;
  while (S.narrQ.length && !S.busy && S.mode === 'explore') { const id = S.narrQ.shift(); if (id === '@interlude') { await interlude(); continue; } await speakLine(id); }
  S.pumping = false;
}

// ───────── 人物 ─────────
function heldLantern() { return w.has('lotus') ? 'lotus' : w.has('reply') ? 'gauze' : w.has('rabbit') ? 'rabbit' : w.has('horse') ? 'horse' : false; }
function currentNpcs() {
  if (S.cast) return S.cast;
  const out = [];
  if (S.scene === 'street' && !w.flag('man_runs')) out.push({ id: 'man', x: 2700, style: 'man', facing: -1, rim: 2, rimSide: -1 });
  if (S.scene === 'shop' && !w.flag('heng_goes')) out.push({ id: 'heng', x: 840, style: 'heng', facing: 1, pose: 'paint', rim: 1.8 });
  if (S.scene === 'market') out.push({ id: 'kang', x: 680, style: 'kang', facing: 1, pose: 'sit', rim: 1.8 });
  return out;
}
function spotVisible(sp) {
  if (sp.npc) { const id = sp.npc === true ? sp.id : sp.npc; return currentNpcs().some(n => n.id === id); }
  if (sp.id === 'lotus' && w.flag('lotus_got')) return false;
  return true;
}
function spotsOf() { return SCENES[S.scene] ? SCENES[S.scene].spots.filter(spotVisible) : []; }

// ───────── 渲染循环 ─────────
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  update(dt);
  const pl = { ...S.player, lantern: S.player.lantern ?? heldLantern() };
  const v = {
    scene: S.scene, camX: S.camX, zoom: S.zoom, dt,
    player: pl, npcs: currentNpcs(), ground: groundAt,
    shu: { fanA: S.shuTalk ? Math.sin(painter.t * 3) * 0.25 : 0, clap: S.clapT },
    oldWoman: S.oldWoman, willow: S.willow, crowd: S.crowd, crowdA: S.crowdA,
    lotusGone: w.flag('lotus_got'), lotusHome: S.lotusHome || w.log.some(e => e.type === 'lotus_home'), rabbitDone: w.flag('helped'),
    sparks: S.mode === 'explore' ? spotsOf().filter(sp => !sp.npc && !sp.door).map(sp => ({ x: sp.x, y: SPOT_Y[sp.id] + 30, near: Math.abs(sp.x - S.player.x) < 110 })) : [],
  };
  painter.frame(dt, v);
  overlays();
  requestAnimationFrame(loop);
}
function update(dt) {
  const p = S.player;
  if (p.target != null) {
    const dx = p.target - p.x, sp = 170 * dt;
    if (Math.abs(dx) <= sp) { p.x = p.target; p.target = null; p.walk = 0; const cb = p.onArrive; p.onArrive = null; cb && cb(); }
    else { p.x += Math.sign(dx) * sp; p.facing = Math.sign(dx); p.walk += dt * 9; S.stepT -= dt; if (S.stepT <= 0) { S.stepT = 0.38; audio.footstep(S.scene === 'street' ? 'stone' : 'wood'); } }
    w.s.x = p.x;
  }
  // 灯市里的人：走过某处，说书人顺口带一句
  if (S.mode === 'explore' && S.scene === 'street' && !S.cast) {
    for (const z of SCENES.street.zones) if (!w.s.seen[z.id] && Math.abs(p.x - z.x) < 90) { w.s.seen[z.id] = true; w.record('zone', { id: z.id }); queueNarr(z.id); }
  }
  for (const c of S.cast || []) if (c.tx != null) { const d = c.tx - c.x, s = (c.speed || 70) * dt; if (Math.abs(d) <= s) { c.x = c.tx; c.tx = null; c.walk = 0; } else { c.x += Math.sign(d) * s; c.facing = Math.sign(d); c.walk = (c.walk || 0) + dt * 8; } }
  // camera
  const vw = painter.viewW;
  if (S.scene === 'teahouse') S.camX = 0;
  else {
    let target = S.camLock != null ? S.camLock : p.x - vw * (S.focus ? 0.5 : 0.42);
    if (S.focus && S.camLock == null) { const n = currentNpcs().find(n => n.id === S.focus); if (n) target = (n.x + p.x) / 2 - vw / 2; }
    const W = sceneW(); target = W <= vw ? (W - vw) / 2 : Math.max(0, Math.min(W - vw, target));
    S.camX += (target - S.camX) * Math.min(1, dt * (S.camLock != null ? 0.7 : 3));
  }
  S.zoom += (S.zoomT - S.zoom) * Math.min(1, dt * 2);
}
function overlays() {
  if (S.bubbleAnchor) {
    const b = document.querySelector('.bubble'); const pos = npcScreenPos(S.bubbleAnchor);
    if (b && pos) { const hw = b.offsetWidth / 2 + 8; const x = Math.max(hw, Math.min(painter.W - hw, pos[0])); b.style.left = x + 'px'; b.style.top = Math.max(b.offsetHeight + 60, pos[1]) + 'px'; }
  }
  const box = $('#labels');
  if (S.mode !== 'explore' || S.busy) { if (box.childElementCount) box.innerHTML = ''; return; }
  const spots = spotsOf().filter(sp => !sp.npc && Math.abs(sp.x - S.player.x) < 160);
  const key = spots.map(s => s.id).join(',') + '|' + (S.menuSpot || '');
  if (box.dataset.key !== key) {
    box.dataset.key = key; box.innerHTML = '';
    for (const sp of spots) {
      const el = document.createElement('div'); el.className = 'spot-label'; el.dataset.id = sp.id;
      el.innerHTML = `<span class="nm">${SPOT_NAMES[sp.id] || ''}</span>`;
      if (S.menuSpot === sp.id && sp.verbs) {
        const vb = document.createElement('div'); vb.className = 'verbs';
        for (const v of sp.verbs) {
          const b = document.createElement('button'); b.textContent = VERB_LABEL[v] || v;
          b.onclick = (e) => { e.stopPropagation(); S.menuSpot = null; spotVerb(sp, v); };
          vb.appendChild(b);
        }
        el.appendChild(vb);
      }
      box.appendChild(el);
    }
  }
  for (const el of box.children) {
    const sp = spots.find(s => s.id === el.dataset.id); if (!sp) continue;
    const [x, y] = toScreen(sp.x, SPOT_Y[sp.id] ?? 420);
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.style.opacity = S.menuSpot === sp.id ? 1 : Math.max(0, 1 - Math.abs(sp.x - S.player.x) / 160);
  }
}

// ───────── 输入 ─────────
function onTap(e) {
  if (e.target.closest('button, input, form, .spot-label .verbs, #dialog')) return;
  audio.unlock();
  if (S.mode === 'stage' || S.mode === 'cinema' || S.mode === 'listen') { skipLine(); return; }
  if (S.mode !== 'explore') return;
  if (S.speaking) { skipLine(); return; }
  if (S.busy) return;
  const x = toWorldX(e.clientX);
  let best = null, bd = 80;
  for (const sp of spotsOf()) {
    const d = Math.abs(sp.x - x);
    const [, sy] = toScreen(sp.x, sp.npc ? 500 : (SPOT_Y[sp.id] ?? 420) + 30);
    if (d < bd && Math.abs(e.clientY - sy) < 190 * painter.s * S.zoom + 40) { bd = d; best = sp; }
  }
  if (S.focus) closeDialog();
  if (best) { goToSpot(best); return; }
  S.menuSpot = null;
  S.player.target = Math.max(60, Math.min(sceneW() - 60, x)); S.player.onArrive = null;
}
function goToSpot(sp) {
  const standX = sp.npc ? sp.x + (S.player.x < sp.x ? -95 : 95) : sp.x + (S.player.x < sp.x ? -40 : 40);
  S.player.target = Math.max(60, Math.min(sceneW() - 60, standX));
  S.player.onArrive = () => { S.player.facing = Math.sign(sp.x - S.player.x) || 1; activateSpot(sp); };
}
function activateSpot(sp) {
  if (sp.door) return runAction({ verb: 'go', scene: sp.door, x: sp.at });
  if (sp.npc) return openDialog(sp.npc === true ? sp.id : sp.npc);
  if (sp.verbs.length === 1) return spotVerb(sp, sp.verbs[0]);
  S.menuSpot = sp.id;
}
function spotVerb(sp, v) {
  if (v === 'dance' || v === 'drink' || v === 'buy' || v === 'riddle') return runAction({ verb: v });
  if (v === 'open') return runAction({ verb: 'open', item: 'lotus' });
  return runAction({ verb: v, item: sp.id });
}
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.key === ' ') { skipLine(); e.preventDefault(); }
  if (S.mode !== 'explore' || S.busy) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') { S.player.target = Math.max(60, S.player.x - 160); S.menuSpot = null; }
  if (e.key === 'ArrowRight' || e.key === 'd') { S.player.target = Math.min(sceneW() - 60, S.player.x + 160); S.menuSpot = null; }
  if (e.key === 'Enter') { $('#intent-in').focus(); e.preventDefault(); }
});
$('#world').addEventListener('pointerup', onTap);
['#stage', '#cinema', '#hud'].forEach(s => $(s).addEventListener('pointerup', (e) => { if (e.target === $(s) || e.target.closest('#subtitle,#bubbles,.st-text')) onTap(e); }));
$('#chron-listen').addEventListener('pointerup', (e) => { if (!e.target.closest('button')) skipLine(); });

// 自由输入：看官想做什么都可以说；能不能成，由书里的规矩决定
const WHERE = { man: '在灯轮底下', heng: '在永兴坊的灯坊', kang: '在西市的酒肆' };
$('#intent').addEventListener('submit', async (e) => {
  e.preventDefault();
  const inp = $('#intent-in'); const text = inp.value.trim(); if (!text || S.busy || S.mode !== 'explore') return;
  inp.value = ''; inp.blur();
  const echo = $('#sub-echo'); echo.textContent = '——' + text; echo.classList.remove('fade');
  clearTimeout(echo._t); echo._t = setTimeout(() => echo.classList.add('fade'), 5000);
  const a = await parser.parse(text, { present: [...present(w), 'shu'], focus: S.focus, place: w.s.place, inventory: w.s.inv, lang, time: fmtTime(w.s.time), npcs: w.s.npcs });
  if (!a) return;
  if (a.ai && a.say && (a.verb === 'talk' || a.verb === 'unknown') && (a.target || S.focus) && (a.target || S.focus) !== 'shu') { await speakFree(a.say, a.target || S.focus); return; }
  if (a.target && a.target !== 'shu' && !present(w).includes(a.target) && ['talk', 'ask', 'tell', 'show', 'give', 'help', 'persuade', 'doubt', 'story', 'trade'].includes(a.verb)) {
    const gone = (a.target === 'man' && w.flag('man_runs')) || (a.target === 'heng' && w.flag('heng_goes'));
    toast(`${nameOf(a.target)}不在这里${gone ? '' : '（' + WHERE[a.target] + '）'}`); return;
  }
  if (a.target && present(w).includes(a.target) && !S.focus) openDialog(a.target, true);
  runAction({ ...a, _focus: S.focus });
});

// ───────── 动作 ─────────
async function runAction(a) {
  if (S.busy) return;
  S.busy = true; S.menuSpot = null; S.narrQ = S.narrQ.filter(id => id === '@interlude'); skipLine();
  const res = await ex.run(a);
  const seq = res.ok ? res.seq || [] : [{ say: res.reason || 'sh_unknown' }];
  const cost = res.ok ? (res.cost ?? COST[a.verb] ?? 5) : 0;
  const before = w.time;
  if (cost) w.advance(cost);
  updateClock();
  await perform(seq);
  S.busy = false;
  if (S.mode === 'explore') { checkTime(before); w.save(); if (S.focus) renderDialog(); pumpNarr(); checkDiben(); }
}
async function perform(seq) {
  for (const st of seq) {
    if (S.mode === 'cinema' || w.s.ending) { if (!st.end) continue; }
    if (st.say) await speakLine(st.say);
    else if (st.walk != null) await walkTo(st.walk);
    else if (st.goto) await transition(st.goto, st.x, true);
    else if (st.sfx) audio[st.sfx] && audio[st.sfx]();
    else if (st.item) { audio.paper(); toast(`得 · ${ITEMS[st.item].zh}`); await sleep(500); }
    else if (st.itemInfo) toast(`${ITEMS[st.itemInfo].zh} · ${ITEMS[st.itemInfo].desc}`, 3600);
    else if (st.card) await showCard(st.card);
    else if (st.note) await showNote(st.note);
    else if (st.reply) await showGauze();
    else if (st.riddle != null) await riddleUI(st.riddle);
    else if (st.craft) { const ok = await craftLantern(); if (ok) { const r = await ex.run({ verb: 'craft_done' }); w.advance(r.cost || 0); updateClock(); await perform(r.seq); } }
    else if (st.choice) { const yes = await choose(st.choice); if (yes) { const r = await ex.run({ verb: st.choice + '_confirm' }); if (r.ok) await perform(r.seq); } }
    else if (st.npcLeave) { closeDialog(); }
    else if (st.delay) await sleep(st.delay);
    else if (st.end) { await runEnding(st.end); return; }
  }
}
function walkTo(x) { return new Promise(res => { if (Math.abs(S.player.x - x) < 5) return res(); S.player.target = x; S.player.onArrive = res; }); }
function updateClock() {
  const g = geng(w.time); $('#geng').textContent = g.label;
  const burn = Math.max(0, Math.min(1, (w.time - START) / (DAWN - START)));
  $('#incense').style.setProperty('--burn', (burn * 100).toFixed(1) + '%');
  $('#incense').classList.toggle('urgent', w.time >= DAWN - 60);
}
function checkTime(prev) {
  const cross = (m) => prev < m && w.time >= m;
  if (cross(21 * 60)) { audio.drum({ n: 2, dist: 0.7 }); queueNarr('g2'); }
  if (cross(23 * 60)) { audio.drum({ n: 3, dist: 0.6 }); queueNarr('g3'); queueNarr('@interlude'); }
  if (cross(25 * 60)) { audio.drum({ n: 4, dist: 0.6 }); queueNarr('g4'); }
  if (cross(27 * 60)) { audio.drum({ n: 5, dist: 0.5 }); queueNarr('g5'); }
  if (w.time >= DAWN && !w.s.ending) runEnding('orig');
}
// 三更：镜头拉回书外。老顾喝口茶，然后接着说。
async function interlude() {
  if (S.inInterlude || w.s.seen.interlude) return; S.inInterlude = true; w.s.seen.interlude = true; S.busy = true;
  closeDialog(); const keep = { scene: S.scene, camX: S.camX, x: S.player.x };
  await fade(true, false, 900);
  S.scene = 'teahouse'; S.mode = 'stage'; layer('hud', false); layer('stage', true); $('#st-text').textContent = '';
  audio.setIndoor(true); audio.setAmbience(AMB.teahouse, 1.5); audio.setMusic(MOODS.teahouse);
  await fade(false, false, 1200);
  await speakLine('i01'); await speakLine(w.flag('changed') ? 'i02b' : 'i02'); clap(); await sleep(500); await speakLine('i03');
  await ink('in', 1000);
  S.scene = keep.scene; S.camX = keep.camX; S.player.x = keep.x; layer('stage', false);
  const sc = SCENES[S.scene]; audio.setIndoor(sc.indoor); audio.setAmbience(AMB[S.scene], 1.5); audio.setMusic(MOODS[S.scene]);
  await ink('out', 1200);
  S.mode = 'explore'; layer('hud', true); S.busy = false; S.inInterlude = false; w.save();
}

// ───────── 对话 ─────────
function openDialog(npc, quiet = false) {
  S.focus = npc; S.zoomT = 1.12; renderDialog();
  if (!quiet && !w.s.seen['greet_' + npc]) { w.s.seen['greet_' + npc] = true; runAction({ verb: 'talk', target: npc }); }
}
function closeDialog() { S.focus = null; S.zoomT = 1; $('#dialog').classList.remove('on'); $('#dialog').innerHTML = ''; }
function renderDialog() {
  const npc = S.focus; if (!npc || !present(w).includes(npc)) { closeDialog(); return; }
  const O = []; const seen = (k) => w.s.seen['q:' + npc + k]; const f = (k) => w.flag(k);
  const add = (label, a, key = false, once = true) => { const k = ':' + a.verb + ':' + (a.topic || a.item || ''); if (once && seen(k)) return; O.push({ label, a, key, k }); };
  if (npc === 'man') {
    add('问：在等谁', { verb: 'ask', topic: 'wait' });
    add('问：她怎么知道你在这儿', { verb: 'ask', topic: 'note' });
    if (f('man_note')) add('问：阿蘅', { verb: 'ask', topic: 'heng' });
    add('问：明天去哪儿', { verb: 'ask', topic: 'anxi' });
    if (f('met_kang')) add('问：康大', { verb: 'ask', topic: 'kang' });
    if (w.has('reply')) add('把素纱灯交给他', { verb: 'give', item: 'reply' }, true);
    if (w.has('note')) add('出示：花笺', { verb: 'show', item: 'note' }, true);
    if (w.has('lotus')) add('出示：莲花灯', { verb: 'show', item: 'lotus' }, true);
    if (w.has('rabbit')) add('给他看兔子灯', { verb: 'show', item: 'rabbit' });
    if (f('heng_lotus') && !w.has('note')) add('告诉他：她根本没看到花笺', { verb: 'tell' }, true, false);
    if (f('man_note') && !f('heng_lotus')) add('我不信她会来', { verb: 'doubt' });
  }
  if (npc === 'heng') {
    add('问：顾小满', { verb: 'ask', topic: 'man' });
    if (f('met_heng')) add(f('saw_hook') ? '问：墙上那个空钩子' : '问：你为什么不点灯', { verb: 'ask', topic: 'lotus' });
    if (w.has('note')) add('把花笺给她', { verb: 'give', item: 'note' }, true);
    if (w.has('lotus')) add('把莲花灯还给她', { verb: 'give', item: 'lotus' }, true);
    if (!f('helped') && f('heng_man')) add('帮她扎灯', { verb: 'help' }, w.npc('heng').trust >= 1);
    if (f('met_man') && !w.has('reply') && !w.has('note')) add('告诉她：他在灯轮底下等你', { verb: 'tell' }, w.npc('heng').trust >= 2, false);
    if (w.has('horse')) add('给她看走马灯', { verb: 'show', item: 'horse' });
  }
  if (npc === 'kang') {
    add('问：这盏莲花灯', { verb: 'ask', topic: 'lotus' });
    add('问：顾书生', { verb: 'ask', topic: 'man' });
    if (f('kang_lotus')) add('问：你女儿', { verb: 'ask', topic: 'daughter' });
    if (f('heng_lotus') && !f('note_found')) add('请他让我看看灯座', { verb: 'open', item: 'lotus' }, true);
    if (!f('lotus_got')) {
      if (w.has('rabbit')) add('用兔子灯换莲花灯', { verb: 'trade' }, true);
      if (w.has('horse')) add('用走马灯换', { verb: 'show', item: 'horse' });
      if (!w.s.seen.kang_ask_story) add('我想要这盏灯', { verb: 'take', item: 'lotus' });
      else add('给他讲一个故事', { verb: 'story' }, f('man_note') && f('heng_lotus'), false);
    }
    add('喝一杯', { verb: 'drink' }, false, false);
  }
  const box = $('#dialog'); box.innerHTML = '';
  for (const o of O) {
    const b = document.createElement('button'); b.textContent = o.label; if (o.key) b.classList.add('key');
    b.onclick = () => { w.s.seen['q:' + npc + o.k] = true; runAction({ ...o.a, target: npc, _focus: npc }); };
    box.appendChild(b);
  }
  const bye = document.createElement('button'); bye.className = 'bye'; bye.textContent = UI.leave; bye.onclick = closeDialog; box.appendChild(bye);
  box.classList.add('on');
}

// ───────── 场景转换：一合一开，像翻过一页 ─────────
async function transition(scene, x, fromAction = false) {
  closeDialog(); S.menuSpot = null;
  audio.whoosh(1.0, 0.12);
  S.zoomT = 1.25; await fade(true, false, 600);
  S.scene = scene; w.s.place = scene;
  const sp = SCENES[scene];
  S.player.x = x ?? (sp.spots.find(s => s.door)?.x + 80 || 200); S.player.target = null;
  S.player.facing = S.player.x > sp.w / 2 ? -1 : 1;
  S.camX = Math.max(0, Math.min(sp.w - painter.viewW, S.player.x - painter.viewW * 0.42)); S.zoom = 1.06; S.zoomT = 1;
  audio.setIndoor(sp.indoor); audio.setAmbience(AMB[scene], 1.5); audio.setMusic(MOODS[scene]);
  voice.prefetch(prefetchFor(scene));
  await sleep(200); await fade(false, false, 800);
  const r = await ex.run({ verb: 'enterScene', scene });
  if (!fromAction) { S.busy = true; await perform(r.seq); S.busy = false; w.save(); } else await perform(r.seq);
}
function prefetchFor(scene) {
  const by = { street: ['man_hi', 'man_wait', 'man_note', 'man_heng', 'z_wheel', 'wheel_look'], shop: ['tr_shop', 'sh_shop_first', 'heng_hi', 'heng_hi2', 'heng_man', 'heng_lotus', 'heng_lotus2'], market: ['tr_market', 'sh_market_first', 'kang_hi', 'kang_lotus', 'kang_man', 'kang_look', 'kang_note_find', 'kang_note_give'] };
  return by[scene] || [];
}

// ───────── 回目卡、花笺、素纱灯、扎灯、选择 ─────────
async function showCard(key) {
  const c = CARDS[key]; if (!c) return;
  $('#hm-no').textContent = c[0]; $('#hm-title').textContent = c[1];
  clap(); layer('huimu', true); audio.pluckRun(220); await sleep(2600); layer('huimu', false); await sleep(500);
}
async function showNote(who) {
  const box = $('#jian-lines'); box.innerHTML = '';
  $('#note-hint').textContent = who === 'heng' ? '阿蘅展开花笺。' : '';
  layer('note', true); audio.paper(); await sleep(1400);
  const prev = S.mode; S.mode = 'note';
  for (const id of ['nt1', 'nt2', 'nt3', 'nt4']) {
    const p = document.createElement('p'); if (id === 'nt4') p.className = 'sign'; box.appendChild(p);
    const rv = revealer(p, textOf(id), { lang });
    const job = voice.speak({ id, text: textOf(id), speaker: 'man' }, rv); S.job = job; S.speaking = true;
    await job.done; rv(1); S.speaking = false; await sleep(380);
  }
  if (who === 'heng') await sleep(1600);
  else await new Promise(res => { $('#note-hint').textContent = '轻触收起花笺'; const close = () => { $('#note').removeEventListener('pointerup', close); res(); }; $('#note').addEventListener('pointerup', close); });
  layer('note', false); audio.paper(); S.mode = prev; await sleep(600);
}
async function showGauze() {
  const box = $('#gauze-lines'); box.innerHTML = ''; layer('gauze', true); await sleep(1000);
  for (const id of ['rp1', 'rp2']) {
    const p = document.createElement('p'); box.appendChild(p); const rv = revealer(p, textOf(id), { lang });
    const job = voice.speak({ id, text: textOf(id), speaker: 'heng' }, rv); S.job = job; await job.done; rv(1); await sleep(400);
  }
  await new Promise(res => { const close = () => { $('#gauze').removeEventListener('pointerup', close); res(); }; $('#gauze').addEventListener('pointerup', close); });
  layer('gauze', false); await sleep(500);
}
function craftLantern() {
  // 兔子灯的竹骨：身子四片、头一片、耳朵两片。轻触一片，糊上一片纸。
  return new Promise(res => {
    const svg = $('#craft-svg'); const P = [];
    const ell = (cx, cy, rx, ry, a0, a1, n = 14) => { const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return pts; };
    const bx = 150, by = 150, rx = 100, ry = 62;
    for (let k = 0; k < 4; k++) {
      const x0 = bx - rx + k * rx / 2, x1 = x0 + rx / 2;
      const top = [], bot = [];
      for (let i = 0; i <= 8; i++) { const x = x0 + (x1 - x0) * i / 8; const t = Math.sqrt(Math.max(0, 1 - ((x - bx) / rx) ** 2)); top.push([x, by - ry * t]); bot.unshift([x, by + ry * t]); }
      P.push([...top, ...bot]);
    }
    P.push(ell(240, 100, 32, 28, 0, Math.PI * 2, 20));
    P.push(ell(228, 46, 9, 30, 0, Math.PI * 2, 14).map(([x, y]) => [x + (y - 46) * 0.2, y]));
    P.push(ell(258, 58, 9, 24, 0, Math.PI * 2, 14).map(([x, y]) => [x - (y - 58) * 0.35, y]));
    svg.innerHTML = '<defs><radialGradient id="cg"><stop offset="0" stop-color="#ffe9c8" stop-opacity=".9"/><stop offset="1" stop-color="#ffb070" stop-opacity="0"/></radialGradient></defs><circle id="cglow" cx="160" cy="120" r="140" fill="url(#cg)" opacity="0"/>' +
      P.map((pts, i) => `<path class="rib" data-i="${i}" d="M${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join('L')}Z"/>`).join('') +
      '<circle cx="268" cy="98" r="3" fill="#c2402e"/>';
    let done = 0;
    const mark = () => { const nx = svg.querySelector('.rib:not(.done)'); svg.querySelectorAll('.rib').forEach(r => r.classList.remove('next')); if (nx) nx.classList.add('next'); };
    mark();
    svg.querySelectorAll('.rib').forEach(r => r.onpointerup = (e) => {
      e.stopPropagation(); if (r.classList.contains('done')) return;
      r.classList.add('done'); audio.paper(); done++;
      svg.querySelector('#cglow').setAttribute('opacity', (done / P.length * 0.8).toFixed(2)); mark();
      if (done === P.length) { audio.pluckRun(392); setTimeout(() => { layer('craft', false); res(true); }, 1300); }
    });
    $('#craft').onpointerup = (e) => { if (e.target === $('#craft')) { layer('craft', false); res(false); } };
    layer('craft', true);
  });
}
function choose(kind) {
  return new Promise(res => {
    const box = $('#choice-inner'); box.innerHTML = '';
    const opts = kind === 'stay' ? [['留在书里', true, ''], ['再想想', false, 'quiet']] : [['离席', true, ''], ['接着听', false, 'quiet']];
    for (const [label, val, cls] of opts) { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = () => { layer('choice', false); res(val); }; box.appendChild(b); }
    layer('choice', true);
  });
}

// ───────── 结局：先在书里演完，再回到书场 ─────────
const WHEEL_CAM = () => 2560 - painter.viewW * 0.5 + 60;
async function setStreet(camX) {
  S.scene = 'street'; S.camX = camX; S.camLock = camX; audio.setIndoor(false); audio.setAmbience(AMB.street, 1.5);
}
async function ramp(fn, ms) { const t0 = performance.now(); while (true) { const p = Math.min(1, (performance.now() - t0) / ms); fn(p); if (p >= 1) break; await sleep(30); } }
async function runEnding(type) {
  if (w.s.ending) return;
  const E = endingFor(w, type);
  w.s.ending = E.key; S.ending = E;
  closeDialog(); S.narrQ.length = 0; clearSpeech(); $('#sub-text').textContent = ''; S.player.target = null;
  const say = (id) => speakLine(id, { mode: 'cine' });
  const dawnUp = (ms) => ramp(p => { painter.dawn = Math.max(painter.dawn, p * 0.75); painter.wheelLit = Math.min(painter.wheelLit, 1 - p * 0.8); S.crowd = 1 - p; S.crowdA = 1 - p * 0.9; }, ms);
  if (E.outside) { // 离席：直接回到书场，老顾照旧说完
    await ink('in', 1100); S.cast = null; S.scene = 'teahouse'; S.mode = 'stage'; layer('hud', false); layer('stage', true); $('#st-text').textContent = '';
    audio.setIndoor(true); audio.setAmbience(AMB.teahouse); audio.setMusic(MOODS.teahouse); await ink('out', 1300);
    for (const id of E.lines) { if (id === 'eo1') audio.drum({ n: 3, dist: 0.8 }); await speakLine(id, { mode: 'stage' }); }
    clap(); await sleep(700); for (const id of E.frame) await speakLine(id, { mode: 'stage' });
    return finishEnding(E);
  }
  S.mode = 'cinema'; $('#hud').classList.add('cine'); layer('cinema', true); $('#cine-text').textContent = '';
  if (E.key === 'meet' || E.key === 'orig' || E.key === 'reply' || E.key === 'stay') {
    await fade(true, false, 900);
    await setStreet(WHEEL_CAM());
    S.player.hidden = E.key !== 'stay'; S.player.x = 2400;
    S.cast = [{ id: 'man', x: 2700, style: 'man', facing: -1, rim: 2, rimSide: -1, lantern: E.key === 'reply' ? 'gauze' : false, lanternLit: 0 }];
    audio.setMusic(E.key === 'meet' ? MOODS.meet : { ...MOODS.street, density: 0.2 });
    await fade(false, false, 1100);
  }
  if (E.key === 'meet') {
    await say(E.lines[0]);
    const lotus = E.lines[1] === 'em2a';
    S.cast.push({ id: 'heng', x: 2200, tx: 2610, speed: 90, style: 'heng', facing: 1, lantern: lotus ? 'lotus' : false, lanternLit: 1, rim: 2 });
    await say(E.lines[1]); await sleep(1400);
    S.cast[0].facing = -1; audio.motif(LOVE, { root: 329.63, vol: 0.09 });
    await say('em3'); await say('em4'); S.zoomT = 1.18;
    await say('em5'); await say('em6');
    audio.drum({ n: 5, dist: 0.5 }); await dawnUp(3000); S.zoomT = 1;
    await say('em7');
  } else if (E.key === 'orig') {
    audio.drum({ n: 5, dist: 0.5 }); await say('eo1'); await dawnUp(4000); await say('eo2');
    S.willow = true; S.cast[0].tx = 1700; S.cast[0].speed = 45; await say('eo3'); await say('eo4');
  } else if (E.key === 'reply') {
    await say('er1'); await say('rp1'); await say('rp2');
    S.cast[0].lanternLit = 1; await say('er3');
    audio.drum({ n: 5, dist: 0.5 }); await dawnUp(3000);
    S.cast[0].tx = 1800; S.cast[0].speed = 40; await say('er4'); await say('er5');
  } else if (E.key === 'door') {
    await fade(true, false, 900);
    S.scene = 'shop'; S.camLock = Math.max(0, 600 - painter.viewW * 0.5); S.camX = S.camLock; S.player.hidden = true;
    S.cast = [{ id: 'heng', x: 840, style: 'heng', facing: 1, pose: 'paint', rim: 1.8 }];
    audio.setIndoor(true); audio.setAmbience(AMB.shop); audio.setMusic({ ...MOODS.shop, density: 0.15 });
    await fade(false, false, 1100);
    await say('ed1'); await say('ed2');
    for (let i = 0; i < 3; i++) { audio._click(220, 0.12, 0.5); await sleep(380); }
    S.cast[0].pose = null; S.cast[0].facing = -1; await say('ed3');
    S.cast.push({ id: 'man', x: 60, tx: 560, speed: 80, style: 'man', facing: 1, rim: 1.6 }); audio.door(true);
    await say('ed4'); audio.motif(LOVE, { root: 293.66, vol: 0.08 });
    S.lotusHome = true; await say('ed5');
    audio.drum({ n: 5, dist: 0.8 }); await say('ed6');
  } else if (E.key === 'stay') {
    S.player.hidden = false; S.player.x = 2420; S.player.lantern = heldLantern() || 'round';
    await walkTo(2600); await say('es1'); S.player.lantern = false;
    audio.drum({ n: 5, dist: 0.6 }); await dawnUp(3500); await say('es2');
  }
  // 出书：墨把画面收走，回到茶馆
  await ink('in', 1200);
  S.cast = null; S.camLock = null; S.scene = 'teahouse'; S.mode = 'stage';
  layer('cinema', false); $('#hud').classList.remove('cine'); layer('hud', false); layer('stage', true); $('#st-text').textContent = '';
  painter.dawn = 0; painter.wheelLit = 1; S.crowd = 1; S.crowdA = 1;
  audio.setIndoor(true); audio.setAmbience(AMB.teahouse, 2); audio.setMusic(E.key === 'meet' ? { ...MOODS.teahouse, density: 0.3 } : MOODS.teahouse);
  await ink('out', 1400);
  if (E.key === 'meet') {
    await speakLine('fm1', { mode: 'stage' });
    ramp(p => { S.oldWoman = p; }, 3000); await speakLine('fm2', { mode: 'stage' });
    await speakLine('fm3', { mode: 'stage' }); clap(); await sleep(900);
  } else {
    if (E.key !== 'stay') { clap(); await sleep(700); }
    for (const id of E.frame) await speakLine(id, { mode: 'stage' });
  }
  return finishEnding(E);
}
async function finishEnding(E) {
  w.record('ending', { key: E.key, lines: E.lines });
  w.save(); dibenRemember(dibenCuts(w.log));
  await fade(true, true, 1500);
  layer('stage', false); layer('cinema', false); layer('hud', false);
  S.scene = 'teahouse'; S.player.hidden = true; S.cast = null; $('#world').classList.remove('soft');
  await fade(false, true, 1200);
  const hm = await huimuUI(w.log, E.key);
  w.s.hm = hm; w.save(); addToShelf();
  await fade(true, true, 900);
  layer('tihui', false);
  showChronicle({ log: w.log, ending: E.key, own: true, hm });
  await fade(false, true, 1500);
}

// ───────── 话本：你这一夜，写成新的一回 ─────────
let CH = null;

// ───────── 活字题回目 ─────────
// 字盘里只有这一夜真发生过的事；人和事配错了，老顾不印。印好的回目，由一块一块录好的字音拼着念出来。
const hmTone = (d) => (HM[d] || [])[1];
const hmText = (k) => { const v = HM[k]; return Array.isArray(v) ? v[0] : v; };
function hmLines(hm, ending) { return hm ? hm.map(([a, b]) => hmText(a) + hmText(b)) : (HUIMU[ending] || HUIMU.orig); }
async function readHuimu(hm, el) {
  // el: 一个可以逐字点亮的元素（印好的红纸），或者普通文字框
  for (let l = 0; l < 2; l++) {
    for (let s = 0; s < 2; s++) {
      const k = hm[l][s], id = 'hm_' + k, t = hmText(k);
      const marks = el.querySelectorAll ? el.querySelectorAll(`span:nth-of-type(${l + 1}) b[data-s="${s}"]`) : [];
      marks.forEach(b => b.classList.add('on'));
      let rv = () => {};
      if (el.classList.contains('cl-text')) { if (l + s === 0) el.textContent = ''; el.textContent += t + (s ? (l ? '' : '　') : ''); }
      const job = voice.speak({ id, text: t, speaker: 'shu' }, rv); S.job = job; await job.done;
      await sleep(s ? 520 : 90);
    }
  }
}
async function hmSay(id) {
  const el = $('#hm-say'); const rv = revealer(el, textOf(id), { lang });
  S.shuTalk = true; const job = voice.speak({ id, text: textOf(id), speaker: 'shu' }, rv); S.job = job; S.speaking = true;
  await job.done; rv(1); S.speaking = false; S.job = null; S.shuTalk = false;
}
function huimuUI(log, ending) {
  return new Promise(async (done) => {
    const box = $('#tihui'), whoT = $('#hm-who'), doT = $('#hm-do'), printB = $('#hm-print'), autoB = $('#hm-auto');
    const { whos, dos } = huimuTiles(log);
    const slots = [[null, null], [null, null]]; // [行][0 人 / 1 事] = key
    box.classList.remove('inking', 'printed'); $('#hm-say').textContent = '';
    const sorts = (t) => [...t].map(ch => `<i class="hm-sort">${ch}</i>`).join('');
    const tile = (k, kind) => { const b = document.createElement('button'); b.className = 'hm-tile ' + kind; b.dataset.k = k; b.setAttribute('aria-label', hmText(k)); b.innerHTML = sorts(hmText(k)); return b; };
    whoT.querySelectorAll('.hm-tile').forEach(n => n.remove()); doT.querySelectorAll('.hm-tile').forEach(n => n.remove());
    whos.forEach(k => whoT.appendChild(tile(k, 'who'))); dos.forEach(k => doT.appendChild(tile(k, 'do')));
    let busy = false;
    const render = () => {
      box.querySelectorAll('.hm-slot').forEach(sl => {
        const l = +sl.dataset.l, s = +sl.dataset.s, k = slots[l][s];
        sl.innerHTML = ''; sl.classList.remove('next');
        if (k) { const t = tile(k, s ? 'do' : 'who'); t.onclick = () => { if (busy) return; slots[l][s] = null; audio.paper(); render(); }; sl.appendChild(t); }
      });
      const used = new Set(slots.flat().filter(Boolean));
      box.querySelectorAll('.hm-case .hm-tile').forEach(t => t.classList.toggle('used', used.has(t.dataset.k)));
      for (const s of [0, 1]) { const l = slots[0][s] ? (slots[1][s] ? -1 : 1) : 0; if (l >= 0) box.querySelector(`.hm-slot[data-l="${l}"][data-s="${s}"]`).classList.add('next'); }
      printB.disabled = slots.flat().some(k => !k);
    };
    box.querySelectorAll('.hm-case').forEach(c => c.onclick = (e) => {
      const t = e.target.closest('.hm-tile'); if (!t || busy || t.classList.contains('used')) return;
      const s = t.classList.contains('do') ? 1 : 0; const l = !slots[0][s] ? 0 : !slots[1][s] ? 1 : -1;
      if (l < 0) { toast('这一格排满了。点一下排好的字，可以取下来。'); return; }
      slots[l][s] = t.dataset.k; audio.sort(); render();
    });
    const finish = async (hm) => {
      busy = true;
      if (hm) {
        const sheet = $('#hm-sheet'); const sp = sheet.querySelectorAll('span');
        hm.forEach(([a, b], l) => { sp[l].innerHTML = `<b data-s="0">${hmText(a)}</b><b data-s="1">${hmText(b)}</b>`; });
        box.classList.add('inking'); audio.paper(); await sleep(1300);
        box.classList.add('printed'); audio.clap(0.9); await sleep(900);
        await hmSay('hm_read'); await sleep(250);
        S.shuTalk = true; await readHuimu(hm, sheet); S.shuTalk = false; await sleep(1400);
      }
      done(hm);
    };
    printB.onclick = async () => {
      if (busy || printB.disabled) return; busy = true;
      let hm = slots.map(r => [...r]);
      const j = judgeHuimu(log, hm, hmTone);
      if (j.lie.some(Boolean)) {
        j.lie.forEach((bad, l) => { if (bad) box.querySelectorAll(`.hm-slot[data-l="${l}"] .hm-tile`).forEach(t => t.classList.add('lie')); });
        audio.clap(0.5); await hmSay('hm_lie');
        j.lie.forEach((bad, l) => { if (bad) slots[l][1] = null; });
        render(); busy = false; return;
      }
      if (j.swap) { await hmSay('hm_swap'); hm = [hm[1], hm[0]]; slots.reverse(); render(); await sleep(400); }
      else if (j.same) await hmSay('hm_same');
      else await hmSay(j.good ? 'hm_good' : 'hm_flat');
      finish(hm);
    };
    autoB.onclick = async () => { if (busy) return; busy = true; await hmSay('hm_self'); done(null); };
    render();
    S.mode = 'tihui'; layer('tihui', true); audio.paper();
    busy = true; await hmSay('hm_intro'); busy = false;
  });
}
// ───────── 灯谜 ─────────
const norm = (t) => t.replace(/[\s，。！？、,.!?「」“”"'：:谜底是就吧啊呀吗]/g, '');
async function sayIn(id) {
  const el = $('#r-say'); const rv = revealer(el, textOf(id), { lang });
  const job = voice.speak({ id, text: textOf(id), speaker: 'tan' }, rv); S.job = job; S.speaking = true;
  await job.done; rv(1); S.speaking = false; S.job = null;
}
function riddleUI(k) {
  const R = RIDDLES[k];
  return new Promise(async (done) => {
    const strip = $('#r-strip'), form = $('#r-form'), inp = $('#r-in'), tip = $('#r-tip'), box = $('#riddle');
    $('#r-q').textContent = R.q; $('#r-kind').textContent = R.kind; $('#r-by').textContent = R.by ? '落款 · ' + R.by : '';
    strip.className = 'r-strip'; box.classList.remove('torn'); tip.textContent = ''; inp.value = ''; $('#r-say').textContent = '';
    box.querySelector('[data-r=give]').hidden = true; form.hidden = false;
    const prev = S.mode; S.mode = 'riddle'; layer('riddle', true); audio.paper();
    let tries = 0, hinted = false, busy = false;
    const finish = async (verb) => {
      layer('riddle', false); S.mode = prev; await sleep(500);
      if (!verb) return done();
      const r = await ex.run({ verb, k }); w.advance(r.cost || 0); updateClock(); await perform(r.seq || []); done();
    };
    const hint = async () => { if (hinted) return; hinted = true; box.querySelector('[data-r=give]').hidden = false; await sayIn(R.hint); };
    const tear = () => new Promise(res => {
      strip.classList.add('tearable'); tip.textContent = '猜着了 · 把谜条往下一拉，揭下来';
      let y0 = null;
      const go = () => { strip.onpointerdown = strip.onpointermove = strip.onpointerup = null; strip.classList.remove('tearable'); strip.classList.add('torn'); box.classList.add('torn'); audio.paper(); tip.textContent = ''; setTimeout(res, 1000); };
      strip.onpointerdown = (e) => { y0 = e.clientY; strip.setPointerCapture && strip.setPointerCapture(e.pointerId); };
      strip.onpointermove = (e) => { if (y0 != null && e.clientY - y0 > 50) go(); };
      strip.onpointerup = () => { if (y0 != null) go(); };
    });
    form.onsubmit = async (e) => {
      e.preventDefault(); if (busy) return; const a = norm(inp.value); if (!a) return;
      busy = true; inp.blur();
      if (R.ans.some(x => a.includes(x))) {
        form.hidden = true; box.querySelectorAll('.r-acts button').forEach(b => b.hidden = true);
        audio.pluckRun(330); await sayIn(R.ok); await tear(); busy = false; return finish('riddle_solved');
      }
      tries++; form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); inp.value = '';
      await sayIn('tan_wrong'); if (tries >= 1) await hint(); busy = false;
    };
    box.querySelectorAll('.r-acts button').forEach(b => { b.hidden = b.dataset.r === 'give'; b.onclick = async () => {
      if (busy) return; busy = true;
      if (b.dataset.r === 'hint') { await hint(); busy = false; }
      else if (b.dataset.r === 'give') { busy = false; finish('riddle_giveup'); }
      else { busy = false; finish(null); }
    }; });
    await sayIn(R.read);
    if (matchMedia('(pointer: fine)').matches) inp.focus();
  });
}

// ───────── 老顾的底本 ─────────
function dibenAll() { try { return JSON.parse(lsGet('sy:diben') || '[]'); } catch (e) { return []; } }
function dibenRemember(ids) { const all = new Set(dibenAll()); const before = all.size; ids.forEach(i => all.add(i)); if (all.size !== before) lsSet('sy:diben', JSON.stringify([...all])); return before; }
const slipQ = [];
async function checkDiben() {
  const cuts = dibenCuts(w.log), shown = w.s.seen.dibenShown || (w.s.seen.dibenShown = []);
  const fresh = cuts.filter(id => !shown.includes(id)); if (!fresh.length) return;
  const firstEver = !dibenAll().length;
  shown.push(...fresh); dibenRemember(fresh); w.save();
  $('#btn-diben').classList.add('new');
  for (const id of fresh) slipQ.push(id);
  const run = runSlips();
  if (firstEver) { await run; await speakLine('sh_diben'); toast('右上角「本」：老顾的底本，划掉的每一句，都是你改的', 4200); }
}
async function runSlips() {
  if (runSlips.busy) return runSlips.busy;
  runSlips.busy = (async () => {
    const el = $('#db-slip');
    while (slipQ.length) {
      const b = DIBEN.find(d => d.id === slipQ.shift()); if (!b) continue;
      el.querySelector('.o').innerHTML = '<span>' + b.text + '</span>'; el.querySelector('.ed').textContent = b.edit || '';
      el.classList.remove('cut'); el.classList.add('on'); await sleep(750);
      el.classList.add('cut'); audio.paper(); await sleep(2900);
      el.classList.remove('on'); await sleep(800);
    }
    runSlips.busy = null;
  })();
  return runSlips.busy;
}
function showDiben(mode) {
  const all = new Set(dibenAll());
  const cur = new Set(mode === 'game' ? dibenCuts(w.log) : all);
  const seenOpen = new Set(w.s.seen.dibenOpened || []);
  const changeable = DIBEN.filter(d => !d.fixed).length;
  const beats = DIBEN.map(d => {
    let cls = 'db-beat', ed = d.edit || '';
    if (d.fixed) { cls += ' fixed'; ed = d.fixed; }
    else if (cur.has(d.id)) { cls += ' cut'; if (mode === 'game' && !seenOpen.has(d.id)) cls += ' fresh'; }
    else if (all.has(d.id)) { cls += ' old'; ed = d.edit + '（前一回）'; }
    else ed = '';
    return `<div class="${cls}"><p class="o"><span>${d.text}</span></p><p class="ed">${ed}</p></div>`;
  }).join('');
  const nAll = DIBEN.filter(d => !d.fixed && all.has(d.id)).length;
  const foot = (mode === 'game' ? `此回改了<b>${hanNum(cur.size)}</b>处 · ` : '') + `四十年来，共改<b>${hanNum(nAll)}</b>处，凡${hanNum(changeable)}处可改`;
  $('#db-page').innerHTML = `<div class="db-head">老顾手录</div><div class="db-title">上元夜 · 底本</div>${beats}<div class="db-foot">${foot}</div>`;
  if (mode === 'game') { w.s.seen.dibenOpened = [...cur]; $('#btn-diben').classList.remove('new'); }
  showDiben.prev = S.mode; S.mode = 'diben'; audio.paper();
  if (mode === 'all') layer('title', false);
  layer('diben', true); const sc = $('#db-scroll'); sc.scrollLeft = sc.scrollWidth;
}
function closeDiben() { layer('diben', false); audio.paper(); S.mode = showDiben.prev === 'diben' ? 'title' : (showDiben.prev || 'title'); if (S.mode === 'title') layer('title', true); }
function hanNum(n) { const d = '〇一二三四五六七八九'; if (n < 10) return d[n]; if (n < 20) return '十' + (n % 10 ? d[n % 10] : ''); return d[Math.floor(n / 10)] + '十' + (n % 10 ? d[n % 10] : ''); }
function showChronicle({ log, ending, own, shared, hm }) {
  S.mode = 'chronicle';
  const paras = composer.compose(log, {});
  if (hm && judgeHuimu(log, hm, hmTone).lie.some(Boolean)) hm = null; // 分享来的回目也要经得起核对
  CH = { paras, ending, own, log, hm };
  const hmT = hmLines(hm, ending);
  const n = paras.flat().length;
  const body = paras.map(p => {
    const poem = p.some(id => /^c_poem/.test(id));
    return p.map(id => /^c_poem/.test(id) ? `</p><p class="poem"><span data-id="${id}">${textOf(id)}</span>` : `<span data-id="${id}">${textOf(id)}</span>`).join('').replace(/^/, '<p>') + '</p>';
  }).join('').replace(/<p><\/p>/g, '');
  $('#chron-page').innerHTML = `<div class="ch-head">${shared ? UI.shared : '新编 · 上元夜'}</div>
    <div class="ch-hm${hm ? ' own' : ''}"><span>${hmT[0]}</span><span>${hmT[1]}</span></div>
    <div class="ch-by">${UI.chronBy} · 凡${hanNum(n)}段${(() => { const k = dibenCuts(log).length; return k ? ' · 改底本' + hanNum(k) + '处' : ''; })()}</div>
    ${body}
    <div class="end-mark">完</div>
    <div class="stamp">${ENDINGS[ending] || ''}</div>`;
  const act = $('#chron-actions'); act.innerHTML = '';
  const btn = (label, fn, cls = '') => { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = fn; act.appendChild(b); };
  btn(UI.listen, () => listenChronicle(), 'primary');
  btn(UI.share, shareChronicle);
  if (parser.ok) btn('AI 改写（实验）', aiRewrite);
  btn(shared ? UI.enterWorld : UI.again, () => { location.hash = ''; newGame(); });
  btn(UI.back, () => { location.hash = ''; backToTitle(); });
  const tip = document.createElement('div'); tip.className = 'tip'; tip.textContent = '竖排，从右往左读 · 左右滑动翻页'; act.appendChild(tip);
  S.scene = 'teahouse'; S.player.hidden = true; $('#world').classList.add('soft');
  layer('chronicle', true); $('#chronicle').scrollTop = 0;
  const sc = $('#ch-scroll'); sc.scrollLeft = sc.scrollWidth; // 从右边开始
}
const SCENE_FOR = [[/^c_(open|open2)$/, 'teahouse'], [/^(c_(shop|heng|help|rabbit|reply$|lotus_home|note_show|tell_heng)|ed)/, 'shop'], [/^c_(market|kang|drink|note_found|note_given|note_steal|trade|story)/, 'market'], [/^(em|eo|er|es|rp|c_(tell_man|man_run|reply_give|poem))/, 'street:wheel']];
async function listenChronicle() {
  const box = $('#chron-listen');
  const hm = hmLines(CH.hm, CH.ending);
  box.innerHTML = `<div class="cl-head">${hm[0]}　${hm[1]}</div><div class="cl-text"></div><button class="cl-stop">停止</button>`;
  let stop = false; box.querySelector('.cl-stop').onclick = () => { stop = true; skipLine(); };
  $('#chronicle').classList.add('listening'); $('#world').classList.remove('soft'); S.mode = 'listen';
  audio.setMusic({ ...MOODS.street, density: 0.2 });
  if (CH.hm) { audio.clap(0.8); await sleep(500); S.shuTalk = true; await readHuimu(CH.hm, box.querySelector('.cl-text')); S.shuTalk = false; await sleep(700); }
  for (const id of CH.paras.flat()) {
    if (stop) break;
    let sc = 'street', cx = null; for (const [re, s] of SCENE_FOR) if (re.test(id)) { [sc, cx] = s.split(':'); break; }
    if (sc !== S.scene || (cx === 'wheel' && S.camLock !== WHEEL_CAM())) {
      await fade(true, false, 500); S.scene = sc; S.cast = null;
      const W = sc === 'teahouse' ? 0 : SCENES[sc].w;
      S.camX = cx === 'wheel' ? WHEEL_CAM() : sc === 'street' ? 300 : Math.max(0, W / 2 - painter.viewW / 2); S.camLock = S.camX;
      audio.setIndoor(sc !== 'street'); audio.setAmbience(AMB[sc]); await fade(false, false, 700);
    }
    if (sc === 'street' && cx !== 'wheel') S.camLock = S.camX + 160;
    const el = box.querySelector('.cl-text'); const rv = revealer(el, textOf(id), { lang });
    const job = voice.speak({ id, text: textOf(id), speaker: spkOf(id) }, rv); S.job = job; S.shuTalk = S.scene === 'teahouse'; await job.done; rv(1); S.shuTalk = false; await sleep(450);
  }
  S.camLock = null; S.mode = 'chronicle'; S.scene = 'teahouse';
  $('#chronicle').classList.remove('listening'); $('#world').classList.add('soft');
}
function shareChronicle() {
  // 只分享事实；收到的人在自己的设备上，按同样的规则把这一回重新写出来
  const slim = CH.log.filter(e => !['look', 'zone', '_tick'].includes(e.type) || e.item === 'stall').map(e => { const o = { ...e }; delete o.at; return o; });
  const url = location.href.split('#')[0] + '#c=' + encodeLog({ l: slim, e: CH.ending, ...(CH.hm ? { h: CH.hm } : {}) });
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast(UI.copied)).catch(() => {
    const i = document.createElement('input'); i.value = url; i.readOnly = true; i.style.cssText = 'width:100%;margin-top:14px;font-size:12px;padding:6px;background:transparent;color:inherit;border:1px solid rgba(120,100,80,.4)';
    $('#chron-actions').appendChild(i); i.select();
  });
}
async function aiRewrite() {
  const facts = CH.log.map(e => ({ type: e.type, t: fmtTime(e.t), ...e }));
  toast('正在依着事实重写……', 4000);
  const ids = new Set(['man', 'heng', 'kang', 'lotus', 'note', 'street', 'shop', 'market', 'wheel', 'anxi']);
  CH.log.forEach(e => { ['npc', 'item'].forEach(k => e[k] && ids.add(e[k])); });
  const text = await remoteChronicle(API, { facts, lang, style: '中国古典话本口吻，说书人第三人称称“那看官”，400 至 600 字，只写事实里发生过的事', lexicon: LEXICON, allowedIds: [...ids] });
  if (!text) { toast('AI 不可用，或改写违背了事实，保留原来的一回。', 4000); return; }
  const p = document.createElement('p'); p.style.color = '#5a3a2a'; p.textContent = text; $('#chron-page').insertBefore(p, $('.end-mark'));
}
function addToShelf() { try { const sh = JSON.parse(lsGet('sy:shelf') || '[]'); sh.unshift({ at: Date.now(), e: w.s.ending, log: w.log, hm: w.s.hm || null }); lsSet('sy:shelf', JSON.stringify(sh.slice(0, 12))); } catch (e) {} }
function showShelf() {
  let sh = []; try { sh = JSON.parse(lsGet('sy:shelf') || '[]'); } catch (e) {}
  const box = $('#shelf-inner');
  box.innerHTML = `<h2>${UI.shelf}</h2>` + (sh.length ? sh.map((b, i) => `<button class="book" data-i="${i}"><b>${hmLines(b.hm, b.e).join('　')}</b><small>${ENDINGS[b.e] || ''} · ${new Date(b.at).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></button>`).join('') : '<p class="empty">还没有写成的一回。</p>') + '<button class="back">返回</button>';
  box.querySelectorAll('.book').forEach(b => b.onclick = () => { layer('shelf', false); layer('title', false); const e = sh[+b.dataset.i]; showChronicle({ log: e.log, ending: e.e, own: false, hm: e.hm }); });
  box.querySelector('.back').onclick = () => layer('shelf', false);
  layer('shelf', true);
}

// ───────── 书页 ─────────
function openJournal() {
  if (S.mode !== 'explore') return;
  const f = (k) => w.flag(k);
  $('#j-time').textContent = `${fmtTime(w.time)} · 五更晓鼓，驼队出城`;
  const man = !f('met_man') ? '灯轮底下，还没说上话' : f('man_runs') ? '离开了灯轮' : f('man_note') ? '在等阿蘅。花笺藏在她的莲花灯里' : '在等一个人';
  const heng = !f('met_heng') ? '永兴坊，那家没挂灯的灯坊' : f('heng_goes') ? '提着灯，去了灯轮' : f('heng_lotus') ? '不知道有花笺这回事' : '今年不想点灯';
  const kang = !f('met_kang') ? '西市胡人酒肆' : f('lotus_got') ? '把莲花灯给了你' : '要把莲花灯带回康国';
  $('#j-people').innerHTML = [['顾小满', man, f('met_man')], ['阿蘅', heng, f('met_heng')], ['康大', kang, f('met_kang')]].map(([n, s, k]) => `<li class="${k ? '' : 'dim'}">${n}<small>${s}</small></li>`).join('');
  $('#j-items').innerHTML = w.s.inv.map(i => `<li>${ITEMS[i].zh}<small>${ITEMS[i].desc}</small></li>`).join('') || '<li class="dim">两手空空</li>';
  $('#j-thoughts').innerHTML = thoughts(w).map(x => `<li>${x}</li>`).join('') || '<li>……</li>';
  layer('journal', true);
}
$('#incense').onclick = openJournal;
$('#btn-menu').onclick = openJournal;
$('#journal').addEventListener('click', (e) => { if (e.target === $('#journal') || e.target.dataset.close !== undefined) layer('journal', false); });
$('[data-act=save]').onclick = () => { w.save(); toast(UI.saved); };
$('[data-act=speed]').onclick = () => { voice.rate = voice.rate >= 1.15 ? 0.9 : voice.rate + 0.125; $('[data-act=speed]').textContent = '语速 ' + voice.rate.toFixed(2) + '×'; };
$('[data-act=quit]').onclick = () => { w.save(); location.reload(); };
$('#btn-sound').onclick = () => { audio.setMuted(!audio.muted); $('#btn-sound').classList.toggle('off', audio.muted); };

// ───────── 封面 / 书场开场 ─────────
function applyTitle() {
  $('[data-act=start]').textContent = w.hasSave() ? UI.newgame : UI.begin;
  $('[data-act=continue]').hidden = !w.hasSave();
  $('[data-act=diben]').hidden = !dibenAll().length;
  $('[data-act=speed]').textContent = '语速 ' + voice.rate.toFixed(2) + '×';
}
async function boot() {
  applyTitle();
  requestAnimationFrame(loop);
  window.addEventListener('resize', () => painter.resize());
  S.scene = 'teahouse'; $('#world').classList.add('blur');
  $('[data-act=start]').onclick = () => newGame();
  $('[data-act=continue]').onclick = () => continueGame();
  $('[data-act=shelf]').onclick = () => showShelf();
  $('[data-act=diben]').onclick = () => showDiben('all');
  $('#btn-diben').onclick = (e) => { e.stopPropagation(); if (S.mode === 'explore' && !S.busy) showDiben('game'); };
  $('#db-close').onclick = closeDiben;
  await voice.init(); await parser.init();
  $('#ai-badge').textContent = parser.ok ? UI.aiOn : '';
  const m = location.hash.match(/#c=(.+)/);
  if (m) { const d = decodeLog(m[1]); if (d) { layer('title', false); showChronicle({ log: d.l, ending: d.e, own: false, shared: true, hm: d.h }); } }
}
function backToTitle() {
  layer('chronicle', false); layer('hud', false); layer('stage', false); S.mode = 'title'; S.scene = 'teahouse'; S.oldWoman = 0;
  $('#world').classList.remove('soft'); $('#world').classList.add('blur'); applyTitle(); layer('title', true);
}
async function newGame() {
  audio.unlock(); await sleep(50);
  w.reset(); w.clearSave(); S.cast = null; S.willow = false; S.oldWoman = 0; S.lotusHome = false; S.ending = null; S.player.lantern = undefined;
  painter.dawn = 0; painter.wheelLit = 1; S.crowd = 1; S.crowdA = 1;
  layer('title', false); layer('chronicle', false); layer('shelf', false);
  S.mode = 'stage'; S.scene = 'teahouse'; S.player.hidden = true; S.zoom = 1.0; S.zoomT = 1.0;
  $('#world').classList.remove('blur', 'soft'); $('#st-text').textContent = '';
  audio.setIndoor(true); audio.setAmbience(AMB.teahouse, 3); audio.setMusic(MOODS.teahouse);
  voice.prefetch(['f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07', 'f08']);
  await sleep(1600);
  layer('stage', true);
  // 看官再来，老顾记得上一回
  let last = null; try { last = (JSON.parse(lsGet('sy:shelf') || '[]')[0] || {}).e; } catch (e) {}
  const f12 = last ? ({ meet: 'f12_meet', door: 'f12_door', reply: 'f12_reply', stay: 'f12_stay' }[last] || 'f12_plain') : 'f12';
  for (const id of ['f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07', 'f08', 'f09', 'f10', 'f11', f12, 'f13']) {
    if (id === 'f04') { clap(); await sleep(600); }
    if (id === 'f07') voice.prefetch(['f09', 'f10', 'f11', f12, 'f13', 'f14', 'a01', 'a02', 'a03', 'a04']);
    if (id === 'f11') S.zoomT = 1.12;
    await speakLine(id, { mode: 'stage' });
  }
  // 醒木一响，墨化开，你就在书里了
  S.zoomT = 1; clap(); await sleep(200);
  await ink('in', 1300);
  await speakLine('f14', { mode: 'stage' });
  audio.drum({ n: 1, dist: 0.3 });
  layer('stage', false);
  S.scene = 'street'; w.s.place = 'street'; S.player.x = 520; S.player.hidden = false; S.player.facing = 1; S.camX = 300;
  audio.setIndoor(false); audio.setAmbience(AMB.street, 2); audio.setMusic(MOODS.street);
  await ink('out', 1800);
  enterWorld();
}
async function enterWorld() {
  S.mode = 'explore'; layer('hud', true); updateClock();
  w.record('arrive');
  S.busy = true;
  S.player.target = 640;
  await speakLine('a01'); await speakLine('a02'); await speakLine('a03'); await speakLine('a04');
  S.busy = false;
  await checkDiben();
  const h = $('#hint'); h.textContent = UI.walkHint; h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 6500);
  w.save(); pumpNarr();
}
async function continueGame() {
  audio.unlock(); await sleep(50);
  if (!w.load()) return newGame();
  layer('title', false); $('#world').classList.remove('blur');
  if (w.s.ending) { showChronicle({ log: w.log, ending: w.s.ending, own: true }); return; }
  S.scene = w.s.place; S.player.x = w.s.x || 640; S.player.hidden = false; S.cast = null;
  const sp = SCENES[S.scene]; S.camX = Math.max(0, Math.min(sp.w - painter.viewW, S.player.x - painter.viewW * 0.42));
  audio.setIndoor(sp.indoor); audio.setAmbience(AMB[S.scene]); audio.setMusic(MOODS[S.scene]);
  S.mode = 'explore'; layer('hud', true); updateClock();
}

window.__sy = { w, S, ex, painter, audio, voice, runAction, transition, perform, parser: localParser, newGame, showChronicle, runEnding, interlude };
boot();
