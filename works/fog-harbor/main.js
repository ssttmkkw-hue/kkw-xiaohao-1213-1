// 雾港来信 — orchestration: modes, transitions, input, performance of action results.
import { AudioDirector } from '../../engine/audio.js';
import { VoiceService, revealer } from '../../engine/voice.js';
import { LocalIntentParser, RemoteIntentProvider } from '../../engine/intent.js';
import { encodeLog, decodeLog } from '../../engine/state.js';
import { remoteChronicle } from '../../engine/chronicle.js';
import { L, C, SPEAKERS, UI, ITEMS, TITLE } from './content.js';
import { makeWorld, makeExecutor, SCENES, LEXICON, COST, START, TIDE, fmtTime, present, zhouLoc, R, endingSequence, thoughts, makeComposer } from './logic.js';
import { Painter } from './scenes.js';

const $ = (s) => document.querySelector(s);
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const LINES = { ...L, ...C };
const params = new URLSearchParams(location.search);
const API = params.get('api') || window.EN_API || null;

let lang = params.get('lang') || lsGet('fh:lang') || (/^zh/i.test(navigator.language) ? 'zh' : 'en');
const t = (o) => (o ? (o[lang] ?? o.zh) : '');
const textOf = (id) => (LINES[id] ? LINES[id][lang === 'zh' ? 1 : 2] : '');
const nameOf = (spk) => t(SPEAKERS[spk]);

// ───────── core objects ─────────
const audio = new AudioDirector();
const voices = Object.fromEntries(Object.entries(SPEAKERS).map(([k, v]) => [k, v.web]));
const voice = new VoiceService(audio, { base: '../../assets/audio/fog-harbor/', lang, api: API, voices });
const painter = new Painter($('#world'));
painter.font = "'FH Serif','EB Garamond','Songti SC',serif";
const w = makeWorld();
const ex = makeExecutor(w);
const localParser = new LocalIntentParser(LEXICON);
const allowed = { verbs: Object.keys(LEXICON.verbs).concat(['unknown']), entities: Object.keys(LEXICON.entities) };
const parser = new RemoteIntentProvider(API, localParser, allowed);
const composer = makeComposer(LINES);

const S = {
  mode: 'title', scene: 'street', camX: 0, zoom: 1, zoomT: 1,
  player: { x: 300, facing: 1, walk: 0, target: null, onArrive: null, hidden: true, alpha: 1 },
  ferry: -60, speaking: false, job: null, busy: false, narrQ: [], focus: null, menuSpot: null,
  lampLit: false, dawn: null, stepT: 0, lastTap: 0, camLock: null,
};

const SPOT_NAMES = {
  bell: ['铜钟', 'The bell'], cat: ['黑猫', 'Black cat'], flagstone: ['干净的地砖', 'Clean flagstone'], inn_door: ['潮声旅馆', 'Tidesound Inn'],
  post_door: ['邮局', 'Post office'], no7: ['七号', 'No. 7'], umbrella: ['伞架', 'Umbrella stand'], cup: ['两只茶杯', 'Two cups'], radio: ['收音机', 'Radio'],
  stairs: ['楼梯', 'Stairs'], exit: ['出门', 'Go out'], wall: ['死信墙', 'Dead letters'], ledger: ['账簿', 'Ledger'], boat: ['纸船', 'Paper boats'], oil: ['库房', 'Storeroom'],
  desk: ['书桌', 'Desk'], photo: ['合影', 'Photograph'], stairs_up: ['上楼', 'Upstairs'], stairs_down: ['下楼', 'Downstairs'], lens: ['透镜', 'The lens'], ferry: ['渡船', 'The ferry'],
};
const SPOT_Y = { bell: 400, cat: 515, flagstone: 455, inn_door: 470, post_door: 470, no7: 395, umbrella: 360, cup: 430, radio: 390, stairs: 330, exit: 440, wall: 180, ledger: 410, boat: 380, oil: 470, desk: 420, photo: 285, stairs_up: 300, stairs_down: 300, lens: 290, ferry: 520 };
const VERB_LABEL = { look: 'look', take: 'take', ring: ['敲钟', 'Ring it'], pet: 'pet', rest: 'rest', rub: 'rub', read: ['读日志', 'Read the log'], light: 'light' };

const MOODS = {
  street: { root: 146.83, scale: [0, 3, 5, 7, 10], density: 0.3, drone: 0.5, tempo: 2.3 },
  inn: { root: 174.61, scale: [0, 2, 4, 7, 9], density: 0.42, drone: 0.3, tempo: 1.9 },
  post: { root: 164.81, scale: [0, 2, 3, 7, 8], density: 0.28, drone: 0.4, tempo: 2.5 },
  lh: { root: 146.83, scale: [0, 2, 3, 7, 10], density: 0.22, drone: 0.7, tempo: 2.8 },
  lamp: { root: 146.83, scale: [0, 2, 3, 7, 10], density: 0.22, drone: 0.75, tempo: 2.8 },
  dawn: { root: 196, scale: [0, 2, 4, 7, 9], density: 0.5, drone: 0.25, tempo: 1.5 },
  light: { root: 220, scale: [0, 2, 4, 7, 9, 12], density: 0.65, drone: 0.4, tempo: 1.1 },
};
const AMB = {
  street: { sea: 0.7, wind: 0.35, rain: 0.22 }, inn: { sea: 0.45, fire: 0.55, rain: 0.2, room: 0.25 }, post: { sea: 0.4, clock: 0.45, room: 0.35, rain: 0.2 },
  lh: { sea: 0.75, wind: 0.6 }, lamp: { sea: 0.9, wind: 0.85, rain: 0.3 }, prologue: { sea: 0.35, wind: 0.2, room: 0.7 }, dawn: { sea: 0.6, wind: 0.15 },
};
const WEI_MOTIF = [[7, 0, 4], [5, 1, 4], [3, 2, 4], [5, 3, 4], [0, 4.5, 6], [-2, 6, 6]];

// ───────── i18n ─────────
function applyLang() {
  document.body.classList.toggle('en', lang === 'en');
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  voice.lang = lang;
  $('#t-name').textContent = t(TITLE); $('#t-sub').textContent = lang === 'zh' ? TITLE.en : TITLE.zh;
  $('[data-i18n=kicker]').textContent = lang === 'zh' ? '可游历小说 · 第一夜' : 'An Explorable Novel · Night One';
  $('[data-act=start]').textContent = w.hasSave() ? t(UI.newgame) : (lang === 'zh' ? '开始' : 'Begin');
  $('[data-act=continue]').textContent = t(UI.cont);
  $('[data-act=continue]').hidden = !w.hasSave();
  $('[data-act=shelf]').textContent = t(UI.shelf);
  $('#t-foot').textContent = t(UI.start);
  document.querySelectorAll('.t-lang button').forEach(b => b.classList.toggle('sel', b.dataset.lang === lang));
  $('#intent-in').placeholder = t(UI.intentPh);
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(UI[el.dataset.t]));
  $('[data-act=save]').textContent = lang === 'zh' ? '保存' : 'Save';
  $('[data-act=speed]').textContent = (lang === 'zh' ? '语速 ' : 'Voice speed ') + voice.rate.toFixed(2) + '×';
  $('[data-act=quit]').textContent = lang === 'zh' ? '回到封面' : 'Back to cover';
  document.title = `${t(TITLE)} · ${lang === 'zh' ? TITLE.en : TITLE.zh}`;
}

// ───────── layers ─────────
function layer(id, on) { $('#' + id).classList.toggle('on', on); }
function toast(html, ms = 2600) { const el = $('#toast'); el.innerHTML = html; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), ms); }
async function fade(on, white = false, ms = 1000) { const f = $('#fader'); f.classList.toggle('white', white); f.style.transitionDuration = ms + 'ms'; f.classList.toggle('on', on); await sleep(ms); }

// ───────── geometry ─────────
const sceneW = () => SCENES[S.scene].w;
const groundAt = (x) => (S.scene === 'street' ? painter.groundAt(x) : 560);
function toScreen(x, y) {
  const s = painter.s, z = S.zoom, fx = painter.W / 2, fy = painter.H * 0.62;
  const X = s * (x - S.camX), Y = s * (y + painter.extra * 0.62);
  return [fx + z * (X - fx), fy + z * (Y - fy)];
}
function toWorldX(sx) { const s = painter.s, z = S.zoom, fx = painter.W / 2; return ((sx - fx) / z + fx) / s + S.camX; }

