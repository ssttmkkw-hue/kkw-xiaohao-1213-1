// 瓶中岛 — listen in the shop, then hold the world: turning the bottle is how time passes,
// so every request ("in the morning", "before noon", "after dark") is a puzzle of time-as-space.
import { AudioDirector } from '../../engine/audio.js';
import { VoiceService, revealer } from '../../engine/voice.js';
import { L, GLOSS, OBJ_WORD, SPEAKERS, UI, TITLE } from './content.js';
import { Diorama } from './scene.js';

const $ = (s) => document.querySelector(s);
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const params = new URLSearchParams(location.search);
const API = params.get('api') || window.EN_API || null;
// English is this work's first language (it doubles as a listening course); Chinese is fully voiced too.
let lang = params.get('lang') || lsGet('bi:lang') || 'en';
const ALT = lang === 'en' ? 'zh' : 'en';
const t = (o) => (o ? (o[lang] ?? o.en) : '');
const txt = (id, lg = lang) => (L[id] ? L[id][lg === 'zh' ? 1 : 2] : '');

const audio = new AudioDirector();
const BASE = '../../assets/audio/bottle-island/';
const voice = new VoiceService(audio, { base: BASE, lang, api: API, voices: { n: { webRate: 0.92 }, nell: { webPitch: 1.15, webRate: 0.9 }, boat: { webPitch: 0.8 } } });
const dio = new Diorama($('#gl'));

const S = { task: 0, catTries: 0, mail: null, words: new Set(), said: new Set(), busy: false, job: null, interact: false, turned: 0, learn: lsGet('bi:learn') === '1', ended: false };

