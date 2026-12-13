// 死信处理局 — object theatre. No walkable space: the "world" is a desk, and every letter asks
// for a different gesture (light through paper, writing back, tracing a route on a map).
// The night is then re-told as a duty log assembled from what you actually did.
import { AudioDirector } from '../../engine/audio.js';
import { VoiceService, revealer } from '../../engine/voice.js';
import { L, SPEAKERS, UI, TITLE } from './content.js';

const $ = (s) => document.querySelector(s);
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const params = new URLSearchParams(location.search);
const API = params.get('api') || window.EN_API || null;
let lang = params.get('lang') || lsGet('fh:lang') || (/^zh/i.test(navigator.language) ? 'zh' : 'en');
const t = (o) => (o ? (o[lang] ?? o.zh) : '');
const textOf = (id) => (L[id] ? L[id][lang === 'zh' ? 1 : 2] : '');
const Z = lang === 'zh';

const audio = new AudioDirector();
const voice = new VoiceService(audio, { base: '../../assets/audio/dead-letters/', lang, api: API,
  voices: { n: { webRate: 0.95 }, boy: { webPitch: 1.1 }, girl: { webPitch: 1.5, webRate: 1.05 }, self: { webPitch: 1.05 } } });

const ENV = {
  a: { addr: ['幸福里三号 三楼<br>靠窗的那个女孩 收', 'Number Three, Xingfu Lane, third floor<br>To the girl by the window'], pm: ['幸福里<br>05·12', 'XINGFU LN<br>12 MAY'], aged: true, pan: -0.15 },
  b: { addr: ['天上<br>外婆 收', 'Heaven<br>For Grandma'], pm: ['南湖<br>小学旁', 'SOUTH LAKE<br>SCHOOL'], aged: false, pan: 0.1 },
  c: { addr: ['河边小屋<br>许青禾 收', 'The little room by the river<br>For Xu Qinghe'], pm: ['十年<br>时光邮局', 'TEN YEARS<br>TIME POST'], aged: false, pan: 0 },
  e: { addr: ['雾港 灯塔路七号<br>沈知微 收', 'No. 7 Lighthouse Road, Fog Harbor<br>For Shen Zhiwei'], pm: ['第七次<br>退回', 'RETURNED<br>7TH TIME'], aged: true, pan: 0 },
};

const S = { job: null, choices: {}, reply: '', traced: false, listening: false };

// ───────── voice / text ─────────
function say(id, { el = null, pan = 0 } = {}) {
  const line = L[id]; if (!line) return Promise.resolve();
  const text = textOf(id), spk = line[0];
  let reveal;
  if (el) { const p = document.createElement('p'); el.appendChild(p); reveal = revealer(p, text, { lang }); }
  else { const box = $('#sub-text'); box.classList.remove('fade'); reveal = revealer(box, text, { lang }); }
  const job = voice.speak({ id, text, speaker: spk, pan }, reveal);
  S.job = job;
  return job.done.then(() => { reveal(1); S.job = null; return sleep(el ? 380 : 650); });
}
const clearSub = () => { $('#sub-text').innerHTML = ''; };
async function narrate(...ids) { for (const id of ids) await say(id); }

// tap anywhere (not on a control) skips the current line
$('#desk').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, textarea, .fwd-hit, .mapsheet')) return;
  if (S.job) S.job.cancel();
});

function choose(opts) {
  const box = $('#choices'); box.innerHTML = '';
  return new Promise(res => {
    opts.forEach(([key, label, cls], i) => {
      const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls;
      b.style.animationDelay = (i * 0.12) + 's';
      b.onclick = (e) => { e.stopPropagation(); audio.paper(); box.innerHTML = ''; res(key); };
      box.appendChild(b);
    });
  });
}

// ───────── desk objects ─────────
const env = $('#env'), paper = $('#paper');
function stampSfx() { if (!audio.ready) return; audio._click(140, 0.12, 0.6); audio._click(900, 0.03, 0.2); $('#stamp-tool').classList.remove('hit'); void $('#stamp-tool').offsetWidth; $('#stamp-tool').classList.add('hit'); }
function tubeSfx() { $('#tube').classList.remove('thump'); void $('#tube').offsetWidth; $('#tube').classList.add('thump'); if (audio.ready) { audio.whoosh(0.7, 0.18); setTimeout(() => audio._click(110, 0.2, 0.7), 650); } }