// ───────── speech ─────────
function npcScreenPos(id) {
  const n = currentNpcs().find(n => n.id === id); if (!n) return null;
  const top = groundAt(n.x) - (n.pose === 'sit' ? 150 : (n.style === 'cat' ? 40 : 150));
  return toScreen(n.x, top);
}
function clearSpeech() { $('#bubbles').innerHTML = ''; }
async function speakLine(id, { mode } = {}) {
  if (!LINES[id]) return;
  const spk = LINES[id][0], text = textOf(id);
  const m = mode || (S.mode === 'cinema' ? 'cine' : 'auto');
  let reveal, el, anchor = null;
  clearTimeout(speakLine._fade);
  if (m === 'cine') { el = $('#cine-text'); el.classList.remove('fade'); reveal = revealer(el, text, { lang }); }
  else if (m === 'book') {
    const box = $('#book-lines'); box.querySelectorAll('p').forEach(p => p.classList.add('past'));
    el = document.createElement('p'); if (text.length < 10) el.classList.add('short'); box.appendChild(el); reveal = revealer(el, text, { lang });
    while (box.children.length > 8) box.removeChild(box.firstChild);
  } else {
    const pos = spk !== 'n' ? npcScreenPos(spk) : null;
    clearSpeech();
    if (pos) {
      el = document.createElement('div'); el.className = 'bubble ' + spk;
      el.innerHTML = `<span class="who">${nameOf(spk)}</span><span class="tx"></span>`;
      $('#bubbles').appendChild(el); anchor = spk;
      reveal = revealer(el.querySelector('.tx'), text, { lang });
      $('#sub-text').textContent = '';
    } else {
      el = $('#sub-text'); el.classList.remove('fade');
      const shown = spk === 'n' ? text : `${nameOf(spk)}：${text}`;
      reveal = revealer(el, shown, { lang });
    }
  }
  S.bubbleAnchor = anchor;
  const pos = anchor ? npcScreenPos(anchor) : null;
  const pan = pos ? Math.max(-0.8, Math.min(0.8, (pos[0] / painter.W) * 2 - 1)) : 0;
  S.speaking = true; $('#hud').classList.add('speaking');
  const job = voice.speak({ id, text, speaker: spk, pan }, (p) => reveal(p));
  S.job = job;
  await job.done;
  reveal(1);
  S.speaking = false; S.job = null; $('#hud').classList.remove('speaking');
  await sleep(m === 'book' ? 650 : 380);
  if (m === 'auto') speakLine._fade = setTimeout(() => { $('#sub-text').classList.add('fade'); document.querySelectorAll('.bubble').forEach(b => b.classList.add('fade')); }, 2600);
}
async function speakFree(text, spk) { // AI improvisation (no prebaked clip)
  const pos = npcScreenPos(spk); clearSpeech();
  const el = document.createElement('div'); el.className = 'bubble ' + spk; el.innerHTML = `<span class="who">${nameOf(spk)}</span><span class="tx"></span>`;
  $('#bubbles').appendChild(el); S.bubbleAnchor = pos ? spk : null;
  const reveal = revealer(el.querySelector('.tx'), text, { lang });
  const job = voice.speak({ id: null, text, speaker: spk }, reveal); S.job = job; S.speaking = true; await job.done; S.speaking = false;
}
function skipLine() { if (S.job) S.job.cancel(); }

// narration queue for zone / time lines (non-blocking for walking)
function queueNarr(id) { S.narrQ.push(id); pumpNarr(); }
async function pumpNarr() {
  if (S.pumping || S.busy || S.mode !== 'explore') return;
  S.pumping = true;
  while (S.narrQ.length && !S.busy && S.mode === 'explore') { const id = S.narrQ.shift(); await speakLine(id); }
  S.pumping = false;
}

// ───────── npcs per scene ─────────
function currentNpcs() {
  const out = []; const sc = S.scene;
  if (S.dawn) return dawnNpcs();
  if (sc === 'street') {
    if (zhouLoc(w) === 'pier') out.push({ id: 'zhou', x: 335, style: 'zhou', pose: 'sit' });
    if (w.npc('lin').loc === 'pier') out.push({ id: 'lin', x: 430, style: 'lin', facing: -1 });
    if (w.npc('che').loc === 'pier') out.push({ id: 'che', x: 250, style: 'che', facing: 1 });
    const cat = w.npc('cat').follow ? { x: S.player.x - 70 * S.player.facing, facing: S.player.facing } : { x: 1330, facing: -1 };
    out.push({ id: 'cat', style: 'cat', ...cat });
  } else if (sc === 'inn') {
    if (w.npc('lin').loc === 'inn') out.push({ id: 'lin', x: 960, style: 'lin', facing: -1 });
    if (zhouLoc(w) === 'inn') out.push({ id: 'zhou', x: 760, style: 'zhou', facing: 1 });
  } else if (sc === 'post') {
    if (w.npc('che').loc === 'post') out.push({ id: 'che', x: 700, style: 'che', facing: 1 });
  } else if (sc === 'lamp') {
    if (w.npc('wei').visible) out.push({ id: 'wei', x: 720, style: 'wei', facing: -1, alpha: S.weiAlpha ?? 0.85 });
  }
  if (sc !== 'street' && w.npc('cat').follow) out.push({ id: 'cat', style: 'cat', x: S.player.x - 70 * S.player.facing, facing: S.player.facing });
  return out;
}
function spotVisible(sp) {
  if (sp.npc) {
    const id = sp.npc === true ? sp.id : sp.npc;
    return currentNpcs().some(n => n.id === id && Math.abs(n.x - sp.x) < 30);
  }
  if (sp.id === 'cat') return S.scene === 'street' && !w.npc('cat').follow;
  if (sp.id === 'umbrella' && w.flag('umb_gone')) return false;
  if (sp.id === 'flagstone' && w.flag('flag_key')) return false;
  return true;
}
function spotsOf() { if (S.dawn) return dawnSpots(); return SCENES[S.scene].spots.filter(spotVisible); }