// ───────── the shop behind the bottle (painted once, blurred by CSS for depth of field) ─────────
function paintShop() {
  const c = $('#shop'), dpr = 1, w = (c.width = Math.round(c.clientWidth * dpr / 2)), h = (c.height = Math.round(c.clientHeight * dpr / 2));
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2a1c12'); bg.addColorStop(1, '#120b07'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w * 0.18, h * 0.2, 0, w * 0.18, h * 0.2, w * 0.6); glow.addColorStop(0, 'rgba(255,180,100,.35)'); glow.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
  // a window, night-blue, far right
  g.fillStyle = 'rgba(60,90,140,.35)'; g.fillRect(w * 0.78, h * 0.08, w * 0.16, h * 0.34); g.fillStyle = 'rgba(20,14,10,.8)'; g.fillRect(w * 0.855, h * 0.08, w * 0.008, h * 0.34); g.fillRect(w * 0.78, h * 0.24, w * 0.16, h * 0.006);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  [0.3, 0.55, 0.86].forEach((y, row) => {
    g.fillStyle = '#3a2416'; g.fillRect(0, h * y, w, h * 0.018);
    let x = rnd() * 20;
    while (x < w) {
      const kind = rnd(), ww = 10 + rnd() * 34, hh = 14 + rnd() * 46; const yy = h * y;
      const shade = 30 + rnd() * 40;
      g.fillStyle = `rgba(${shade + 30},${shade + 10},${shade},${0.85})`;
      if (kind < 0.35) { g.fillRect(x, yy - hh, ww * 0.5, hh); } // books
      else if (kind < 0.65) { g.beginPath(); g.ellipse(x + ww / 2, yy - hh / 2, ww / 2, hh / 2, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,220,170,.18)'; g.fillRect(x + ww * 0.3, yy - hh * 0.8, 2, hh * 0.4); } // jars
      else if (kind < 0.8) { g.fillRect(x, yy - hh * 0.5, ww, hh * 0.5); } // boxes
      else { g.beginPath(); g.arc(x + ww / 2, yy - ww / 2, ww / 2, 0, Math.PI * 2); g.fill(); } // clocks
      x += ww * (kind < 0.35 ? 0.55 : 1) + rnd() * 12;
    }
  });
}

// ───────── voice & subtitles ─────────
function glossify(el, text, lg) {
  // English text: wrap glossary words so they can be tapped
  el.innerHTML = '';
  const units = lg === 'zh' ? Array.from(text) : text.split(/(\s+)/);
  return units.map(u => {
    const s = document.createElement('span'); s.textContent = u; s.className = 'rv';
    if (lg === 'en') { const k = u.toLowerCase().replace(/[^a-z]/g, ''); if (GLOSS[k]) { s.classList.add('g'); s.dataset.w = k; if (S.words.has(k)) s.classList.add('known'); } }
    el.appendChild(s); return s;
  });
}
function show(id) {
  const spk = L[id][0], main = $('#sub-main'), alt = $('#sub-alt');
  const spans = glossify(main, txt(id), lang);
  if (spk !== 'n') { const s = document.createElement('span'); s.className = 'spk'; s.textContent = t(SPEAKERS[spk]); main.prepend(s); }
  glossify(alt, txt(id, ALT), ALT).forEach(s => s.classList.add('on'));
  let shown = 0;
  return (p) => { const n = Math.round(p * spans.length + 0.49); for (; shown < Math.min(n, spans.length); shown++) spans[shown].classList.add('on'); };
}
function say(id, { pan = 0 } = {}) {
  if (!L[id]) return Promise.resolve();
  const reveal = show(id);
  const job = voice.speak({ id, text: txt(id), speaker: L[id][0], pan }, reveal);
  S.job = job;
  return job.done.then(() => { reveal(1); if (S.job === job) S.job = null; return sleep(550); });
}
async function story(...ids) { S.busy = true; for (const id of ids) await say(id); S.busy = false; }
function clearSub() { $('#sub-main').innerHTML = ''; $('#sub-alt').innerHTML = ''; }

// words: tap a word or an object → a gloss card, the word spoken, and it goes into the jar
let wordBuf = new Map();
async function speakWord(w) {
  const id = 'w_' + w; const m = voice.manifest.en && voice.manifest.en[id];
  if (!m || !audio.ready) return;
  try { const buf = await audio.loadBuffer(BASE + 'en/' + m.f); audio.playBuffer(buf, { gain: 0.9 }); } catch (e) {}
}
let glossT = 0;
function gloss(w) {
  const g = GLOSS[w]; if (!g) return;
  $('#gloss .gw').textContent = w; $('#gloss .gi').textContent = '/' + g[1] + '/'; $('#gloss .gz').textContent = g[0];
  $('#gloss').classList.add('on'); clearTimeout(glossT); glossT = setTimeout(() => $('#gloss').classList.remove('on'), 3200);
  speakWord(w);
  if (!S.words.has(w)) { S.words.add(w); $('#jar-n').textContent = S.words.size; $('#jar').classList.remove('bump'); void $('#jar').offsetWidth; $('#jar').classList.add('bump'); document.querySelectorAll(`.g[data-w="${w}"]`).forEach(e => e.classList.add('known')); }
}
$('#sub').addEventListener('click', (e) => { const g = e.target.closest('.g'); if (g) gloss(g.dataset.w); });
$('#gloss').onclick = () => speakWord($('#gloss .gw').textContent);
$('#jar').onclick = () => {
  const box = $('#jar-sheet .js-list'); box.innerHTML = '';
  $('#jar-sheet h3').textContent = t(UI.words);
  [...S.words].forEach(w => { const b = document.createElement('button'); b.innerHTML = `${w}<small>${GLOSS[w][0]}</small>`; b.onclick = () => speakWord(w); box.appendChild(b); });
  if (!S.words.size) box.innerHTML = `<p style="grid-column:1/3;opacity:.6">${lang === 'en' ? 'Tap things on the island, or underlined words.' : '点一点岛上的东西，或者字幕里带下划线的英文单词。'}</p>`;
  $('#jar-sheet').classList.add('on');
};
$('#jar-sheet').onclick = (e) => { if (e.target === $('#jar-sheet') || e.target.classList.contains('js-close')) $('#jar-sheet').classList.remove('on'); };
$('#learn').onclick = () => { S.learn = !S.learn; lsSet('bi:learn', S.learn ? '1' : '0'); applyLearn(); };
function applyLearn() { document.body.classList.toggle('learn', S.learn); $('#learn').classList.toggle('on', S.learn); $('#learn').textContent = lang === 'en' ? (S.learn ? '中文 ✓' : '中文') : (S.learn ? 'English ✓' : 'English'); }

function setNote(id, done = false) { $('#note-text').textContent = txt(id); $('#note').classList.add('on'); $('#note').classList.toggle('done', done); }

// ───────── clock ─────────
const isMorning = () => dio.time >= 5 && dio.time < 11.5;
const isNight = () => dio.time >= 19.3 || dio.time < 4.7;
function fmt(h) {
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10, pm = hh >= 12, h12 = ((hh + 11) % 12) + 1;
  const m = String(mm).padStart(2, '0');
  return lang === 'zh' ? `${hh < 5 ? '凌晨' : hh < 12 ? '上午' : hh < 18 ? '下午' : '晚上'} ${h12}:${m}` : `${h12}:${m} ${pm ? 'p.m.' : 'a.m.'}`;
}
let lastHour = -1;
function updateClock() {
  $('#clock-t').textContent = fmt(dio.time);
  $('#sunmoon').classList.toggle('night', dio.day < 0.4);
  const hh = Math.floor(dio.time);
  if (hh !== lastHour && audio.ready && S.interact) { if (lastHour >= 0) audio._click(hh % 6 === 0 ? 1800 : 2600, 0.02, hh % 6 === 0 ? 0.12 : 0.04); lastHour = hh; }
  // the shop's clock never moves, but the sea inside the glass answers the hour
  if (audio.ready) { const n = 1 - dio.day; audio.setAmbience({ sea: 0.3 + 0.1 * n, room: 0.32, clock: 0.18, wind: 0.05 + 0.08 * n }, 1.2); }
}

// ───────── input: drag = turn the day, tap = touch the island ─────────
const gl = $('#gl'); let drag = null;
gl.addEventListener('pointerdown', (e) => { if (!S.interact) return; gl.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, sx: e.clientX, t: performance.now(), moved: 0 }; dio.dragging = true; dio.vel = 0; });
gl.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, now = performance.now(), dt = Math.max(1, now - drag.t) / 1000;
  const k = 6.2 / Math.max(500, Math.min(window.innerWidth, 1100)); // about one day per two screen-widths
  dio.theta += dx * k; dio.vel = dio.vel * 0.6 + (dx * k / dt) * 0.4; S.turned += Math.abs(dx * k);
  drag.moved += Math.abs(dx) + Math.abs(e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
  if (S.turned > 1.2) $('#turn-hint').textContent = '';
});
const endDrag = (e) => {
  if (!drag) return; dio.dragging = false;
  if (performance.now() - drag.t > 80) dio.vel = 0;
  if (drag.moved < 8) tap(e.clientX, e.clientY);
  drag = null;
};
gl.addEventListener('pointerup', endDrag); gl.addEventListener('pointercancel', () => { drag = null; dio.dragging = false; });
window.addEventListener('keydown', (e) => { if (!S.interact) return; if (e.key === 'ArrowRight') dio.vel = 1.2; if (e.key === 'ArrowLeft') dio.vel = -1.2; });