async function bringEnvelope(k) {
  const d = ENV[k];
  $('#env-addr').innerHTML = d.addr[Z ? 0 : 1];
  $('#env-pm').innerHTML = d.pm[Z ? 0 : 1];
  env.classList.toggle('aged', d.aged);
  $('#env-back').innerHTML = '';
  env.className = 'envelope enter' + (d.aged ? ' aged' : '');
  void env.offsetWidth;
  tubeSfx();
  await sleep(700);
  env.classList.remove('enter');
  await sleep(1100);
}
function mark(text) { // a rubber-stamp impression on the envelope front
  const s = document.createElement('div'); s.className = 'fwd done';
  s.style.cssText = `left:${12 + Math.random() * 10}%;top:${8 + Math.random() * 8}%;transform:rotate(${-14 + Math.random() * 10}deg)`;
  s.innerHTML = text; env.querySelector('.front').appendChild(s); stampSfx();
}
async function openEnvelope(kind) {
  env.classList.add('flip'); audio.paper();
  await sleep(900);
  env.classList.add('gone');
  paper.className = 'letter' + (kind === 'kid' ? ' kid' : '');
  $('#paper-lines').innerHTML = ''; $('#watermark').innerHTML = '';
  void paper.offsetWidth; paper.classList.add('on'); audio.paper();
  await sleep(1200);
}
async function putAway() {
  paper.classList.remove('on', 'backlit'); $('#reply').classList.remove('on', 'stamped');
  audio.paper();
  const m = document.createElement('div'); m.className = 'mini';
  const n = $('#stack').children.length; m.style.transform = `translate(${n * 4}px, ${-n * 5}px) rotate(${-6 + Math.random() * 12}deg)`;
  $('#stack').appendChild(m);
  env.querySelectorAll('.fwd').forEach(x => x.remove());
  await sleep(900);
}

// ───────── maps (SVG, drawn in the office's pencil style) ─────────
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
function baseMap(svg) {
  svg.innerHTML = '';
  const g = svgEl('g', { stroke: 'rgba(80,64,40,.35)', 'stroke-width': 1, fill: 'none' }, svg);
  for (let i = 0; i < 9; i++) svgEl('path', { d: `M${-20 + i * 52} -10 L${30 + i * 44} 320` }, g);
  for (let i = 0; i < 7; i++) svgEl('path', { d: `M-10 ${20 + i * 46} Q200 ${10 + i * 46 + (i % 2 ? 14 : -10)} 410 ${30 + i * 44}` }, g);
  svgEl('path', { d: 'M-10 150 C80 120 140 200 230 170 S360 120 410 150', stroke: 'rgba(70,100,130,.55)', 'stroke-width': 9, fill: 'none', 'stroke-linecap': 'round' }, svg);
  return svg;
}
function label(svg, x, y, text, size = 10, op = 1) { const e = svgEl('text', { x, y, 'text-anchor': 'middle', 'font-size': size, opacity: op }, svg); e.textContent = text; return e; }

async function mapLetterA() {
  const svg = baseMap($('#map'));
  const park = svgEl('g', {}, svg);
  svgEl('circle', { cx: 250, cy: 90, r: 34, fill: 'rgba(90,120,70,.22)', stroke: 'rgba(60,80,50,.5)' }, park);
  svgEl('path', { d: 'M250 104 L250 84 M250 90 L242 80 M250 88 L259 79', stroke: '#4a3a22', 'stroke-width': 2 }, park);
  svgEl('circle', { cx: 250, cy: 74, r: 11, fill: 'rgba(70,100,60,.55)' }, park);
  label(svg, 250, 140, Z ? '幸福里（已拆除）· 小公园' : 'Xingfu Lane (demolished) · a small park', 10);
  svgEl('path', { d: 'M226 108 L238 98 M274 108 L262 98', stroke: '#a3302a', 'stroke-width': 1.5 }, svg);
  label(svg, 212, 118, Z ? '三号' : 'No.3', 8, 0.7); label(svg, 288, 118, Z ? '四号' : 'No.4', 8, 0.7);
  $('#mapsheet').classList.add('on'); audio.paper();
  await say('a_map');
  await new Promise(res => { $('#map-close').onclick = res; setTimeout(res, 2500); });
  $('#mapsheet').classList.remove('on'); audio.paper();
}