// ───────── rendering loop ─────────
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  update(dt);
  const v = {
    scene: S.scene, camX: S.camX, zoom: S.zoom, lang, time: w.time,
    player: { ...S.player }, npcs: currentNpcs(), ground: groundAt, indoor: SCENES[S.scene].indoor,
    ferry: S.ferry, clapperGone: w.flag('clapper'), flagLifted: w.flag('flag_key'), lhOpen: w.flag('lh_open'), lampLit: S.lampLit,
    umbGone: w.flag('umb_gone'), oilGone: w.has('oil') || w.flag('oil_taken'), ledgerName: w.flag('ledger_name'), weiVisible: w.npc('wei').visible,
    sparks: S.mode === 'explore' ? spotsOf().filter(sp => !sp.npc && !sp.door).map(sp => ({ x: sp.x, y: SPOT_Y[sp.id] + 30, near: Math.abs(sp.x - S.player.x) < 110 })) : [],
  };
  painter.frame(dt, v);
  overlays();
  requestAnimationFrame(loop);
}
function update(dt) {
  const p = S.player;
  if (p.target != null) {
    const dx = p.target - p.x, sp = 175 * dt;
    if (Math.abs(dx) <= sp) { p.x = p.target; p.target = null; p.walk = 0; const cb = p.onArrive; p.onArrive = null; cb && cb(); }
    else {
      p.x += Math.sign(dx) * sp; p.facing = Math.sign(dx); p.walk += dt * 9.5;
      S.stepT -= dt; if (S.stepT <= 0) { S.stepT = 0.36; audio.footstep(S.scene !== 'street' ? 'wood' : p.x < 620 ? 'wood' : (p.x > 2150 && p.x < 2520) ? 'stair' : 'stone'); }
    }
    w.s.x = p.x;
  }
  // zones
  if (S.mode === 'explore' && S.scene === 'street' && !S.dawn) {
    for (const z of SCENES.street.zones) if (!w.s.seen[z.id] && Math.abs(p.x - z.x) < 80) { w.s.seen[z.id] = true; w.record('zone', { id: z.id }); queueNarr(z.id); }
    if (zhouLoc(w) === 'inn' && p.x < 700 && !w.s.seen.pier_empty) { w.s.seen.pier_empty = true; queueNarr('pier_empty'); }
  }
  // camera
  const vw = painter.viewW;
  let target = S.camLock != null ? S.camLock : p.x - vw * (S.focus ? 0.5 : 0.42);
  if (S.focus && S.camLock == null) { const n = currentNpcs().find(n => n.id === S.focus); if (n) target = (n.x + p.x) / 2 - vw / 2; }
  const W = sceneW();
  target = W <= vw ? (W - vw) / 2 : Math.max(0, Math.min(W - vw, target));
  S.camX += (target - S.camX) * Math.min(1, dt * (S.camLock != null ? 0.6 : 3));
  S.zoom += (S.zoomT - S.zoom) * Math.min(1, dt * 2);
  if (audio.ready && S.scene === 'street') audio.setSeaPan(-0.2 - Math.max(0, 1 - p.x / 1200) * 0.5);
  painter.fogDensity = S.dawn ? 0.12 : 0.35 + 0.55 * Math.max(0, Math.min(1, (w.time - START) / (TIDE - START)));
}
function overlays() {
  if (S.bubbleAnchor) {
    const b = document.querySelector('.bubble'); const pos = npcScreenPos(S.bubbleAnchor);
    if (b && pos) { const hw = b.offsetWidth / 2 + 8; const x = Math.max(hw, Math.min(painter.W - hw, pos[0])); b.style.left = x + 'px'; b.style.top = Math.max(b.offsetHeight + 60, pos[1]) + 'px'; }
  }
  // spot labels
  const box = $('#labels');
  if (S.mode !== 'explore' || S.busy) { if (box.childElementCount) box.innerHTML = ''; return; }
  const spots = spotsOf().filter(sp => !sp.npc && Math.abs(sp.x - S.player.x) < 150);
  const key = spots.map(s => s.id).join(',') + '|' + (S.menuSpot || '') + lang;
  if (box.dataset.key !== key) {
    box.dataset.key = key; box.innerHTML = '';
    for (const sp of spots) {
      const el = document.createElement('div'); el.className = 'spot-label'; el.dataset.id = sp.id;
      const nm = SPOT_NAMES[sp.id]; el.innerHTML = `<span class="nm">${nm ? nm[lang === 'zh' ? 0 : 1] : ''}</span>`;
      if (S.menuSpot === sp.id && sp.verbs) {
        const vb = document.createElement('div'); vb.className = 'verbs';
        for (const v of sp.verbs) {
          if (v === 'take' && sp.id === 'bell' && zhouLoc(w) === 'pier') continue;
          if (v === 'read' && sp.id === 'desk') { /* reading the log */ }
          const b = document.createElement('button'); const lab = VERB_LABEL[v];
          b.textContent = Array.isArray(lab) ? lab[lang === 'zh' ? 0 : 1] : t(UI[lab]);
          if (sp.id === 'desk' && v === 'take') b.textContent = lang === 'zh' ? '拉开抽屉' : 'Open the drawer';
          if (sp.id === 'ledger' && v === 'rub') b.textContent = t(UI.rub);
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
    el.style.opacity = S.menuSpot === sp.id ? 1 : Math.max(0, 1 - Math.abs(sp.x - S.player.x) / 150);
  }
}

// ───────── input ─────────
function onTap(e) {
  if (e.target.closest('button, input, form, .spot-label .verbs, #dialog')) return;
  audio.unlock();
  if (S.mode === 'book' || S.mode === 'cinema' || (S.mode === 'listen')) { skipLine(); return; }
  if (S.mode !== 'explore') return;
  if (S.speaking) { skipLine(); return; }
  if (S.busy) return;
  const x = toWorldX(e.clientX);
  // nearest spot
  let best = null, bd = 80;
  for (const sp of spotsOf()) {
    const d = Math.abs(sp.x - x);
    const [, sy] = toScreen(sp.x, sp.npc ? groundAt(sp.x) - 60 : (SPOT_Y[sp.id] ?? 420) + 30);
    if (d < bd && Math.abs(e.clientY - sy) < 170 * painter.s * S.zoom + 40) { bd = d; best = sp; }
  }
  if (S.focus) closeDialog();
  if (best) { goToSpot(best); return; }
  S.menuSpot = null;
  S.player.target = Math.max(60, Math.min(sceneW() - 60, x)); S.player.onArrive = null;
}
function goToSpot(sp) {
  const standX = sp.npc ? sp.x + (S.player.x < sp.x ? -90 : 90) : sp.x + (S.player.x < sp.x ? -40 : 40);
  S.player.target = Math.max(60, Math.min(sceneW() - 60, standX));
  S.player.onArrive = () => { S.player.facing = Math.sign(sp.x - S.player.x) || 1; activateSpot(sp); };
}
function activateSpot(sp) {
  if (S.dawn) return dawnActivate(sp);
  if (sp.door) {
    if (sp.door === 'lh') return runAction({ verb: 'go', place: 'lh' });
    return transition(sp.door, sp.at);
  }
  if (sp.npc) return openDialog(sp.npc === true ? sp.id : sp.npc);
  if (sp.verbs.length === 1) return spotVerb(sp, sp.verbs[0]);
  S.menuSpot = sp.id;
}
function spotVerb(sp, v) {
  const item = { desk: v === 'take' ? 'matches' : v === 'read' ? 'diary' : 'desk', bell: v === 'take' ? 'clapper' : 'bell', flagstone: v === 'take' ? 'key' : 'flagstone' }[sp.id] || sp.id;
  if (v === 'pet') return runAction({ verb: 'pet' });
  if (v === 'rest') return runAction({ verb: 'rest' });
  if (v === 'light') return runAction({ verb: 'light' });
  return runAction({ verb: v, item });
}
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.key === ' ') { skipLine(); e.preventDefault(); }
  if (S.mode !== 'explore' || S.busy) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') { S.player.target = Math.max(60, S.player.x - 160); S.menuSpot = null; }
  if (e.key === 'ArrowRight' || e.key === 'd') { S.player.target = Math.min(sceneW() - 60, S.player.x + 160); S.menuSpot = null; }
  if (e.key === 'Enter') { $('#intent-in').focus(); e.preventDefault(); }
  if (e.key === 'e') { const sp = spotsOf().sort((a, b) => Math.abs(a.x - S.player.x) - Math.abs(b.x - S.player.x))[0]; if (sp) goToSpot(sp); }
});
$('#world').addEventListener('pointerup', onTap);
['#book', '#cinema', '#hud'].forEach(s => $(s).addEventListener('pointerup', (e) => { if (e.target === $(s) || e.target.closest('#subtitle,#bubbles')) onTap(e); }));
$('#chron-listen').addEventListener('pointerup', (e) => { if (!e.target.closest('button')) skipLine(); });

// free intent
$('#intent').addEventListener('submit', async (e) => {
  e.preventDefault();
  const inp = $('#intent-in'); const text = inp.value.trim(); if (!text || S.busy) return;
  inp.value = ''; inp.blur();
  if (S.dawn) return;
  const echo = $('#sub-echo'); echo.textContent = (lang === 'zh' ? '——' : '— ') + text; echo.classList.remove('fade');
  clearTimeout(echo._t); echo._t = setTimeout(() => echo.classList.add('fade'), 5000);
  const a = await parser.parse(text, { present: present(w), focus: S.focus, place: w.s.place, inventory: w.s.inv, lang, time: fmtTime(w.s.time), npcs: w.s.npcs });
  if (!a) return;
  // AI may improvise words, but only for talk/unknown — facts stay with the rules engine
  if (a.ai && a.say && (a.verb === 'talk' || a.verb === 'unknown') && (a.target || S.focus)) { await speakFree(a.say, a.target || S.focus); return; }
  if (a.verb === 'go' && a.place) {
    const map = { pier: ['street', 300], inn: ['inn'], post: ['post'], lh: ['lh'], lamp: ['lamp'], street: ['street'] };
    const [sc, x] = map[a.place] || [];
    if (sc === 'lh' && S.scene === 'street') return runAction({ verb: 'go', place: 'lh' });
    if (sc && sc !== S.scene) {
      if (sc === 'lamp' && S.scene !== 'lh') return runAction({ verb: 'go', place: 'lamp' });
      if (S.scene !== 'street' && sc !== 'street' && !(S.scene === 'lh' && sc === 'lamp') && !(S.scene === 'lamp' && sc === 'lh')) await transition('street', SCENES[S.scene].spots[0].at);
      if (sc === 'lh') return runAction({ verb: 'go', place: 'lh' });
      return transition(sc, sc === 'street' ? (x || SCENES[S.scene].spots[0].at) : undefined);
    }
    if (x) { S.player.target = x; return; }
  }
  if (a.target && a.target !== 'cat' && !present(w).includes(a.target) && ['talk', 'ask', 'tell', 'show', 'give', 'help', 'persuade', 'doubt'].includes(a.verb)) {
    return runAction({ verb: '_absent', target: a.target });
  }
  if (a.target && present(w).includes(a.target) && !S.focus) openDialog(a.target, true);
  runAction({ ...a, _focus: S.focus });
});