function tap(x, y) {
  if (S.job && S.busy) { S.job.cancel(); return; }
  const spot = dio.pick(x, y);
  if (!spot || spot === 'ground') return;
  if (audio.ready) audio._click(2200, 0.03, 0.05);
  const w = OBJ_WORD[spot]; if (w && lang === 'en' || w && S.learn) gloss(w); else if (w) { S.words.add(w); $('#jar-n').textContent = S.words.size; }
  act(spot);
}

// ───────── the three requests ─────────
async function act(spot) {
  if (S.busy) return;
  if (S.task === 1) {
    if ((spot === 'cat' || spot === 'roof') && dio.catMissing && isMorning()) return foundCat();
    if ((spot === 'roof' || spot === 'cottage') && !isMorning()) { S.catTries++; return story('cat_wrong_time'); }
    if (spot === 'garden' || spot === 'tree') { S.catTries++; return story('cat_garden'); }
  }
  if (S.task === 2) {
    if (spot === 'mailbox') return postLetter();
    if (spot === 'lighthouse' && isNight()) { S.mail = 'late'; await story('mail_late'); S.task = 3; return lightLamp(); }
  }
  if (S.task === 3 && spot === 'lighthouse') return isNight() ? lightLamp() : story('lamp_day');
  // otherwise: the island tells you about the thing you touched (once each)
  const line = spot === 'cat' ? 'o_cat_other' : spot === 'roof' ? 'o_cottage' : spot === 'boat' ? 'o_jetty' : 'o_' + spot;
  if (L[line] && !S.said.has(line)) { S.said.add(line); return story(line); }
}