// Letter C: tap the forwarding stamps in date order; the route draws itself between homes.
async function traceLetterC() {
  const svg = baseMap($('#map'));
  const home = { x: 80, y: 205, name: Z ? '河边小屋' : 'Room by the river' };
  const stops = [
    { x: 330, y: 210, date: '2019·03', name: Z ? '东城 · 合租公寓' : 'East town · shared flat' },
    { x: 190, y: 268, date: '2021·11', name: Z ? '南站 · 仓库改的阁楼' : 'South station · loft' },
    { x: 210, y: 45, date: '2024·06', name: Z ? '城北 · 一条小巷' : 'North end · a little lane' },
  ];
  svgEl('circle', { cx: home.x, cy: home.y, r: 5, fill: '#3a3020' }, svg);
  label(svg, home.x, home.y + 18, home.name, 9);
  // shuffled visual order so position doesn't give the answer away; dates do
  const order = [2, 0, 1];
  const hits = [];
  order.forEach((i) => {
    const s = stops[i]; const g = svgEl('g', { class: 'fwd-hit', style: 'cursor:pointer' }, svg);
    svgEl('circle', { cx: s.x, cy: s.y, r: 22, fill: 'rgba(163,48,42,.06)', stroke: 'rgba(163,48,42,.75)', 'stroke-width': 1.6, 'stroke-dasharray': '3 2' }, g);
    const tx = label(g, s.x, s.y + 3, s.date, 9); tx.setAttribute('fill', '#8a2a22');
    hits.push({ g, i });
  });
  $('#mapsheet').classList.add('on'); audio.paper();
  $('#map-close').style.display = 'none';
  const hintBox = $('#sub-text'); hintBox.textContent = t(UI.traceHint); hintBox.classList.add('fade');
  let next = 0, prev = home;
  await new Promise(res => {
    hits.forEach(({ g, i }) => g.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (i < next) return;
      if (i !== next) { g.animate([{ transform: 'translate(-3px,0)' }, { transform: 'translate(3px,0)' }, { transform: 'none' }], { duration: 300 }); if (audio.ready) audio._click(200, 0.08, 0.2); return; }
      const s = stops[i]; stampSfx();
      g.querySelector('circle').setAttribute('fill', 'rgba(163,48,42,.2)');
      const path = svgEl('path', { d: `M${prev.x} ${prev.y} Q${(prev.x + s.x) / 2} ${Math.min(prev.y, s.y) - 40} ${s.x} ${s.y}`, class: 'route' }, svg);
      const len = path.getTotalLength(); path.style.strokeDasharray = `${len}`; path.style.strokeDashoffset = `${len}`;
      path.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 900, fill: 'forwards' });
      label(svg, s.x, s.y + 36, s.name, 9);
      prev = s; next++;
      if (next === stops.length) { await sleep(900); res(); }
    }));
  });
  // the studio
  svgEl('rect', { x: 196, y: 14, width: 28, height: 18, fill: 'rgba(242,196,138,.7)', stroke: '#3a3020' }, svg);
  S.traced = true;
  await say('c_found');
  await sleep(800);
  $('#mapsheet').classList.remove('on'); $('#map-close').style.display = '';
}

// ───────── the three letters ─────────
async function letterA() {
  await bringEnvelope('a');
  await say('a01');
  await choose([['o', t(UI.open)]]);
  clearSub(); await openEnvelope();
  for (const id of ['a_l1', 'a_l2', 'a_l3']) await say(id, { el: $('#paper-lines'), pan: -0.15 });
  await say('a_hint');
  // the lamp: either the button or the lamp itself
  $('#lamp').classList.add('glow');
  await Promise.race([choose([['l', t(UI.lamp), 'tool']]), new Promise(r => ($('#lamp').onclick = r))]);
  $('#choices').innerHTML = ''; $('#lamp').onclick = null;
  paper.classList.add('backlit'); audio.paper();
  await say('a_water');
  const wm = $('#watermark'); wm.innerHTML = '';
  const rv0 = revealer(wm, textOf('a_water2'), { lang }), rv1 = revealer($('#sub-text'), textOf('a_water2'), { lang });
  const rv = (p) => { rv0(p); rv1(p); };
  const j = voice.speak({ id: 'a_water2', text: textOf('a_water2'), speaker: 'boy', pan: -0.15 }, rv); S.job = j; await j.done; rv(1); S.job = null;
  await sleep(700);
  $('#lamp').classList.remove('glow');
  $('#map-btn').classList.add('on');
  await Promise.race([choose([['m', t(UI.map), 'tool']]), new Promise(r => ($('#map-btn').onclick = r))]);
  $('#choices').innerHTML = ''; $('#map-btn').onclick = null; $('#map-btn').classList.remove('on');
  clearSub(); await mapLetterA();
  const c = await choose([['a_c1', textOf('a_c1')], ['a_c2', textOf('a_c2')], ['a_c3', textOf('a_c3')]]);
  S.choices.a = c;
  if (c === 'a_c1') { stampSfx(); }
  await say({ a_c1: 'a_r1', a_c2: 'a_r2', a_c3: 'a_r3' }[c]);
  await putAway(); clearSub();
}