// ───────── actions ─────────
async function runAction(a) {
  if (S.busy) return;
  S.busy = true; S.menuSpot = null; S.narrQ.length = 0; skipLine();
  let seq, cost;
  if (a.verb === '_absent') {
    const where = { lin: w.npc('lin').loc === 'pier' ? 'pier' : 'inn', che: w.npc('che').loc === 'pier' ? 'pier' : 'post', zhou: zhouLoc(w), wei: 'lh' }[a.target];
    const msg = lang === 'zh' ? `${nameOf(a.target)}不在这里。` + (where ? `（${{ inn: '在旅馆', post: '在邮局', pier: '在码头', lh: '也许在灯塔' }[where]}）` : '') : `${nameOf(a.target)} isn’t here.` + (where ? ` (${{ inn: 'at the inn', post: 'at the post office', pier: 'on the pier', lh: 'perhaps the lighthouse' }[where]})` : '');
    toast(msg); S.busy = false; return;
  }
  const res = await ex.run(a);
  seq = res.ok ? res.seq || [] : [{ say: res.reason || 'r_unknown' }];
  cost = res.ok ? (res.cost ?? COST[a.verb] ?? 3) : 0;
  const before = w.time;
  if (cost) w.advance(cost);
  updateClock();
  await perform(seq);
  S.busy = false;
  if (S.mode === 'explore') { checkTime(before); w.save(); if (S.focus) renderDialog(); pumpNarr(); }
}
async function perform(seq) {
  for (const st of seq) {
    if (st.say) await speakLine(st.say);
    else if (st.walk != null) { if (S.scene === 'street') await walkTo(st.walk); }
    else if (st.goto) await transition(st.goto, st.x, true);
    else if (st.sfx) audio[st.sfx] && audio[st.sfx]();
    else if (st.item) { audio.paper(); toast(`${lang === 'zh' ? '获得' : 'Received'} · ${t(ITEMS[st.item])}`); await sleep(500); }
    else if (st.itemInfo) toast(`${t(ITEMS[st.itemInfo])} · ${t(ITEMS[st.itemInfo].desc)}`, 3600);
    else if (st.fx === 'remember') rememberFx(st.npc);
    else if (st.fx === 'motif') { audio.motif(WEI_MOTIF, { root: 293.66, vol: 0.09 }); if (S.scene !== 'lamp') toast(`<span class="red">${lang === 'zh' ? '远处黑着的灯塔上，好像站着一个人。' : 'High in the dark lighthouse, someone seems to be standing.'}</span>`, 4200); }
    else if (st.fx === 'wei') { S.weiAlpha = 0; const t0 = performance.now(); const a = () => { S.weiAlpha = Math.min(0.88, (performance.now() - t0) / 3000); if (S.weiAlpha < 0.88) requestAnimationFrame(a); }; a(); audio.motif(WEI_MOTIF, { root: 293.66, vol: 0.1 }); }
    else if (st.choice) { const yes = await choose(st.choice); if (yes) { const r = await ex.run({ verb: st.choice === 'open_letter' ? 'open_confirm' : 'stay_confirm' }); if (r.ok) { w.advance(r.cost || 0); await perform(r.seq); } } }
    else if (st.letter) await showLetter();
    else if (st.rub) { const done = await rubLedger(); if (done) { const r = await ex.run({ verb: 'rub_done' }); w.advance(r.cost || 0); await perform(r.seq); } }
    else if (st.delay) await sleep(st.delay);
    else if (st.npcLeave) { closeDialog(); toast(lang === 'zh' ? `${nameOf(st.npcLeave)}往码头去了。` : `${nameOf(st.npcLeave)} heads for the pier.`); }
    else if (st.fade) { await fade(true, false, 1200); await sleep(600); await fade(false, false, 1200); }
    else if (st.end) { await runEnding(st.end); return; }
  }
}
function walkTo(x) { return new Promise(res => { if (Math.abs(S.player.x - x) < 5) return res(); S.player.target = x; S.player.onArrive = res; }); }
function rememberFx(npc) {
  const pos = npcScreenPos(npc) || [painter.W / 2, painter.H / 2];
  const r = document.createElement('div'); r.className = 'remember-ring'; r.style.left = pos[0] + 'px'; r.style.top = pos[1] + 60 + 'px';
  $('#hud').appendChild(r); setTimeout(() => r.remove(), 2800);
  audio.motif(WEI_MOTIF.slice(0, 5), { root: 293.66, vol: 0.08 });
  toast(`<span class="red">${lang === 'zh' ? `${nameOf(npc)}想起了她。` : `${nameOf(npc)} remembers her.`}</span>`, 3400);
}
function updateClock() {
  $('#clock').textContent = fmtTime(w.time);
  const m = w.time % 60, h = (w.time / 60) % 12;
  const set = (id, ang, len) => { const el = $(id); el.setAttribute('x2', 20 + Math.sin(ang) * len); el.setAttribute('y2', 21 - Math.cos(ang) * len); };
  set('#w-h', h / 12 * Math.PI * 2, 8); set('#w-m', m / 60 * Math.PI * 2, 12);
  $('#watch').classList.toggle('urgent', w.time >= 26 * 60 + 30 && !S.dawn);
  const mood = { ...MOODS[S.scene] };
  if (w.time >= 26 * 60) { mood.density *= 0.6; mood.drone = (mood.drone || 0.3) + 0.25; }
}
function checkTime(prev) {
  if (prev < 24 * 60 && w.time >= 24 * 60) queueNarr('t_mid');
  if (prev < 26 * 60 + 30 && w.time >= 26 * 60 + 30) queueNarr('t_half2');
  if (w.time >= TIDE && !w.s.ending) runEnding('tide');
}