async function foundCat() {
  dio.catMissing = false; if (audio.ready) audio.meow();
  $('#note').classList.add('done');
  await story('cat_found');
  await sleep(500);
  S.task = 2;
  await story('n4', 'n5');
  setNote('task2');
  dio.flag.rotation.z = 0;
}
async function postLetter() {
  if (dio.time < 4.7) return story('mail_dark'); // turned the day backwards into the night: the post isn't out yet
  const ok = dio.time < 12;
  S.mail = ok ? 'ok' : 'late';
  if (audio.ready) { audio.paper(); setTimeout(() => audio._click(600, 0.08, 0.2), 300); }
  dio.flag.rotation.z = Math.PI / 2; // flag up: there's post
  $('#note').classList.add('done');
  await story(ok ? 'mail_ok' : 'mail_late');
  await sleep(400);
  S.task = 3;
  await story('n6');
  setNote('task3');
}
async function lightLamp() {
  if (S.task !== 3 || dio.lampOn) return;
  S.task = 4; dio.lampOn = true; $('#note').classList.add('done');
  $('#beamsweep').classList.add('on');
  if (audio.ready) { audio.whoosh(2, 0.12); audio.motif([[0, 0], [4, 1], [7, 2], [12, 3, 5]], { root: 293.66, beat: 0.5, vol: 0.09 }); }
  audio.setMusic({ root: 220, scale: [0, 2, 4, 7, 9, 12], density: 0.45, drone: 0.35, tempo: 1.6 });
  await story('lamp_lit');
  const arrived = dio.launchShip();
  dio.nellOverride = 'jettyEnd';
  await story('ship_come');
  $('#note').classList.remove('on');
  await arrived;
  arrival();
}
async function arrival() {
  if (audio.ready) audio.bell({ pitch: 523, gain: 0.25, dist: 0.3 });
  await sleep(900);
  if (S.mail === 'ok') await story('a1', 'a_ok1', 'a_ok2', 'a_ok3');
  else await story('a1', 'a_late1', 'a_late2', 'a_late3');
  await sleep(800);
  // back out of the bottle: the audiobook returns
  S.interact = false; S.ended = true;
  dio.cam.speed = 0.12; dio.cam.target = { dist: 10.5, y: 0.9, look: 0.3 };
  document.body.classList.remove('near');
  $('#hud').classList.remove('on');
  await sleep(1200);
  $('#hud').classList.add('on'); $('#jar').style.display = $('#learn').style.display = $('#clock').style.display = 'none';
  await story('e1', 'e2');
  clearSub();
  diary();
}

// ───────── Nell's diary: the day, as it actually went, in her words ─────────
function diaryIds() {
  const ids = ['d_moon', S.catTries === 0 ? 'd_cat1' : 'd_cat2', S.mail === 'ok' ? 'd_mail_ok' : 'd_mail_late', 'd_lamp', S.mail === 'ok' ? 'd_ok' : 'd_late'];
  if (S.words.size >= 3) ids.push('d_words');
  ids.push('d_end');
  return ids;
}
function diary() {
  const box = $('#diary-inner'); box.innerHTML = '';
  const h = document.createElement('h2'); h.textContent = txt('d_head'); box.appendChild(h);
  const d = document.createElement('div'); d.className = 'date'; d.textContent = lang === 'en' ? 'written by lamplight' : '写于灯下'; box.appendChild(d);
  const paras = diaryIds().map(id => { const p = document.createElement('p'); p.innerHTML = `<span>${txt(id)}</span><span class="alt">${S.learn ? txt(id, ALT) : ''}</span>`; box.appendChild(p); return { p, id }; });
  if (S.words.size) { const w = document.createElement('div'); w.className = 'words'; w.textContent = (lang === 'en' ? 'In the word jar: ' : '词罐里：') + [...S.words].join(' · '); box.appendChild(w); }
  try { const shelf = JSON.parse(lsGet('bi:diaries') || '[]'); shelf.unshift({ at: Date.now(), lang, ids: diaryIds(), words: [...S.words] }); lsSet('bi:diaries', JSON.stringify(shelf.slice(0, 12))); } catch (e) {}
  const act = document.createElement('div'); act.className = 'actions';
  const listen = document.createElement('button'); listen.textContent = t(UI.listen);
  let playing = false;
  listen.onclick = async () => {
    if (playing) { playing = false; voice.stop(); return; }
    playing = true;
    for (const { p, id } of paras) { if (!playing) break; p.style.background = 'rgba(242,196,138,.3)'; const j = voice.speak({ id, text: txt(id), speaker: 'nell' }, () => {}); S.job = j; await j.done; p.style.background = ''; await sleep(300); }
    playing = false;
  };
  const again = document.createElement('button'); again.textContent = t(UI.again); again.onclick = () => location.reload();
  const back = document.createElement('a'); back.href = '../../index.html'; back.textContent = t(UI.back);
  act.append(listen, again, back); box.appendChild(act);
  $('#diary').classList.add('on');
}