async function letterB() {
  await bringEnvelope('b');
  await say('b01');
  await choose([['o', t(UI.open)]]);
  clearSub(); await openEnvelope('kid');
  for (const id of ['b_l1', 'b_l2', 'b_l3']) await say(id, { el: $('#paper-lines'), pan: 0.1 });
  await say('b_hint');
  const c = await choose([['b_c1', textOf('b_c1')], ['b_c2', textOf('b_c2')], ['b_c3', textOf('b_c3')]]);
  S.choices.b = c;
  if (c === 'b_c1') {
    paper.style.transform = 'translate(-90%, -54%) rotate(-7deg) scale(.82)';
    const r = $('#reply'), ta = $('#reply-in');
    ta.placeholder = t(UI.reply); ta.value = '';
    r.querySelector('.reply-sign').textContent = t(UI.replyFrom);
    r.classList.add('on'); clearSub();
    setTimeout(() => ta.focus({ preventScroll: true }), 600);
    ta.oninput = () => { if (audio.ready && Math.random() < 0.5) audio._click(3000 + Math.random() * 2000, 0.02, 0.03); };
    await choose([['s', t(UI.send), 'tool']]);
    S.reply = ta.value.trim().slice(0, 160);
    ta.blur(); r.classList.add('stamped'); stampSfx();
    await sleep(900);
    paper.style.transform = '';
  }
  if (c === 'b_c3') stampSfx();
  await say({ b_c1: 'b_r1', b_c2: 'b_r2', b_c3: 'b_r3' }[c]);
  await putAway(); clearSub();
}

async function letterC() {
  await bringEnvelope('c');
  // forwarding stamps crowd the envelope front: visual promise of the map puzzle
  ['2019·03', '2021·11', '2024·06'].forEach((d, i) => {
    const s = document.createElement('div'); s.className = 'fwd';
    s.style.cssText = `left:${8 + i * 22}%;top:${62 - i * 6}%;transform:rotate(${-18 + i * 14}deg)`;
    s.innerHTML = (Z ? '转寄<br>' : 'FWD<br>') + d; env.querySelector('.front').appendChild(s);
  });
  await say('c01');
  await choose([['o', t(UI.open)]]);
  clearSub(); await openEnvelope();
  for (const id of ['c_l1', 'c_l2']) await say(id, { el: $('#paper-lines') });
  await say('c_hint');
  await traceLetterC();
  const c = await choose([['c_c1', textOf('c_c1')], ['c_c2', textOf('c_c2')]]);
  S.choices.c = c;
  if (c === 'c_c1') stampSfx();
  await say({ c_c1: 'c_r1', c_c2: 'c_r2' }[c]);
  await putAway(); clearSub();
}

async function finale() {
  audio.setMusic({ root: 146.83, scale: [0, 2, 3, 7, 10], density: 0.2, drone: 0.6, tempo: 2.8 });
  await sleep(1400);
  await bringEnvelope('e');
  for (let i = 0; i < 7; i++) { await sleep(160); const s = document.createElement('div'); s.className = 'fwd done'; s.style.cssText = `left:${6 + (i % 4) * 20}%;top:${52 + Math.floor(i / 4) * 22}%;transform:rotate(${-20 + i * 7}deg);width:70px;height:36px;font-size:10px`; s.innerHTML = Z ? '退回' : 'RETURN'; env.querySelector('.front').appendChild(s); stampSfx(); }
  await say('e01');
  await say('e02');
  await say('e03');
  audio.motif([[0, 0], [3, 1], [7, 2], [10, 3, 5]], { root: 293.66, beat: 0.6, vol: 0.08 });
  await sleep(1600);
  clearSub();
  showLog();
}