// ───────── dialogue ─────────
function openDialog(npc, quiet = false) {
  if (S.dawn) return;
  S.focus = npc; S.zoomT = 1.12; renderDialog();
  if (!quiet && !w.s.seen['greet_' + npc]) { w.s.seen['greet_' + npc] = true; runAction({ verb: 'talk', target: npc }); }
}
function closeDialog() { S.focus = null; S.zoomT = 1; $('#dialog').classList.remove('on'); $('#dialog').innerHTML = ''; }
function renderDialog() {
  const npc = S.focus; if (!npc || !present(w).includes(npc)) { closeDialog(); return; }
  const O = []; const seen = (k) => w.s.seen['q:' + npc + k];
  const add = (label, a, key = false, once = true) => { const k = ':' + a.verb + ':' + (a.topic || a.item || ''); if (once && seen(k)) return; O.push({ label, a, key, k }); };
  const Z = lang === 'zh';
  const hasLetter = w.has('letter') || w.has('letter_open');
  if (npc === 'zhou') {
    add(Z ? '问：这口钟' : 'Ask about the bell', { verb: 'ask', topic: 'bell' });
    add(Z ? '问：灯塔' : 'Ask about the lighthouse', { verb: 'ask', topic: 'lighthouse' });
    add(Z ? '问：沈知微' : 'Ask about Shen Zhiwei', { verb: 'ask', topic: 'zhiwei' });
    if (hasLetter) add(Z ? '出示：信' : 'Show the letter', { verb: 'show', item: 'letter' });
    if (w.has('umbrella')) add(Z ? '出示：伞' : 'Show the umbrella', { verb: 'show', item: 'umbrella' }, true);
    if (seen(':ask:bell')) add(t(UI.doubt), { verb: 'doubt' });
    if (seen(':ask:bell') || seen(':ask:tide')) add(t(UI.persuade), { verb: 'persuade' }, true, false);
  }
  if (npc === 'lin') {
    add(Z ? '问：那只多出来的杯子' : 'Ask about the extra cup', { verb: 'ask', topic: 'cup' });
    add(Z ? '问：雾钟' : 'Ask about the fog bell', { verb: 'ask', topic: 'bell' });
    add(Z ? '问：灯塔' : 'Ask about the lighthouse', { verb: 'ask', topic: 'lighthouse' });
    if (w.flag('saw_umb') && !w.has('umbrella')) add(Z ? '问：那把红伞' : 'Ask about the red umbrella', { verb: 'ask', topic: 'umbrella' }, true);
    if (hasLetter) add(Z ? '出示：信' : 'Show the letter', { verb: 'show', item: 'letter' });
    if (w.has('umbrella')) add(Z ? '把伞交给她' : 'Give her the umbrella', { verb: 'give', item: 'umbrella' }, true);
    if (w.npc('lin').rem && !w.flag('lin_at_pier')) add(Z ? '请她去劝老周' : 'Ask her to talk to Old Zhou', { verb: 'help' }, true, false);
    add(t(UI.rest), { verb: 'rest' }, false, false);
  }
  if (npc === 'che') {
    if (hasLetter) add(Z ? '出示：信' : 'Show the letter', { verb: 'show', item: 'letter' }, !w.flag('che_slip'));
    add(Z ? '问：沈知微' : 'Ask about Shen Zhiwei', { verb: 'ask', topic: 'zhiwei' }, false, w.npc('che').trust >= 1 ? true : false);
    add(Z ? '问：灯油' : 'Ask about the lamp oil', { verb: 'ask', topic: 'oil' }, false, w.npc('che').trust >= 1);
    add(Z ? '问：纸船' : 'Ask about the paper boats', { verb: 'ask', topic: 'boat' });
    add(Z ? '问：雾钟' : 'Ask about the fog bell', { verb: 'ask', topic: 'bell' });
    if (!w.flag('che_doubted')) add(t(UI.doubt), { verb: 'doubt' });
    if (w.flag('ledger_name') && !w.npc('che').rem) add(Z ? '让他看账簿' : 'Show him the ledger', { verb: 'show', item: 'ledger' }, true, false);
    if (w.npc('che').rem && !w.flag('che_at_pier')) add(Z ? '请他去码头陪老周' : 'Ask him to go to Old Zhou', { verb: 'help' }, true, false);
  }
  if (npc === 'wei') {
    if (hasLetter && !w.flag('delivered')) add(Z ? '把信交给她' : 'Give her the letter', { verb: 'give', item: w.has('letter') ? 'letter' : 'letter_open' }, true);
    if (w.has('oil') && w.has('matches')) add(t(UI.light), { verb: 'light' }, true, false);
    add(Z ? '问她：钟响的那晚' : 'Ask about the night of the bell', { verb: 'ask', topic: 'bell' });
    add(t(UI.stay), { verb: 'stay' }, false, false);
  }
  const box = $('#dialog'); box.innerHTML = '';
  for (const o of O) {
    const b = document.createElement('button'); b.textContent = o.label; if (o.key) b.classList.add('key');
    b.onclick = () => { w.s.seen['q:' + npc + o.k] = true; runAction({ ...o.a, target: npc, _focus: npc }); };
    box.appendChild(b);
  }
  const bye = document.createElement('button'); bye.className = 'bye'; bye.textContent = t(UI.leave); bye.onclick = closeDialog; box.appendChild(bye);
  box.classList.add('on');
}

// ───────── transitions between places ─────────
async function transition(scene, x, fromAction = false) {
  closeDialog(); S.menuSpot = null;
  audio.door(scene !== 'street');
  S.zoomT = 1.35; await fade(true, false, 650);
  S.scene = scene; w.s.place = scene;
  const sp = SCENES[scene];
  S.player.x = x ?? (sp.spots.find(s => s.door)?.x + 70 || 200); S.player.target = null; S.player.facing = 1;
  S.camX = Math.max(0, S.player.x - painter.viewW * 0.42); S.zoom = 1.08; S.zoomT = 1;
  audio.setIndoor(sp.indoor); audio.setAmbience(AMB[S.dawn ? 'dawn' : scene] || AMB.street, 1.5); audio.setMusic(S.dawn ? MOODS.dawn : MOODS[scene]);
  voice.prefetch(prefetchFor(scene));
  await sleep(250); await fade(false, false, 900);
  if (S.dawn) return;
  const r = await ex.run({ verb: 'enterScene', scene });
  if (!fromAction) { S.busy = true; await perform(r.seq); S.busy = false; w.save(); }
  else await perform(r.seq);
}
function prefetchFor(scene) {
  const by = { street: ['zhou_hi', 'zhou_bell', 'zhou_tide', 'z_inn', 'z_cat', 'z_post'], inn: ['lin_hi', 'lin_cup', 'lin_letter', 'lin_bell', 'lin_lh', 'inn_umb'], post: ['che_hi', 'che_slip_n', 'che_slip', 'che_wei_lo', 'che_wei_hi', 'che_oil', 'post_ledger'], lh: ['lh_enter', 'lh_steps', 'lh_desk', 'lh_photo', 'lh_diary', 'lh_matches'], lamp: ['lr_enter', 'w_appear', 'w01', 'w02', 'w_letter', 'w_light'] };
  return by[scene] || [];
}

// ───────── choices, letter, ledger ─────────
function choose(kind) {
  return new Promise(res => {
    const box = $('#choice-inner'); box.innerHTML = '';
    const opts = kind === 'open_letter' ? [[t(UI.openLetter), true, ''], [t(UI.dontOpen), false, 'quiet']] : [[t(UI.stay), true, ''], [lang === 'zh' ? '再想想' : 'Not yet', false, 'quiet']];
    for (const [label, val, cls] of opts) { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = () => { layer('choice', false); res(val); }; box.appendChild(b); }
    layer('choice', true);
  });
}
async function showLetter() {
  const box = $('#lt-lines'); box.innerHTML = ''; $('.lt-sign').classList.remove('on'); $('.lt-sign').textContent = lang === 'zh' ? '沈知微' : 'Shen Zhiwei';
  layer('letter', true); audio.paper(); await sleep(1500);
  S.mode = S.mode === 'explore' ? 'letter' : S.mode;
  for (const id of ['lt1', 'lt2', 'lt3', 'lt4', 'lt5', 'lt6', 'lt7']) {
    const p = document.createElement('p'); if (id === 'lt1') p.className = 'first'; box.appendChild(p);
    const rv = revealer(p, textOf(id), { lang });
    const job = voice.speak({ id, text: textOf(id), speaker: 'wei' }, rv); S.job = job; S.speaking = true;
    await job.done; rv(1); S.speaking = false; await sleep(450);
  }
  $('.lt-sign').classList.add('on'); await sleep(1600);
  await new Promise(res => { const close = () => { $('#letter').removeEventListener('pointerup', close); res(); }; $('#letter').addEventListener('pointerup', close); toast(lang === 'zh' ? '轻触收起信纸' : 'Tap to fold the letter', 3000); });
  layer('letter', false); audio.paper(); if (S.mode === 'letter') S.mode = 'explore'; await sleep(600);
}
function rubLedger() {
  return new Promise(res => {
    const rows = $('#rub-rows'); const Z = lang === 'zh';
    const data = Z ? [['二月廿一', '码头 周', '渔网线 二卷'], ['二月廿八', '潮声旅馆', '红茶 一斤'], ['三月初七', '灯塔路七号', '灯油 一桶'], ['三月十四', '', '灯油 一桶'], ['三月廿一', '', '灯油 一桶']]
      : [['Feb 21', 'Pier — Zhou', 'Net twine ×2'], ['Feb 28', 'Tidesound Inn', 'Black tea, 1 lb'], ['Mar 7', 'No.7 Lighthouse Rd', 'Lamp oil ×1'], ['Mar 14', '', 'Lamp oil ×1'], ['Mar 21', '', 'Lamp oil ×1']];
    rows.innerHTML = data.map(r => `<div class="row ${r[1] ? '' : 'scraped'}"><span>${r[0]}</span><span class="nm">${r[1] || '—'}</span><span>${r[2]}</span></div>`).join('');
    $('#rub-hint').textContent = t(UI.rubHint);
    layer('rub', true);
    const cv = $('#rubcv'); const rect = cv.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = rect.width * dpr; cv.height = rect.height * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
    // hidden name: we test coverage of the scraped rows' name area
    const name = Z ? '沈知微' : 'Shen Zhiwei';
    const hidden = document.createElement('canvas'); hidden.width = cv.width; hidden.height = cv.height; const hg = hidden.getContext('2d'); hg.scale(dpr, dpr);
    const rowEls = [...rows.querySelectorAll('.row.scraped .nm')];
    const zones = rowEls.map(el => { const r = el.getBoundingClientRect(); return { x: r.left - rect.left, y: r.top - rect.top, w: Math.max(r.width, 90), h: r.height }; });
    hg.fillStyle = '#000'; hg.font = `${Z ? 17 : 14}px ${getComputedStyle(document.body).getPropertyValue('--hand')}`;
    zones.forEach(z => hg.fillText(name, z.x, z.y + z.h * 0.72));
    let covered = 0, total = 0; const grid = new Set(); zones.forEach(z => { for (let x = z.x; x < z.x + z.w; x += 8) for (let y = z.y; y < z.y + z.h; y += 8) total++; });
    let down = false, done = false;
    const rub = (e) => {
      if (!down || done) return; const r = cv.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
      g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(70,70,74,0.10)';
      for (let i = 0; i < 6; i++) { g.fillRect(x - 14 + Math.random() * 28, y - 6 + Math.random() * 12, 3, 1.5); }
      g.fillStyle = 'rgba(60,60,64,0.07)'; g.beginPath(); g.ellipse(x, y, 16, 8, -0.3, 0, 6.3); g.fill();
      // the groove stays light where the name was pressed
      g.globalCompositeOperation = 'destination-out'; g.drawImage(hidden, 0, 0, cv.width / dpr, cv.height / dpr); g.globalCompositeOperation = 'source-over';
      zones.forEach(z => { for (let gx = z.x; gx < z.x + z.w; gx += 8) for (let gy = z.y; gy < z.y + z.h; gy += 8) { if (Math.hypot(gx - x, gy - y) < 18) { const k = gx + ':' + gy; if (!grid.has(k)) { grid.add(k); covered++; } } } });
      if (Math.random() < 0.15) audio._click && audio._click(6000, 0.03, 0.03);
      if (covered / total > 0.55) { done = true; finish(true); }
    };
    const finish = async (ok) => { cv.onpointerdown = cv.onpointermove = null; if (ok) { g.fillStyle = 'rgba(184,56,46,.0)'; await sleep(900); } layer('rub', false); res(ok); };
    cv.onpointerdown = (e) => { down = true; cv.setPointerCapture(e.pointerId); rub(e); };
    cv.onpointermove = rub; cv.onpointerup = () => (down = false);
    $('#rub').onpointerup = (e) => { if (e.target === $('#rub')) { finish(false); } };
  });
}