// ───────── boot ─────────
function setupTitle() {
  document.body.classList.toggle('zh', lang === 'zh');
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  $('#kicker').textContent = lang === 'zh' ? '可游历小说 · 原型 C' : 'AN EXPLORABLE NOVEL · PROTOTYPE C';
  $('#h1').textContent = t(TITLE); $('#h2').textContent = lang === 'zh' ? 'The Island in the Bottle' : '瓶中岛';
  $('#begin').textContent = t(UI.begin); $('#jar-label').textContent = t(UI.words);
  $('#phones').textContent = lang === 'zh' ? '建议佩戴耳机' : 'best with headphones';
  document.querySelectorAll('#title .lang button').forEach(b => {
    b.classList.toggle('sel', b.dataset.lang === lang);
    b.onclick = () => { lsSet('bi:lang', b.dataset.lang); location.search = '?lang=' + b.dataset.lang; };
  });
  applyLearn();
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  dio.frame(dt);
  if (S.interact || S.ended) updateClock();
  requestAnimationFrame(loop);
}
async function begin() {
  audio.unlock(); audio.setIndoor(true, 0.1);
  await voice.init();
  voice.prefetch(['s1', 's2', 's3', 'n1', 'n2', 'n3']);
  audio.setAmbience({ room: 0.35, clock: 0.28, sea: 0.22 }, 3);
  audio.setMusic({ root: 196, scale: [0, 2, 4, 7, 9], density: 0.3, drone: 0.25, tempo: 2.2 });
  $('#title').classList.remove('on');
  // the audiobook: a slow push from the shop into the glass
  dio.cam.speed = 0.08; dio.cam.target = { dist: 7.6, y: 0.7, look: 0.2 };
  document.body.classList.add('near');
  await sleep(1200);
  await story('s1');
  dio.cam.target = { dist: 6.0, y: 0.6, look: 0.12 };
  await story('s2');
  dio.cam.speed = 0.25; dio.cam.target = { dist: window.innerWidth / window.innerHeight < 0.8 ? 7.4 : 6.5, y: 0.75, look: 0.32 };
  await story('s3');
  // the world opens: you can hold it now
  S.interact = true; $('#hud').classList.add('on'); $('#turn-hint').textContent = t(UI.turn);
  const t0 = performance.now();
  while (S.turned < 0.5 && performance.now() - t0 < 9000) await sleep(200);
  voice.prefetch(['n4', 'n5', 'n6', 'cat_found', 'cat_garden', 'cat_wrong_time', 'mail_ok', 'mail_late']);
  S.task = 1; dio.catMissing = true;
  await story('n1', 'n2', 'n3');
  setNote('task1');
}
dio.catMissing = false;
paintShop();
window.addEventListener('resize', () => { dio.resize(); paintShop(); });
setupTitle();
requestAnimationFrame((n) => { last = n; $('#fader').classList.add('off'); loop(n); });
$('#begin').onclick = begin;
window.__bi = { S, dio, voice, audio, act, story };