// ───────── the duty log: the night re-told from what you did ─────────
function logIds() {
  const ids = [];
  ids.push(['a01'], [{ a_c1: 'a_r1', a_c2: 'a_r2', a_c3: 'a_r3' }[S.choices.a]]);
  ids.push(['b01'], [{ b_c1: 'b_r1', b_c2: 'b_r2', b_c3: 'b_r3' }[S.choices.b]]);
  if (S.choices.b === 'b_c1' && S.reply) ids.push([{ quote: S.reply }]);
  ids.push(['c01', 'c_found'], [{ c_c1: 'c_r1', c_c2: 'c_r2' }[S.choices.c]]);
  ids.push(['e01', 'e02', 'e03']);
  return ids;
}
function showLog() {
  const box = $('#log-inner'); box.innerHTML = '';
  const h = document.createElement('h2'); h.textContent = t(UI.logTitle); box.appendChild(h);
  const d = document.createElement('div'); d.className = 'date'; d.textContent = Z ? '凌晨一点 — 五点四十' : '1:00 — 5:40 a.m.'; box.appendChild(d);
  const paras = [];
  for (const group of logIds()) {
    if (group[0] && group[0].quote) {
      const q = document.createElement('blockquote'); q.textContent = group[0].quote + '\n' + t(UI.replyFrom); box.appendChild(q); paras.push({ el: q, quote: group[0].quote }); continue;
    }
    const p = document.createElement('p'); p.textContent = group.map(textOf).join(Z ? '' : ' '); box.appendChild(p); paras.push({ el: p, ids: group });
  }
  try { lsSet('dl:log', JSON.stringify({ choices: S.choices, reply: S.reply, lang, at: Date.now() })); } catch (e) {}
  const act = document.createElement('div'); act.className = 'actions';
  const listen = document.createElement('button'); listen.textContent = Z ? '听这一夜' : 'Listen to the night';
  listen.onclick = () => listenLog(paras, listen);
  const go = document.createElement('a'); go.href = '../fog-harbor/index.html?from=dead-letters&lang=' + lang; go.textContent = t(UI.go);
  const again = document.createElement('button'); again.textContent = Z ? '重新值一次班' : 'Work the shift again'; again.onclick = () => location.reload();
  const back = document.createElement('a'); back.href = '../../index.html'; back.textContent = t(UI.back);
  act.append(listen, go, again, back); box.appendChild(act);
  $('#stage').style.opacity = 0;
  $('#log').classList.add('on');
}
async function listenLog(paras, btn) {
  if (S.listening) { S.listening = false; voice.stop(); return; }
  S.listening = true; btn.textContent = Z ? '停止' : 'Stop';
  for (const p of paras) {
    if (!S.listening) break;
    p.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    p.el.style.background = 'rgba(242,196,138,.25)';
    if (p.quote) { const j = voice.speak({ text: p.quote, speaker: 'n' }, () => {}); S.job = j; await j.done; }
    else for (const id of p.ids) { if (!S.listening) break; const j = voice.speak({ id, text: textOf(id), speaker: L[id][0] }, () => {}); S.job = j; await j.done; await sleep(250); }
    p.el.style.background = '';
  }
  S.listening = false; btn.textContent = Z ? '听这一夜' : 'Listen to the night';
}

// ───────── boot ─────────
function setupTitle() {
  document.body.classList.toggle('en', !Z);
  document.documentElement.lang = Z ? 'zh-CN' : 'en';
  $('#kicker').textContent = Z ? '可游历小说 · 序章' : 'AN EXPLORABLE NOVEL · PROLOGUE';
  $('#h1').textContent = t(TITLE);
  $('#h2').textContent = Z ? 'The Dead Letter Office' : '死信处理局';
  $('#begin').textContent = t(UI.begin);
  document.querySelectorAll('#title .lang button').forEach(b => {
    b.classList.toggle('sel', b.dataset.lang === lang);
    b.onclick = () => { lsSet('fh:lang', b.dataset.lang); location.search = '?lang=' + b.dataset.lang + (API ? '&api=' + encodeURIComponent(API) : ''); };
  });
}
async function begin() {
  audio.unlock();
  await voice.init();
  voice.prefetch(['i01', 'i02', 'i03', 'a01', 'a_l1', 'a_l2', 'a_l3']);
  audio.setAmbience({ room: 0.6, clock: 0.32, rain: 0.22 }, 3);
  audio.setMusic({ root: 164.81, scale: [0, 2, 3, 7, 8], density: 0.22, drone: 0.3, tempo: 2.7 });
  $('#title').classList.remove('on');
  await sleep(1400);
  await narrate('i01', 'i02', 'i03');
  clearSub();
  await letterA();
  voice.prefetch(['b01', 'b_l1', 'b_l2', 'b_l3', 'b_hint']);
  await letterB();
  voice.prefetch(['c01', 'c_l1', 'c_l2', 'c_hint', 'c_found']);
  await letterC();
  voice.prefetch(['e01', 'e02', 'e03']);
  await finale();
}
setupTitle();
$('#begin').onclick = (e) => { e.stopPropagation(); begin(); };
window.__dl = { S, voice, audio };