// ───────── endings ─────────
async function runEnding(type) {
  if (w.s.ending) return;
  const E = endingSequence(w, type === 'tide' ? null : type);
  w.s.ending = E.key; S.ending = E;
  S.mode = 'cinema'; closeDialog(); S.narrQ.length = 0; clearSpeech(); $('#sub-text').textContent = '';
  $('#hud').classList.add('cine'); layer('cinema', true); $('#cine-text').textContent = '';
  S.player.target = null;
  const say = (id) => speakLine(id, { mode: 'cine' });
  const beamUp = async (ms) => { const t0 = performance.now(); while (painter.beam < 1) { painter.beam = Math.min(1, (performance.now() - t0) / ms); await sleep(30); } };
  if (E.key === 'light') {
    S.lampLit = true; audio.setMusic(MOODS.light); audio.motif(WEI_MOTIF, { root: 293.66, vol: 0.11 });
    await say('eL1'); beamUp(3500); audio.whoosh(2.5, 0.2); await say('eL2');
    await fade(true, false, 900); S.scene = 'street'; audio.setIndoor(false); audio.setAmbience(AMB.street);
    S.camX = 2800; S.camLock = 0; S.player.hidden = true; await fade(false, false, 1200);
    await say('eL3');
    if (E.lines[3] === 'eL4b') { for (let i = 0; i < 3; i++) { audio.bell({ pitch: 196, gain: 0.7, dist: 0.3 }); await sleep(2200); } }
    await say(E.lines[3]);
    painter.tone = 0; for (let i = 0; i <= 40; i++) { painter.tone = i / 40 * 0.55; await sleep(60); }
    await say(E.lines[4]); await say('eL6');
  } else if (E.key === 'stay') {
    await say('eS1'); await say('eS3');
    audio.bell({ pitch: 196, gain: 0.8, dist: 0.5 }); await sleep(2400); audio.bell({ pitch: 196, gain: 0.7, dist: 0.6 }); await say('eS4');
    await fade(true, true, 2200);
    S.scene = 'street'; S.camX = 0; S.camLock = 0; S.dawn = 'stay-pre'; painter.tone = 1; painter.rain = 0; S.lampLit = true; painter.beam = 0.5; S.player.hidden = true;
    audio.setIndoor(false); audio.setAmbience(AMB.dawn); audio.setMusic(MOODS.dawn);
    await fade(false, true, 2200);
    await say('eS5'); await fade(true, false, 1600); S.dawn = null; await say('eS6'); await sleep(800); await fade(false, false, 1000);
  } else {
    await fade(true, false, 900); S.scene = 'street'; audio.setIndoor(false); audio.setAmbience({ sea: 1, wind: 0.6 }); S.camLock = 0; S.player.x = 520; S.player.hidden = false; await fade(false, false, 1100);
    if (E.key === 'ferry') {
      await say(w.flag('left') ? 'eF1' : 'eF1');
      for (let i = 0; i < 3; i++) { audio.bell({ pitch: 196, gain: 0.85, dist: 0.1, pan: -0.4 }); await sleep(2600); }
      for (let i = 0; i <= 50; i++) { painter.tone = i / 50 * 0.8; await sleep(50); }
      S.ferry = -60; await say('eF2'); if (E.lines.includes('eF3')) await say('eF3'); await say('eF4');
    } else {
      await say('eQ1'); await sleep(1200);
      if (E.lines[1] === 'eQ2b') audio._click && audio._click(200, 0.3, 0.4);
      await say(E.lines[1]); audio.whoosh(3, 0.3); await say('eQ3');
      for (let i = 0; i <= 50; i++) { painter.tone = i / 50 * 0.7; await sleep(50); }
      await say(E.lines[3]); await say('eQ5');
    }
  }
  S.camLock = null;
  w.record('ending', { key: E.key, lines: E.lines });
  w.save();
  addToShelf();
  await fade(true, false, 1400);
  layer('cinema', false); $('#hud').classList.remove('cine'); layer('hud', false);
  showChronicle({ log: w.log, ending: E.key, own: true });
  await fade(false, false, 1400);
}

// ───────── chronicle: the night becomes a chapter ─────────
const STAMP = { light: ['已签收', 'Delivered'], stay: ['寄件人不详', 'Sender unknown'], quiet: ['留存待领', 'Held for collection'], ferry: ['查有此人', 'Such a person exists'] };
function chronicleTitle(key) { return { light: { zh: '灯亮了', en: 'The Light' }, stay: { zh: '留下的人', en: 'The One Who Stayed' }, quiet: { zh: '没有响的钟', en: 'The Bell That Did Not Ring' }, ferry: { zh: '渡船', en: 'The Morning Ferry' } }[key]; }
function fakeWorldState(log) { return { ending: (log.find(e => e.type === 'ending') || {}).key }; }
let CH = null;
function showChronicle({ log, ending, own, shared }) {
  S.mode = 'chronicle';
  const paras = composer.compose(log, fakeWorldState(log));
  CH = { paras, ending, own, log };
  const page = $('#chron-page');
  const nFrag = paras.flat().length;
  page.innerHTML = `<div class="stamp">${STAMP[ending] ? STAMP[ending][lang === 'zh' ? 0 : 1] : ''}</div>
    <div class="ch-no">${shared ? t(UI.shared) : t(UI.chronicleTitle)}</div>
    <h2>${t(chronicleTitle(ending))}</h2>
    <div class="ch-by">${t(UI.chronicleBy)} · ${nFrag}${lang === 'zh' ? ' 段' : ' passages'}</div>
    <div class="orn">· · ·</div>
    ${paras.map(p => `<p>${p.map(id => `<span data-id="${id}">${textOf(id)}</span>`).join(lang === 'zh' ? '' : ' ')}</p>`).join('')}
    <div class="ending-mark">${t(UI.endTitle)}</div>`;
  const act = $('#chron-actions'); act.innerHTML = '';
  const btn = (label, fn, cls = '') => { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = fn; act.appendChild(b); };
  btn(t(UI.listen), () => listenChronicle(), 'primary');
  if (own && !S.dawnDone) btn(t(UI.dawn), () => startDawn());
  btn(t(UI.share), shareChronicle);
  if (parser.ok) btn(lang === 'zh' ? 'AI 改写（实验）' : 'AI rewrite (experimental)', aiRewrite);
  btn(shared ? t(UI.enterWorld) : t(UI.again), () => { location.hash = ''; newGame(); });
  painter.tone = Math.max(painter.tone, ending === 'light' || ending === 'stay' ? 0.9 : 0.6); S.scene = 'street'; S.camX = 200; S.player.hidden = true; S.lampLit = ending === 'light' || ending === 'stay';
  $('#world').classList.add('soft');
  layer('chronicle', true); $('#chronicle').scrollTop = 0;
}
const SCENE_FOR = [[/c_(inn|cup|umbrella|lin|key_lin|rest)/, 'inn'], [/c_(post|che|ledger|boat|oil)/, 'post'], [/c_(photo|diary|matches|lh_open)/, 'lh'], [/c_(wei|open_letter|letter)|eL[1256o]|eS[13]/, 'lamp'], [/c_(road|cat|key_flag)/, 'street:2450'], [/c_t0/, 'street:1200']];
async function listenChronicle() {
  const box = $('#chron-listen');
  box.innerHTML = `<div class="cl-head">${t(chronicleTitle(CH.ending))}</div><div class="cl-text"></div><button class="cl-stop">${lang === 'zh' ? '停止' : 'Stop'}</button>`;
  let stop = false; box.querySelector('.cl-stop').onclick = () => { stop = true; skipLine(); };
  $('#chronicle').classList.add('listening'); $('#world').classList.remove('soft'); S.mode = 'listen';
  audio.setMusic({ ...MOODS.street, density: 0.25 });
  for (const id of CH.paras.flat()) {
    if (stop) break;
    let sc = 'street', cx = 150; for (const [re, s] of SCENE_FOR) if (re.test(id)) { [sc, cx] = s.split(':'); cx = cx ? +cx : 300; break; }
    if (sc !== S.scene) { await fade(true, false, 500); S.scene = sc; S.camX = Math.max(0, (cx || 300) - painter.viewW * 0.4); audio.setIndoor(SCENES[sc].indoor); audio.setAmbience(AMB[sc]); await fade(false, false, 700); }
    S.camLock = S.camX + 120; // slow drift
    const el = box.querySelector('.cl-text'); const rv = revealer(el, textOf(id), { lang });
    const job = voice.speak({ id, text: textOf(id), speaker: 'n' }, rv); S.job = job; await job.done; rv(1); await sleep(500);
  }
  S.camLock = null; S.mode = 'chronicle';
  $('#chronicle').classList.remove('listening'); $('#world').classList.add('soft');
}
function shareChronicle() {
  // only the facts are shared; the receiver's device re-composes the same chapter
  const slim = CH.log.filter(e => !['look', 'talk', '_tick'].includes(e.type) || e.item === 'umbrella').map(e => { const o = { ...e }; delete o.at; return o; });
  const url = location.href.split('#')[0] + '#c=' + encodeLog({ l: slim, e: CH.ending });
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast(t(UI.copied))).catch(() => { const i = document.createElement('input'); i.value = url; i.readOnly = true; i.style.cssText = 'width:100%;margin-top:14px;font-size:12px;padding:6px;background:transparent;color:inherit;border:1px solid rgba(120,100,80,.4)'; $('#chron-page').appendChild(i); i.select(); });
}
async function aiRewrite() {
  const facts = CH.log.map(e => ({ type: e.type, t: fmtTime(e.t), ...e }));
  toast(lang === 'zh' ? '正在根据事实重写……' : 'Rewriting from the facts…', 4000);
  const ids = new Set(['lin', 'che', 'zhou', 'wei', 'letter', 'bell', 'tide', 'inn', 'post', 'lh', 'pier', 'lamp', 'cat']);
  CH.log.forEach(e => { ['npc', 'item'].forEach(k => e[k] && ids.add(e[k])); });
  const text = await remoteChronicle(API, { facts, lang, style: 'first-person past tense, quiet literary prose, 400-600 characters', lexicon: LEXICON, allowedIds: [...ids] });
  if (!text) { toast(lang === 'zh' ? 'AI 不可用，或改写违背了事实，已保留原章节。' : 'AI unavailable, or it invented facts — kept the original chapter.', 4000); return; }
  const p = document.createElement('p'); p.style.fontStyle = 'italic'; p.textContent = text; $('#chron-page').appendChild(p);
}
function addToShelf() {
  try { const sh = JSON.parse(lsGet('fh:shelf') || '[]'); sh.unshift({ at: Date.now(), e: w.s.ending, log: w.log }); lsSet('fh:shelf', JSON.stringify(sh.slice(0, 12))); } catch (e) {}
}
function showShelf() {
  let sh = []; try { sh = JSON.parse(lsGet('fh:shelf') || '[]'); } catch (e) {}
  const box = $('#shelf-inner');
  box.innerHTML = `<h2>${t(UI.shelf)}</h2>` + (sh.length ? sh.map((b, i) => `<button class="book" data-i="${i}"><b>${t(chronicleTitle(b.e))}</b><small>${new Date(b.at).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${b.log.filter(e => e.type === 'remember').length}${lang === 'zh' ? ' 人想起了她' : ' remembered her'}</small></button>`).join('') : `<p class="empty">${lang === 'zh' ? '还没有写成的章节。' : 'No chapters written yet.'}</p>`) + `<button class="back">${lang === 'zh' ? '返回' : 'Back'}</button>`;
  box.querySelectorAll('.book').forEach(b => b.onclick = () => { layer('shelf', false); layer('title', false); const e = sh[+b.dataset.i]; showChronicle({ log: e.log, ending: e.e, own: false }); });
  box.querySelector('.back').onclick = () => layer('shelf', false);
  layer('shelf', true);
}

// ───────── dawn: walking into the world after the chapter ─────────
function dawnNpcs() {
  const k = S.ending ? S.ending.key : w.s.ending;
  if (S.dawn === 'stay-pre') return [{ id: 'wei', x: 300, style: 'wei', facing: -1, alpha: 1, red: 'rgba(160,40,34,1)' }];
  if (k === 'light') return [{ id: 'wei', x: 260, style: 'wei', facing: 1, alpha: 1, red: 'rgba(160,40,34,1)' }, { id: 'zhou', x: 335, style: 'zhou', pose: 'sit' }, { id: 'lin', x: 860, style: 'lin', facing: 1 }, { id: 'che', x: 1640, style: 'che', facing: -1 }];
  if (k === 'stay') return [{ id: 'wei', x: 300, style: 'wei', facing: -1, alpha: 1, red: 'rgba(160,40,34,1)' }, { id: 'lin', x: 860, style: 'lin' }, { id: 'che', x: 1640, style: 'che' }, { id: 'zhou', x: 335, style: 'zhou', pose: 'sit' }];
  return [{ id: 'zhou', x: 335, style: 'zhou', pose: 'sit' }, { id: 'lin', x: 860, style: 'lin', facing: 1 }, { id: 'che', x: 1640, style: 'che', facing: -1 }];
}
function dawnSpots() { return [...dawnNpcs().map(n => ({ id: n.id, x: n.x, npc: n.id })), { id: 'ferry', x: 60 }]; }
async function startDawn() {
  S.dawnDone = true; layer('chronicle', false); $('#world').classList.remove('soft');
  await fade(true, false, 900);
  S.dawn = 'on'; S.mode = 'explore'; S.scene = 'street'; S.ferry = -60; painter.tone = 1; painter.rain = 0; painter.beam = S.lampLit ? 0.25 : 0;
  S.player.hidden = false; S.player.x = 1250; S.player.alpha = w.s.ending === 'stay' ? 0.4 : 1;
  audio.setIndoor(false); audio.setAmbience(AMB.dawn); audio.setMusic(MOODS.dawn);
  layer('hud', true); $('#intent').style.opacity = 0.0; $('#watch').style.opacity = 0;
  await fade(false, false, 1400);
  const k = w.s.ending;
  S.busy = true; await speakLine(k === 'light' ? 'd_light' : k === 'stay' ? 'd_stay' : 'd_dark'); S.busy = false;
}
async function dawnActivate(sp) {
  if (S.busy) return; S.busy = true; const k = w.s.ending;
  if (sp.id === 'ferry') {
    await speakLine('d_ferry'); audio.whoosh(3, 0.15); await fade(true, false, 2500);
    S.dawn = null; S.mode = 'title'; layer('hud', false); $('#intent').style.opacity = ''; $('#watch').style.opacity = '';
    painter.tone = 0; painter.rain = 0.35; painter.beam = 0; S.lampLit = false; w.clearSave(); applyLang();
    $('#world').classList.add('blur'); layer('title', true); await fade(false, false, 1500); S.busy = false; return;
  }
  const id = sp.npc;
  if (k === 'stay') { await speakLine(id === 'wei' ? 'ds_wei_n' : 'ds_pass'); if (id === 'wei') await speakLine('ds_wei'); }
  else if (k === 'light') await speakLine({ lin: 'dl_lin', che: 'dl_che', zhou: 'dl_zhou', wei: 'dl_wei' }[id]);
  else await speakLine({ lin: 'dd_lin', che: 'dd_che', zhou: 'dd_zhou' }[id]);
  S.busy = false;
}

// ───────── journal ─────────
function openJournal() {
  if (S.mode !== 'explore' || S.dawn) return;
  $('#j-time').textContent = `${fmtTime(w.time)} · ${lang === 'zh' ? '大潮 03:00' : 'Spring tide at 03:00'}`;
  // the web of remembrance
  const nodes = [['lin', 60, 40], ['che', 260, 40], ['zhou', 60, 165], ['me', 260, 165]];
  let svg = '';
  for (const [id, x, y] of nodes) {
    const on = id === 'me' ? w.flag('opened') : w.npc(id).rem;
    const known = id === 'me' || w.flag('met_' + id);
    svg += `<line x1="${x}" y1="${y}" x2="160" y2="102" stroke="${on ? '#a8322a' : 'rgba(43,36,32,.25)'}" stroke-width="${on ? 1.8 : 1}" ${on ? '' : 'stroke-dasharray="3 5"'}/>`;
    svg += `<text x="${x}" y="${y + 5}" text-anchor="middle" opacity="${known ? 1 : 0.35}">${id === 'me' ? (lang === 'zh' ? '我' : 'Me') : (known ? nameOf(id) : '?')}</text>`;
  }
  const vis = w.npc('wei').visible;
  svg += `<circle cx="160" cy="102" r="30" fill="none" stroke="${vis ? '#a8322a' : 'rgba(43,36,32,.3)'}" ${vis ? '' : 'stroke-dasharray="2 4"'}/><text x="160" y="107" text-anchor="middle" fill="${vis ? '#a8322a' : '#2b2420'}" opacity="${vis ? 1 : 0.5}">${nameOf('wei')}</text>`;
  $('#j-web').innerHTML = svg;
  $('#j-items').innerHTML = w.s.inv.map(i => `<li>${t(ITEMS[i])}<small>${t(ITEMS[i].desc)}</small></li>`).join('');
  $('#j-thoughts').innerHTML = thoughts(w).map(x => `<li>${t(x)}</li>`).join('') || `<li>…</li>`;
  layer('journal', true);
}
$('#watch').onclick = openJournal;
$('#btn-menu').onclick = openJournal;
$('#journal').addEventListener('click', (e) => { if (e.target === $('#journal') || e.target.dataset.close !== undefined) layer('journal', false); });
$('[data-act=save]').onclick = () => { w.save(); toast(t(UI.saved)); };
$('[data-act=speed]').onclick = () => { voice.rate = voice.rate >= 1.15 ? 0.9 : voice.rate + 0.125; applyLang(); };
$('[data-act=quit]').onclick = () => { w.save(); location.reload(); };
$('#btn-sound').onclick = () => { audio.setMuted(!audio.muted); $('#btn-sound').classList.toggle('off', audio.muted); };

// ───────── title / prologue ─────────
async function boot() {
  applyLang();
  requestAnimationFrame(loop);
  window.addEventListener('resize', () => painter.resize());
  S.scene = 'street'; S.camX = 0; S.player.hidden = true;
  $('#world').classList.add('blur');
  document.querySelectorAll('.t-lang button').forEach(b => b.onclick = () => { lang = b.dataset.lang; lsSet('fh:lang', lang); applyLang(); });
  $('[data-act=start]').onclick = () => newGame();
  $('[data-act=continue]').onclick = () => continueGame();
  $('[data-act=shelf]').onclick = () => showShelf();
  await voice.init(); await parser.init();
  $('#ai-badge').textContent = parser.ok ? t(UI.aiOn) : '';
  const m = location.hash.match(/#c=(.+)/);
  if (m) { const d = decodeLog(m[1]); if (d) { layer('title', false); showChronicle({ log: d.l, ending: d.e, own: false, shared: true }); } }
}
async function startAudio() { audio.unlock(); await sleep(50); }
async function newGame() {
  await startAudio();
  w.reset(); w.clearSave(); S.dawn = null; S.dawnDone = false; S.lampLit = false; painter.tone = 0; painter.beam = 0; painter.rain = 0.35; S.ending = null;
  layer('title', false); layer('chronicle', false); layer('shelf', false);
  S.mode = 'book'; S.scene = 'street'; S.camX = 0; S.ferry = 30; S.player.hidden = true;
  $('#world').classList.add('blur'); $('#book-lines').innerHTML = '';
  audio.setIndoor(false); audio.setAmbience(AMB.prologue, 3); audio.setMusic({ ...MOODS.street, density: 0.18 });
  voice.prefetch(['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08']);
  await sleep(1400);
  layer('book', true); $('#book-hint').textContent = t(UI.skip);
  for (const id of ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p10', 'p11', 'p12', 'p13', 'p14']) {
    if (id === 'p09') voice.prefetch(['p09', 'p10', 'p11', 'p12', 'p13', 'p14', 'a01', 'a02', 'a03']);
    if (id === 'p12') audio.setAmbience({ sea: 0.6, wind: 0.35, rain: 0.1 }, 2.5);
    if (id === 'p14') { audio.setAmbience(AMB.street, 2); audio.whoosh(2.4, 0.3); }
    await speakLine(id, { mode: 'book' });
  }
  await textToFog();
  enterWorld();
}
async function textToFog() {
  // the last words lift off the page like fog while the picture comes into focus
  const box = $('#book-lines'); box.classList.add('dissolve');
  box.querySelectorAll('.rv').forEach((s, i) => { s.style.transitionDelay = (Math.random() * 1.2) + 's'; s.style.transform = `translate(${(Math.random() - 0.5) * 160}px, ${-80 - Math.random() * 160}px) scale(${1.5 + Math.random()})`; s.classList.add('fly'); });
  $('#world').classList.remove('blur');
  layer('book', false); $('#book-hint').textContent = '';
  await sleep(2600);
  box.classList.remove('dissolve');
}
async function enterWorld() {
  S.mode = 'explore'; layer('hud', true); updateClock();
  w.record('arrive');
  S.player.hidden = false; S.player.x = 40; S.player.target = 205; S.player.onArrive = null;
  audio.setMusic(MOODS.street);
  S.busy = true;
  await speakLine('a01'); await speakLine('a02');
  // the ferry leaves
  const t0 = performance.now(); const go = () => { S.ferry = 30 - (performance.now() - t0) / 30; if (S.ferry > -700) requestAnimationFrame(go); else S.ferry = null; }; go();
  await speakLine('a03');
  S.busy = false;
  const h = $('#hint'); h.textContent = t(UI.walkHint); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 6500);
  w.save();
}
async function continueGame() {
  await startAudio();
  if (!w.load()) return newGame();
  layer('title', false); $('#world').classList.remove('blur');
  S.scene = w.s.place; S.player.x = w.s.x || 300; S.player.hidden = false; S.ferry = null; S.dawn = null;
  const sp = SCENES[S.scene];
  audio.setIndoor(sp.indoor); audio.setAmbience(AMB[S.scene]); audio.setMusic(MOODS[S.scene]);
  S.mode = 'explore'; layer('hud', true); updateClock();
  if (w.s.ending) { layer('hud', false); showChronicle({ log: w.log, ending: w.s.ending, own: true }); }
}

window.__fh = { w, S, ex, painter, audio, voice, runAction, transition, perform, parser: localParser, newGame, showChronicle, startDawn };
boot();
