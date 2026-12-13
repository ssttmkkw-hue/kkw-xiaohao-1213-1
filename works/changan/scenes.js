// 上元夜 · 画师。全部程序绘制，不加载位图。
// 美术方向：水墨夜色（靛黑、墨灰、宣纸的暖白），灯是唯一的暖色；朱红只留给莲花灯、阿蘅的裙子和印章。
// 人物是皮影一样的剪影；只有“看官”（你）是一张没上墨的白纸人——你不是这本书里的人。

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const DESIGN_H = 720;

const INK = [12, 12, 20], INK2 = [22, 21, 33], INK3 = [36, 33, 48], WARM = [255, 186, 110], GOLD = [255, 214, 150], VERM = [196, 52, 40];

export class Painter {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.t = 0; this.dawn = 0; this.wheelLit = 1; this.snow = 0.5; this.dim = 0;
    this.mist = this._mistSprites();
    this.paper = this._paperTexture();
    const r = rng(7);
    this.flakes = Array.from({ length: 90 }, () => ({ x: r(), y: r(), z: 0.4 + r() * 1.2, w: r() * TAU }));
    this.bokeh = Array.from({ length: 22 }, () => ({ x: r(), y: 0.12 + r() * 0.62, r: 10 + r() * 30, h: r(), a: 0.05 + r() * 0.09, s: r() }));
    this.crowd = this._makeCrowd();
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1.75 : 2);
    const w = this.cv.clientWidth || window.innerWidth, h = this.cv.clientHeight || window.innerHeight;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.dpr = dpr; this.W = w; this.H = h;
    this.s = Math.min(h / DESIGN_H, w / 560);
    this.viewW = w / this.s;
  }
  _mistSprites() {
    const out = [];
    for (let k = 0; k < 3; k++) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); const r = rng(11 + k * 17);
      for (let i = 0; i < 24; i++) {
        const x = 20 + r() * 216, y = 30 + r() * 36, rad = 16 + r() * 34;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(255,255,255,0.20)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
      }
      out.push(c);
    }
    return out;
  }
  _paperTexture() { // 宣纸纤维：极淡的长纤维 + 颗粒，最后以 soft-light 叠在整幅画上
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = rng(3);
    g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = 100 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(r() * 256, r() * 256, 1, 1); }
    g.lineWidth = 0.6;
    for (let i = 0; i < 140; i++) { const v = 150 + r() * 70 | 0; g.strokeStyle = `rgba(${v},${v},${v},0.35)`; const x = r() * 256, y = r() * 256, a = r() * TAU, l = 6 + r() * 26; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    return c;
  }
  _makeCrowd() { // 灯市里的人：两层，各自往左往右走，有人提灯
    const r = rng(29); const out = [];
    for (let i = 0; i < 34; i++) {
      const back = i % 3 === 0;
      out.push({ x: r() * 3300, v: (r() < 0.5 ? -1 : 1) * (12 + r() * 22), back, h: back ? 78 + r() * 14 : 100 + r() * 22, lantern: r() < 0.55, hue: r(), style: ['crowd', 'crowd', 'kid', 'hat', 'bun'][r() * 5 | 0], ph: r() * TAU, avoid: false });
    }
    return out;
  }

  // ───────────────────────── frame ─────────────────────────
  frame(dt, v) {
    this.t += dt;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#040304'; ctx.fillRect(0, 0, this.W, this.H);
    const z = v.zoom || 1;
    ctx.save();
    const fx = this.W / 2, fy = this.H * 0.62;
    ctx.translate(fx, fy); ctx.scale(z, z); ctx.translate(-fx, -fy);
    ctx.scale(this.s, this.s);
    const extra = this.H / this.s - DESIGN_H; this.extra = extra;
    ctx.translate(0, extra * 0.62);
    const fn = this['draw_' + v.scene]; if (fn) fn.call(this, ctx, v, dt);
    ctx.restore();
    this._post(ctx, v);
  }
  _post(ctx, v) {
    const g = ctx.createRadialGradient(this.W / 2, this.H * 0.5, Math.min(this.W, this.H) * 0.28, this.W / 2, this.H * 0.55, Math.max(this.W, this.H) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(4,3,8,${0.62 - this.dawn * 0.3})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, this.W, this.H);
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.5;
    ctx.fillStyle = ctx.createPattern(this.paper, 'repeat'); ctx.fillRect(0, 0, this.W, this.H);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (this.dim > 0) { ctx.fillStyle = `rgba(3,3,6,${this.dim})`; ctx.fillRect(0, 0, this.W, this.H); }
  }

  // ───────────────────────── helpers ─────────────────────────
  glow(ctx, x, y, r, c = WARM, a = 1) {
    if (r <= 0 || a <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgb(c, 0.5 * a)); g.addColorStop(0.3, rgb(c, 0.14 * a)); g.addColorStop(1, rgb(c, 0));
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  flick(seed) { return 0.86 + 0.14 * Math.sin(this.t * 9 + seed * 7) * Math.sin(this.t * 5.3 + seed * 3); }
  mistBand(ctx, y, h, cam, p, a, speed, seed = 0, tint = [180, 170, 190]) {
    const vw = this.viewW + 600; const spr = this.mist[seed % 3]; const tile = 560;
    const off = ((cam * p + this.t * speed * 10 + seed * 131) % tile + tile) % tile;
    ctx.globalAlpha = a;
    for (let x = -off - 300; x < vw; x += tile) ctx.drawImage(spr, x, y, tile * 1.4, h);
    ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, rgb(tint, 0)); g.addColorStop(0.5, rgb(tint, a * 0.12)); g.addColorStop(1, rgb(tint, 0));
    ctx.fillStyle = g; ctx.fillRect(-50, y, vw + 100, h);
  }
  // 一盏挂着的灯笼：kind = round | lotus | rabbit | horse | gauze | frame（只有竹骨）
  lantern(ctx, x, y, s = 1, o = {}) {
    const lit = o.lit ?? 1, kind = o.kind || 'round', sw = Math.sin(this.t * 1.3 + x * 0.01) * 0.05 * (o.sway ?? 1);
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
    if (o.string !== false) { ctx.strokeStyle = 'rgba(10,9,14,.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -(o.string || 26) * s); ctx.lineTo(0, -12 * s); ctx.stroke(); }
    const fl = this.flick(x);
    const body = o.color || (kind === 'gauze' ? [236, 228, 210] : kind === 'lotus' ? VERM : [214, 74, 46]);
    if (kind === 'frame') {
      ctx.strokeStyle = 'rgba(150,120,80,.55)'; ctx.lineWidth = 1;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(i) === 2 ? 4 * s : (12 - Math.abs(i) * 3) * s, 13 * s, 0, 0, TAU); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(0, 0, 12 * s, 4 * s, 0, 0, TAU); ctx.stroke();
    } else if (kind === 'lotus') {
      for (let k = 0; k < 2; k++) for (let i = -3; i <= 3; i++) {
        const a = i * 0.36, l = (k ? 15 : 19) * s;
        ctx.fillStyle = lit > 0 ? rgb([lerp(110, 255, lit * fl), lerp(28, 120, lit * fl), lerp(24, 80, lit * fl)], 0.95) : rgb(body, 0.85);
        ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 6 * s); ctx.quadraticCurveTo(-7 * s, -l * 0.4, 0, -l); ctx.quadraticCurveTo(7 * s, -l * 0.4, 0, 6 * s); ctx.fill();
        ctx.strokeStyle = 'rgba(60,10,8,.35)'; ctx.lineWidth = 0.6; ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = 'rgba(40,24,16,.9)'; ctx.fillRect(-9 * s, 5 * s, 18 * s, 3 * s);
    } else if (kind === 'rabbit') {
      const c = lit > 0 ? [255, lerp(220, 236, fl), lerp(190, 205, fl)] : [220, 214, 200];
      ctx.fillStyle = rgb(c, 0.95); ctx.beginPath(); ctx.ellipse(0, 0, 15 * s, 10 * s, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12 * s, -6 * s, 6 * s, 5 * s, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10 * s, -16 * s, 2.2 * s, 8 * s, -0.25, 0, TAU); ctx.fill(); // 一只高
      ctx.beginPath(); ctx.ellipse(15 * s, -13 * s, 2.2 * s, 6.5 * s, 0.35, 0, TAU); ctx.fill(); // 一只低
      ctx.fillStyle = rgb(VERM, 0.9); ctx.beginPath(); ctx.arc(15 * s, -7 * s, 1.3 * s, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(40,24,16,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-10 * s, 10 * s); ctx.lineTo(-10 * s, 14 * s); ctx.moveTo(8 * s, 10 * s); ctx.lineTo(8 * s, 14 * s); ctx.stroke();
    } else if (kind === 'horse') {
      ctx.fillStyle = rgb(lit > 0 ? [255, 220, 170] : [200, 190, 170], 0.9); ctx.fillRect(-11 * s, -13 * s, 22 * s, 26 * s);
      ctx.fillStyle = 'rgba(30,20,14,.55)'; const ph = (this.t * 1.2) % 1;
      for (let i = 0; i < 2; i++) { const hx = ((ph + i * 0.5) % 1) * 22 * s - 11 * s; ctx.beginPath(); ctx.ellipse(hx, 0, 4 * s, 2.4 * s, 0, 0, TAU); ctx.fill(); ctx.fillRect(hx + 2 * s, -4 * s, 1.5 * s, 4 * s); }
      ctx.fillStyle = 'rgba(40,24,16,.9)'; ctx.fillRect(-12 * s, -14 * s, 24 * s, 2 * s); ctx.fillRect(-12 * s, 12 * s, 24 * s, 2 * s);
    } else {
      const c = lit > 0 ? [lerp(body[0], 255, 0.3 * fl * lit), lerp(body[1], 150, 0.45 * fl * lit), lerp(body[2], 90, 0.4 * fl * lit)] : body.map(x => x * 0.45);
      ctx.fillStyle = rgb(c, 0.95); ctx.beginPath(); ctx.ellipse(0, 0, 11 * s, 13 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(40,10,6,.35)'; ctx.lineWidth = 0.7; for (const k of [-5, 0, 5]) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(k) ? 7 * s : 1, 13 * s, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = 'rgba(20,12,10,.95)'; ctx.fillRect(-6 * s, -15 * s, 12 * s, 3 * s); ctx.fillRect(-6 * s, 12 * s, 12 * s, 3 * s);
      if (o.tassel !== false) { ctx.strokeStyle = rgb(VERM, 0.8); ctx.beginPath(); ctx.moveTo(0, 15 * s); ctx.lineTo(0, 24 * s); ctx.stroke(); }
      if (o.text) { ctx.fillStyle = 'rgba(30,14,10,.65)'; ctx.font = `${9 * s}px ${this.font}`; ctx.textAlign = 'center'; ctx.fillText(o.text, 0, 3 * s); }
    }
    ctx.restore();
    if (lit > 0) this.glow(ctx, x, y, (o.glow || 70) * s * fl, kind === 'gauze' || kind === 'rabbit' ? [255, 228, 190] : WARM, lit * (o.ga ?? 0.9));
  }

  // 皮影式人物。style: man | heng | kang | player | crowd | kid | hat | bun | shu
  person(ctx, x, y, o = {}) {
    const h = o.h || 120, f = o.facing || 1, ph = o.walk || 0;
    const col = o.color || rgb(INK, 1);
    ctx.save(); ctx.translate(x, y); ctx.scale(f, 1); ctx.globalAlpha = o.alpha ?? 1;
    const st = o.style; const paper = st === 'player';
    ctx.fillStyle = paper ? 'rgba(236,228,212,.16)' : col; ctx.strokeStyle = paper ? 'rgba(240,232,216,.85)' : col;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const sit = o.pose === 'sit', kid = st === 'kid';
    const legH = sit ? h * 0.16 : h * 0.42, torso = h * 0.36, headR = h * (kid ? 0.095 : 0.072);
    const hipY = -legH, shY = hipY - torso;
    const sway = sit ? 0 : Math.sin(ph) * 0.3;
    // 长袍：从肩到脚，袍摆随步子摆动
    const w0 = h * (st === 'kang' ? 0.2 : 0.15), w1 = h * (st === 'kang' ? 0.3 : st === 'heng' ? 0.27 : 0.23);
    const hem = sit ? -2 : -h * 0.02;
    ctx.beginPath();
    ctx.moveTo(-w0 * 0.6, shY + 3);
    ctx.quadraticCurveTo(-w0 * 0.9, (shY + hem) / 2, -w1 * 0.55 + sway * 8, hem);
    ctx.quadraticCurveTo(0, hem + 3 + Math.abs(sway) * 3, w1 * 0.55 + sway * 8, hem);
    ctx.quadraticCurveTo(w0 * 0.9, (shY + hem) / 2, w0 * 0.6, shY + 3); ctx.closePath();
    if (sit) { ctx.moveTo(-w1 * 0.6, hipY); ctx.lineTo(w1 * 1.0, hipY); ctx.lineTo(w1 * 1.1, 0); ctx.lineTo(-w1 * 0.7, 0); }
    ctx.fill(); if (paper) { ctx.lineWidth = 1.3; ctx.stroke(); }
    // 阿蘅的石榴裙（下半身朱红）与披帛
    if (st === 'heng') {
      ctx.save(); ctx.clip();
      ctx.fillStyle = o.red || 'rgba(158,40,32,.95)'; ctx.fillRect(-h, hipY + torso * 0.05, h * 2, h);
      ctx.restore();
      ctx.strokeStyle = 'rgba(190,170,150,.35)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-w0 * 0.6, shY + 6); ctx.bezierCurveTo(-w0 * 1.6, shY + torso * 0.5, -w0 * 1.2 - Math.sin(this.t * 1.7) * 6, hipY, -w0 * 2 - Math.sin(this.t * 1.7 + 1) * 10, hipY + legH * 0.4); ctx.stroke();
      ctx.strokeStyle = col;
    }
    // 袖子
    ctx.lineWidth = h * 0.06;
    const aSw = sit ? 0.4 : -sway * 0.8;
    ctx.beginPath(); ctx.moveTo(-w0 * 0.45, shY + 6); ctx.quadraticCurveTo(-w0 * 0.9, shY + torso * 0.5, -w0 * 0.7 + aSw * 16, shY + torso * 0.92); ctx.stroke();
    const hx = o.lantern ? w0 * 1.3 : (o.pose === 'paint' ? w0 * 1.7 : w0 * 0.7 - aSw * 16), hy = o.lantern ? shY + torso * 0.7 : (o.pose === 'paint' ? shY + torso * 0.62 : shY + torso * 0.92);
    ctx.beginPath(); ctx.moveTo(w0 * 0.45, shY + 6); ctx.quadraticCurveTo(w0 * 1.0, shY + torso * 0.4, hx, hy); ctx.stroke();
    if (paper) { ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(240,232,216,.85)'; }
    // 头
    const hyc = shY - headR * 1.05;
    ctx.fillStyle = paper ? 'rgba(236,228,212,.16)' : col;
    ctx.beginPath(); ctx.arc(0, hyc, headR, 0, TAU); ctx.fill(); if (paper) ctx.stroke();
    ctx.fillStyle = paper ? 'rgba(236,228,212,.0)' : col;
    if (st === 'man' || st === 'shu' || st === 'hat') { // 幞头 + 两根软脚
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, hyc - headR * 0.7, headR * 0.95, headR * 0.75, 0, Math.PI, TAU); ctx.fill();
      ctx.fillRect(-headR * 0.4, hyc - headR * 1.6, headR * 0.8, headR * 0.8);
      ctx.lineWidth = h * 0.014; ctx.strokeStyle = col; const tw = Math.sin(this.t * 2 + x) * 2;
      ctx.beginPath(); ctx.moveTo(-headR * 0.8, hyc - headR * 0.3); ctx.quadraticCurveTo(-headR * 1.8, hyc + headR * 0.2, -headR * 2 + tw, hyc + headR * 1.6); ctx.stroke();
    }
    if (st === 'heng' || st === 'bun') { // 发髻
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-headR * 0.2, hyc - headR * 1.15, headR * 0.75, headR * 0.55, -0.3, 0, TAU); ctx.fill();
      if (st === 'heng') { ctx.fillStyle = rgb(VERM, 0.9); ctx.fillRect(headR * 0.3, hyc - headR * 1.4, headR * 0.6, headR * 0.18); }
    }
    if (st === 'kang') { // 尖顶胡帽 + 胡须
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-headR * 1.1, hyc - headR * 0.4); ctx.quadraticCurveTo(-headR * 0.2, hyc - headR * 2.6, headR * 0.9, hyc - headR * 2.2); ctx.quadraticCurveTo(headR * 0.5, hyc - headR * 1.4, headR * 1.1, hyc - headR * 0.4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(headR * 0.2, hyc + headR * 0.3); ctx.quadraticCurveTo(headR * 1.3, hyc + headR * 1.4, headR * 0.3, hyc + headR * 1.9); ctx.quadraticCurveTo(-headR * 0.2, hyc + headR * 1.0, headR * 0.2, hyc + headR * 0.3); ctx.fill();
    }
    if (st === 'kid') { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-headR * 0.7, hyc - headR * 0.8, headR * 0.4, 0, TAU); ctx.arc(headR * 0.7, hyc - headR * 0.8, headR * 0.4, 0, TAU); ctx.fill(); }
    if (st === 'shu' && o.fan) { // 折扇
      ctx.fillStyle = 'rgba(214,200,170,.85)'; const fa = o.fanA || 0;
      ctx.save(); ctx.translate(w0 * 1.5, shY + torso * 0.45); ctx.rotate(-0.9 + fa); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, h * 0.16, -0.5, 0.7); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    // 侧逆光：灯从哪边来，剪影的边就亮一线
    if (o.rim && !paper) {
      ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
      const side = o.rimSide || f; ctx.scale(side, 1);
      ctx.strokeStyle = `rgba(255,190,120,${Math.min(0.75, 0.25 * o.rim)})`; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(w0 * 0.6, shY + 3); ctx.quadraticCurveTo(w0 * 0.9, (shY + hem) / 2, w1 * 0.55, hem); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, shY - headR * 1.05, headR, -1.3, 0.8); ctx.stroke();
      ctx.restore();
    }
    if (o.lantern) {
      const lx = x + f * h * 0.2, ly = y - legH - torso * 0.3 + h * 0.08;
      this.lantern(ctx, lx, ly + 14, h / 120 * 0.8, { kind: o.lantern === true ? 'round' : o.lantern, lit: o.lanternLit ?? 1, string: 14, glow: 80, color: o.lanternColor });
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(lx, y + 2, 0, lx, y + 2, 70); g.addColorStop(0, 'rgba(255,170,90,.18)'); g.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(lx, y + 2, 70, 12, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    }
  }

  sky(ctx, cam, horizonY = 470) {
    const top = -this.extra * 0.62 - 10, d = this.dawn;
    const g = ctx.createLinearGradient(0, top, 0, horizonY);
    g.addColorStop(0, rgb([lerp(8, 70, d), lerp(9, 82, d), lerp(18, 118, d)]));
    g.addColorStop(0.62, rgb([lerp(24, 168, d), lerp(22, 150, d), lerp(40, 160, d)]));
    g.addColorStop(1, rgb([lerp(74, 236, d), lerp(44, 196, d), lerp(40, 170, d)]));
    ctx.fillStyle = g; ctx.fillRect(-10, top, this.viewW + 20, horizonY - top + 2);
    // 上元的满月
    const mx = 170 - cam * 0.03, my = 120 - d * 60;
    this.glow(ctx, mx, my, 170, [230, 220, 200], 0.55 * (1 - d * 0.7));
    ctx.fillStyle = `rgba(244,236,218,${0.95 - d * 0.5})`; ctx.beginPath(); ctx.arc(mx, my, 34, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(200,188,170,.25)'; ctx.beginPath(); ctx.arc(mx - 9, my - 6, 9, 0, TAU); ctx.arc(mx + 8, my + 9, 6, 0, TAU); ctx.fill();
    // 月下一道淡云
    this.mistBand(ctx, my - 6, 46, cam, 0.02, 0.13, 0.4, 2, [200, 190, 200]);
  }
  roofline(ctx, x, base, w, h, col, o = {}) { // 歇山顶楼阁剪影
    ctx.fillStyle = col;
    const eave = h * 0.22, rise = h * 0.3, flare = w * 0.12;
    ctx.fillRect(x + w * 0.08, base - h, w * 0.84, h);
    ctx.beginPath();
    ctx.moveTo(x - flare, base - h + 2); ctx.quadraticCurveTo(x + w * 0.05, base - h - eave * 0.2, x + w * 0.18, base - h - eave);
    ctx.lineTo(x + w * 0.28, base - h - eave - rise); ctx.lineTo(x + w * 0.72, base - h - eave - rise); ctx.lineTo(x + w * 0.82, base - h - eave);
    ctx.quadraticCurveTo(x + w * 0.95, base - h - eave * 0.2, x + w + flare, base - h + 2); ctx.closePath(); ctx.fill();
    if (o.tiers) for (let i = 1; i < o.tiers; i++) this.roofline(ctx, x + w * 0.12 * i, base - h - eave - rise * 0.2 - (h * 0.75) * (i - 1), w * (1 - 0.24 * i), h * 0.75, col);
    if (o.lights) { const r = rng(x | 0); for (let i = 0; i < o.lights; i++) { const lx = x + w * (0.15 + r() * 0.7), ly = base - h * (0.2 + r() * 0.6); ctx.fillStyle = `rgba(255,190,120,${0.35 + r() * 0.4})`; ctx.fillRect(lx, ly, 2, 2.5); } }
  }
  pagoda(ctx, x, base, w, n, col) {
    ctx.fillStyle = col; let y = base, ww = w;
    for (let i = 0; i < n; i++) { const hh = 26 - i * 1.2; ctx.fillRect(x - ww * 0.32, y - hh, ww * 0.64, hh); ctx.beginPath(); ctx.moveTo(x - ww * 0.62, y - hh + 2); ctx.quadraticCurveTo(x, y - hh - 9, x + ww * 0.62, y - hh + 2); ctx.lineTo(x + ww * 0.5, y - hh - 4); ctx.lineTo(x - ww * 0.5, y - hh - 4); ctx.fill(); y -= hh + 4; ww *= 0.9; }
    ctx.fillRect(x - 1.5, y - 24, 3, 24);
  }
  snowfall(ctx, cam, amt = this.snow) {
    if (amt <= 0) return;
    const vw = this.viewW, vh = DESIGN_H + this.extra; const top = -this.extra * 0.62;
    for (const f of this.flakes) {
      const x = ((f.x * (vw + 200) - cam * 0.15 * f.z + Math.sin(this.t * 0.7 + f.w) * 30) % (vw + 200) + vw + 200) % (vw + 200) - 100;
      const y = top + (((f.y + this.t * 0.025 * f.z) % 1) * vh);
      ctx.fillStyle = `rgba(240,236,230,${0.5 * amt * Math.min(1, f.z)})`; ctx.beginPath(); ctx.arc(x + cam, y, 0.9 * f.z + 0.4, 0, TAU); ctx.fill();
    }
  }
  bokehs(ctx, cam, a = 1) { // 镜头前虚焦的灯
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.bokeh) {
      const x = cam + ((b.x * (this.viewW + 400) - cam * 0.35) % (this.viewW + 400) + this.viewW + 400) % (this.viewW + 400) - 200;
      const y = b.y * DESIGN_H + Math.sin(this.t * 0.3 + b.s * 9) * 6;
      const c = b.h < 0.7 ? WARM : b.h < 0.9 ? GOLD : [255, 120, 90];
      const al = b.a * a * (0.8 + 0.2 * Math.sin(this.t * 1.5 + b.s * 20));
      const gr = ctx.createRadialGradient(x, y, 0, x, y, b.r);
      gr.addColorStop(0, rgb(c, al * 0.7)); gr.addColorStop(0.72, rgb(c, al)); gr.addColorStop(0.86, rgb(c, al * 0.55)); gr.addColorStop(1, rgb(c, 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ───────────────────────── 茶馆（书外） ─────────────────────────
  draw_teahouse(ctx, v) {
    const W = this.viewW, top = -this.extra * 0.62 - 10, cx = W / 2;
    const g = ctx.createLinearGradient(0, top, 0, 720); g.addColorStop(0, '#0c0907'); g.addColorStop(0.7, '#1b130d'); g.addColorStop(1, '#0a0705');
    ctx.fillStyle = g; ctx.fillRect(-10, top, W + 20, 760 - top);
    // 木格窗：窗外是今夜的街灯
    const wx = cx + 150, wy = 120, ww = 230, wh = 230;
    ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
    ctx.fillStyle = '#120f18'; ctx.fillRect(wx, wy, ww, wh);
    const r = rng(5);
    for (let i = 0; i < 14; i++) { const bx = wx + r() * ww, by = wy + 40 + r() * (wh - 60); this.glow(ctx, bx, by, 18 + r() * 30, r() < 0.8 ? WARM : [255, 120, 90], 0.5 + 0.3 * Math.sin(this.t + i)); }
    this.snowfall(ctx, 0, 0.5);
    ctx.restore();
    ctx.strokeStyle = '#2a1d13'; ctx.lineWidth = 5; ctx.strokeRect(wx, wy, ww, wh);
    ctx.lineWidth = 3; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(wx + ww * i / 4, wy); ctx.lineTo(wx + ww * i / 4, wy + wh); ctx.stroke(); ctx.beginPath(); ctx.moveTo(wx, wy + wh * i / 4); ctx.lineTo(wx + ww, wy + wh * i / 4); ctx.stroke(); }
    // 墙上竖匾：书
    ctx.fillStyle = 'rgba(40,28,18,.9)'; ctx.fillRect(cx - 250, 110, 74, 200);
    ctx.fillStyle = 'rgba(214,190,150,.55)'; ctx.font = `44px ${this.font}`; ctx.textAlign = 'center'; ctx.fillText('说', cx - 213, 175); ctx.fillText('书', cx - 213, 240);
    ctx.fillStyle = rgb(VERM, 0.7); ctx.fillRect(cx - 222, 270, 18, 18);
    // 红灯笼
    this.lantern(ctx, cx - 120, 70, 2.1, { kind: 'round', string: 60, glow: 120 });
    // 书台
    const ty = 470;
    this.glow(ctx, cx, ty - 120, 360, [255, 170, 100], 0.35);
    const sp = v.shu || {};
    this.person(ctx, cx, ty + 10, { style: 'shu', h: 190, pose: 'sit', facing: sp.facing || -1, fan: true, fanA: sp.fanA || 0, rim: 2, rimSide: -1, color: '#0b0806' });
    ctx.fillStyle = '#26150c'; ctx.fillRect(cx - 160, ty, 320, 16);
    ctx.fillStyle = '#5a1a12'; ctx.fillRect(cx - 150, ty + 16, 300, 120);
    ctx.fillStyle = 'rgba(214,170,90,.35)'; ctx.fillRect(cx - 150, ty + 24, 300, 2); ctx.fillRect(cx - 150, ty + 126, 300, 2);
    // 醒木与茶碗
    const kick = sp.clap ? Math.max(0, 1 - (this.t - sp.clap) * 4) : 0;
    ctx.fillStyle = '#120a06'; ctx.fillRect(cx - 104, ty - 9 - kick * 26, 34, 10);
    ctx.fillStyle = '#d8ccb4'; ctx.beginPath(); ctx.moveTo(cx + 70, ty - 16); ctx.lineTo(cx + 96, ty - 16); ctx.lineTo(cx + 91, ty); ctx.lineTo(cx + 75, ty); ctx.fill();
    for (let i = 0; i < 3; i++) { const s = (this.t * 0.4 + i / 3) % 1; ctx.strokeStyle = `rgba(230,220,200,${0.18 * (1 - s)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + 83 + Math.sin(s * 6 + i) * 4, ty - 18 - s * 50); ctx.quadraticCurveTo(cx + 83 + Math.sin(s * 6 + i + 1) * 8, ty - 30 - s * 50, cx + 83 + Math.sin(s * 9 + i) * 5, ty - 40 - s * 50); ctx.stroke(); }
    // 后排那张桌子（结局里会坐一位老太太）
    if (v.oldWoman) {
      const bx = cx + 300, by = 430, a = v.oldWoman;
      ctx.globalAlpha = a; this.person(ctx, bx, by, { style: 'bun', h: 110, pose: 'sit', facing: -1, color: '#0e0a08', rim: 1, rimSide: -1 });
      ctx.fillStyle = '#1e140c'; ctx.fillRect(bx - 70, by - 6, 120, 8); ctx.globalAlpha = 1;
      this.lantern(ctx, bx - 40, by - 22, 1.1, { kind: 'lotus', lit: a, string: false, glow: 90 });
    }
    // 前景：满堂听书的人，只有背影
    const rr = rng(41);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) {
        const x = (i + 0.5) * (W / 9) + (rr() - 0.5) * 40 + (row ? W / 18 : 0), y = 760 - row * 70, s = row ? 0.85 : 1.15;
        const bob = Math.sin(this.t * 0.6 + i * 2.1 + row) * 1.5;
        ctx.fillStyle = row ? '#090605' : '#050302';
        ctx.beginPath(); ctx.ellipse(x, y - 34 * s, 44 * s, 40 * s, 0, Math.PI, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y - 92 * s + bob, 20 * s, 0, TAU); ctx.fill();
        if (rr() < 0.4) { ctx.beginPath(); ctx.ellipse(x - 4 * s, y - 108 * s + bob, 12 * s, 8 * s, 0, 0, TAU); ctx.fill(); }
      }
    }
  }

  // ───────────────────────── 灯市（安福门外） ─────────────────────────
  groundAt() { return 560; }
  draw_street(ctx, v) {
    const cam = v.camX, W = this.viewW; const gY = 560;
    this.sky(ctx, cam);
    // 远景：皇城与塔
    ctx.save(); ctx.translate(-cam * 0.12, 0);
    const far = rgb([lerp(30, 110, this.dawn), lerp(27, 104, this.dawn), lerp(44, 126, this.dawn)]);
    for (let i = 0; i < 9; i++) this.roofline(ctx, 120 + i * 330, 470, 150 + (i % 3) * 40, 40 + (i % 2) * 24, far, { lights: 6 });
    this.pagoda(ctx, 760, 470, 70, 7, far);
    this.pagoda(ctx, 2220, 470, 56, 5, far);
    ctx.restore();
    this.mistBand(ctx, 420, 90, cam, 0.15, 0.4, 0.6, 0, [200, 160, 150]);
    // 城市的灯雾：远处一片暖光
    ctx.globalCompositeOperation = 'lighter';
    const hg = ctx.createLinearGradient(0, 380, 0, 520); hg.addColorStop(0, 'rgba(255,150,90,0)'); hg.addColorStop(1, `rgba(255,150,90,${0.16 * (1 - this.dawn)})`);
    ctx.fillStyle = hg; ctx.fillRect(-10, 380, W + 20, 140); ctx.globalCompositeOperation = 'source-over';
    // 中景：坊墙、槐树，枝上挂灯
    ctx.save(); ctx.translate(-cam * 0.45, 0);
    const mid = rgb([lerp(20, 80, this.dawn), lerp(18, 76, this.dawn), lerp(28, 92, this.dawn)]);
    ctx.fillStyle = mid; ctx.fillRect(-200, 470, 3300 * 0.45 + W + 600, 70);
    for (let x = -200; x < 3300 * 0.45 + W + 600; x += 46) { ctx.beginPath(); ctx.moveTo(x - 4, 472); ctx.lineTo(x + 23, 462); ctx.lineTo(x + 50, 472); ctx.fill(); }
    const r = rng(13);
    for (let i = 0; i < 16; i++) {
      const tx = i * 150 + r() * 60, th = 120 + r() * 70;
      ctx.strokeStyle = mid; ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(tx, 540); ctx.lineTo(tx + 4, 540 - th * 0.6); ctx.stroke();
      ctx.lineWidth = 2.5; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.36, l = th * (0.4 + r() * 0.3); ctx.beginPath(); ctx.moveTo(tx + 4, 540 - th * 0.55); ctx.quadraticCurveTo(tx + Math.cos(a) * l * 0.6, 540 - th * 0.55 + Math.sin(a) * l * 0.6, tx + Math.cos(a) * l, 540 - th * 0.55 + Math.sin(a) * l); ctx.stroke(); }
      for (let k = 0; k < 3; k++) this.lantern(ctx, tx - 30 + k * 30 + r() * 10, 540 - th * (0.5 + r() * 0.25), 0.55, { kind: 'round', string: 10, glow: 50, ga: 0.7, color: r() < 0.25 ? [230, 170, 70] : undefined });
    }
    ctx.restore();
    this.mistBand(ctx, 500, 70, cam, 0.45, 0.25, 0.8, 1, [190, 150, 140]);

    ctx.save(); ctx.translate(-cam, 0);
    // 地面：青石街，被灯照得发亮
    const gg = ctx.createLinearGradient(0, gY - 30, 0, 760); gg.addColorStop(0, '#15121b'); gg.addColorStop(1, '#09080c');
    ctx.fillStyle = gg; ctx.fillRect(cam - 50, gY - 22, W + 100, 260);
    ctx.globalCompositeOperation = 'lighter';
    for (let x = Math.floor(cam / 220) * 220; x < cam + W + 220; x += 220) { const rg = ctx.createRadialGradient(x + 110, gY + 30, 0, x + 110, gY + 30, 150); rg.addColorStop(0, 'rgba(255,160,90,.07)'); rg.addColorStop(1, 'rgba(255,160,90,0)'); ctx.fillStyle = rg; ctx.fillRect(x - 40, gY - 20, 300, 120); }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(60,54,70,.35)'; ctx.lineWidth = 1;
    for (let k = 0; k < 4; k++) { const y = gY + 8 + k * k * 10; ctx.beginPath(); ctx.moveTo(cam - 50, y); ctx.lineTo(cam + W + 50, y); ctx.stroke(); }

    this._westSign(ctx, 110, gY);
    this._stall(ctx, 560, gY);
    this._fangmen(ctx, 1060, gY, v);
    this._gate(ctx, 3150, gY);
    this._wheel(ctx, 2560, gY, v);
    // 人群（后排先画）
    this._crowd(ctx, v, true);
    this._dancers(ctx, 1600, gY, v);
    // 书里的人 + 看官
    this._actors(ctx, v, gY);
    this._crowd(ctx, v, false);
    // 发亮的可互动处
    for (const sp of v.sparks || []) this.sparkle(ctx, sp.x, sp.y, sp.near);
    ctx.restore();
    // 前景：横过街面的灯串
    ctx.save(); ctx.translate(-cam * 1.25, 0);
    const top = -this.extra * 0.62;
    for (let i = Math.floor(cam * 1.25 / 520) - 1; i < (cam * 1.25 + W) / 520 + 1; i++) {
      const x0 = i * 520, x1 = x0 + 520, sag = 60, y0 = top + 30;
      ctx.strokeStyle = 'rgba(6,5,8,.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, y0 + sag * 2, x1, y0); ctx.stroke();
      for (let k = 1; k < 6; k++) { const t = k / 6, x = lerp(x0, x1, t), y = y0 + sag * 2 * t * (1 - t) * 2 * 0.5 * 2; this.lantern(ctx, x, y + 26, 1.15, { kind: 'round', string: 20, glow: 80, ga: 0.6 }); }
    }
    ctx.restore();
    this.bokehs(ctx, 0, 1 - this.dawn);
    this.snowfall(ctx, 0);
  }
  _westSign(ctx, x, gY) {
    ctx.fillStyle = '#0b0a10'; ctx.fillRect(x - 3, gY - 150, 6, 150);
    ctx.fillStyle = '#1b1620'; ctx.fillRect(x - 18, gY - 150, 36, 80);
    ctx.fillStyle = 'rgba(214,196,160,.55)'; ctx.font = `20px ${this.font}`; ctx.textAlign = 'center'; ctx.fillText('西', x, gY - 122); ctx.fillText('市', x, gY - 94);
    this.lantern(ctx, x + 30, gY - 120, 0.7, { kind: 'round', string: 14, glow: 60 });
  }
  _stall(ctx, x, gY) {
    ctx.fillStyle = '#0d0b12';
    ctx.fillRect(x - 90, gY - 170, 6, 170); ctx.fillRect(x + 84, gY - 170, 6, 170);
    ctx.beginPath(); ctx.moveTo(x - 110, gY - 166); ctx.lineTo(x, gY - 196); ctx.lineTo(x + 110, gY - 166); ctx.lineTo(x + 96, gY - 160); ctx.lineTo(x - 96, gY - 160); ctx.fill();
    ctx.fillRect(x - 86, gY - 62, 172, 12);
    const kinds = ['round', 'lotus', 'round', 'horse', 'rabbit', 'round', 'round'];
    const texts = ['灯', '', '诗', '', '', '月', '春'];
    for (let i = 0; i < 7; i++) this.lantern(ctx, x - 72 + i * 24, gY - 130 + (i % 2) * 14, 0.8, { kind: kinds[i], string: 20, glow: 46, ga: 0.8, text: texts[i] });
    for (let i = 0; i < 4; i++) this.lantern(ctx, x - 50 + i * 34, gY - 76, 0.7, { kind: i % 2 ? 'round' : 'horse', string: false, glow: 40, ga: 0.6 });
  }
  _fangmen(ctx, x, gY, v) { // 永兴坊坊门：门洞里是黑的（那条巷子今夜不挂灯）
    ctx.fillStyle = '#0c0b11';
    ctx.fillRect(x - 120, gY - 200, 240, 200);
    ctx.fillStyle = '#030305'; ctx.beginPath(); ctx.moveTo(x - 50, gY); ctx.lineTo(x - 50, gY - 120); ctx.quadraticCurveTo(x, gY - 150, x + 50, gY - 120); ctx.lineTo(x + 50, gY); ctx.fill();
    this.roofline(ctx, x - 140, gY - 200, 280, 22, '#0c0b11');
    ctx.fillStyle = '#251c14'; ctx.fillRect(x - 46, gY - 190, 92, 30);
    ctx.fillStyle = 'rgba(214,190,150,.6)'; ctx.font = `18px ${this.font}`; ctx.textAlign = 'center'; ctx.fillText('永兴坊', x, gY - 169);
    this.lantern(ctx, x - 80, gY - 150, 0.9, { kind: 'round', string: 20, glow: 60 });
    this.lantern(ctx, x + 80, gY - 150, 0.9, { kind: 'round', string: 20, glow: 60 });
  }
  _gate(ctx, x, gY) { // 安福门：城墙与门楼
    const col = rgb([lerp(14, 70, this.dawn), lerp(13, 66, this.dawn), lerp(20, 84, this.dawn)]);
    ctx.fillStyle = col; ctx.fillRect(x - 260, gY - 250, 700, 250);
    ctx.fillStyle = '#030304'; ctx.beginPath(); ctx.moveTo(x - 60, gY); ctx.lineTo(x - 60, gY - 130); ctx.quadraticCurveTo(x, gY - 175, x + 60, gY - 130); ctx.lineTo(x + 60, gY); ctx.fill();
    for (let i = -6; i < 16; i++) ctx.fillRect(x - 260 + i * 34 + 260 - 220, gY - 262, 20, 14);
    ctx.fillStyle = col; this.roofline(ctx, x - 200, gY - 250, 400, 90, col, { tiers: 2, lights: 0 });
    for (let i = 0; i < 5; i++) this.lantern(ctx, x - 160 + i * 80, gY - 268, 1.2, { kind: 'round', string: 12, glow: 70, ga: 0.7 });
  }
  _wheel(ctx, x, gY, v) { // 灯轮：二十丈，五万盏灯，缠着锦绮
    const lit = this.wheelLit, H = 470, topY = gY - H;
    // 中柱与斜撑
    ctx.strokeStyle = '#0d0b10'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x, gY); ctx.lineTo(x, topY - 20); ctx.stroke();
    ctx.lineWidth = 5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 160, gY); ctx.lineTo(x, gY - 210); ctx.stroke(); }
    // 大光晕
    this.glow(ctx, x, gY - H * 0.55, 560, [255, 170, 100], 0.55 * lit);
    this.glow(ctx, x, gY - H * 0.55, 240, [255, 210, 150], 0.5 * lit);
    const rings = [[topY + 40, 70], [topY + 120, 130], [topY + 220, 190], [topY + 330, 240]];
    const rot = this.t * 0.18;
    for (let k = 0; k < rings.length; k++) {
      const [ry, rx] = rings[k]; const n = 18 + k * 8;
      // 锦绮（丝带）从上一层垂下
      ctx.strokeStyle = `rgba(150,40,34,${0.55})`; ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) { const a = rot * (k % 2 ? -1 : 1) + i / 10 * TAU; const px = x + Math.cos(a) * rx; if (Math.sin(a) < 0) continue; ctx.beginPath(); ctx.moveTo(px, ry); ctx.quadraticCurveTo(px + 6, ry + 30, px + Math.sin(this.t + i) * 4, ry + 60); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(20,16,20,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, ry, rx, rx * 0.16, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < n; i++) {
        const a = rot * (k % 2 ? -1 : 1) * (1 + k * 0.15) + i / n * TAU; const front = Math.sin(a);
        const px = x + Math.cos(a) * rx, py = ry + front * rx * 0.16 + 10;
        const on = lit * (((i * 7 + k * 3) % 23) / 23 < lit ? 1 : 0.15);
        const s = 0.55 + 0.25 * (front + 1) * 0.5;
        ctx.fillStyle = `rgba(${on > 0.5 ? '255,200,130' : '80,50,40'},${0.4 + 0.5 * (front + 1) * 0.5})`;
        ctx.beginPath(); ctx.ellipse(px, py, 4.5 * s, 6 * s, 0, 0, TAU); ctx.fill();
        if (on > 0.5 && front > -0.3) this.glow(ctx, px, py, 16 * s, WARM, 0.5 * on);
      }
    }
    // 顶上宝珠
    ctx.fillStyle = `rgba(255,220,160,${0.5 + 0.5 * lit})`; ctx.beginPath(); ctx.arc(x, topY - 26, 8, 0, TAU); ctx.fill(); this.glow(ctx, x, topY - 26, 60, GOLD, lit);
    // 灯轮底下的柳条（结局里书生把它插在土里）
    if (v.willow) { ctx.strokeStyle = '#1a1712'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 120, gY); ctx.quadraticCurveTo(x + 116, gY - 40, x + 126, gY - 70); ctx.stroke(); }
  }
  _crowd(ctx, v, back) {
    const dt = v.dt || 0.016, gY = 560;
    for (const c of this.crowd) {
      if (c.back !== back) continue;
      if (v.crowd === 0) continue;
      c.x += c.v * dt * (v.crowd ?? 1); if (c.x < -100) c.x = 3400; if (c.x > 3400) c.x = -100;
      c.ph += Math.abs(c.v) * dt * 0.12;
      if (Math.abs(c.x - v.camX - this.viewW / 2) > this.viewW) continue;
      const y = back ? gY - 26 : gY + 18;
      const a = back ? 0.75 : 1;
      this.person(ctx, c.x, y, { style: c.style, h: c.h, facing: Math.sign(c.v), walk: c.ph, lantern: c.lantern ? (c.hue < 0.15 ? 'rabbit' : c.hue < 0.3 ? 'lotus' : 'round') : false, color: back ? 'rgba(26,22,34,1)' : 'rgba(9,8,12,1)', alpha: a * (v.crowdA ?? 1), rim: back ? 0 : 1.2 });
    }
  }
  _dancers(ctx, x, gY, v) { // 踏歌：一圈人手拉手，转着走
    const n = 7, R = 120, rot = this.t * 0.25;
    const pts = [];
    for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; pts.push({ a, x: x + Math.cos(a) * R, y: gY + 4 + Math.sin(a) * 18, d: Math.sin(a) }); }
    pts.sort((p, q) => p.d - q.d);
    for (const p of pts) this.person(ctx, p.x, p.y, { style: p.a % 2 > 1 ? 'bun' : 'hat', h: 104 + p.d * 8, facing: Math.cos(p.a + Math.PI / 2) > 0 ? 1 : -1, walk: this.t * 3 + p.a * 3, color: p.d < 0 ? '#16131d' : '#09080c', rim: 1 });
    this.glow(ctx, x, gY - 40, 160, WARM, 0.35);
  }
  _actors(ctx, v, gY) {
    const ppl = [...(v.npcs || [])];
    if (!v.player.hidden) ppl.push({ id: 'player', x: v.player.x, style: 'player', facing: v.player.facing, walk: v.player.walk, alpha: v.player.alpha ?? 1, lantern: v.player.lantern || false });
    ppl.sort((a, b) => (a.z || 0) - (b.z || 0));
    for (const p of ppl) {
      const y = (p.y ?? (v.ground ? v.ground(p.x) : gY)) + (p.style === 'player' ? 6 : 0);
      this.person(ctx, p.x, y, { style: p.style, h: p.h || (p.style === 'player' ? 116 : p.style === 'kang' ? 118 : 120), facing: p.facing || 1, walk: p.walk || 0, pose: p.pose, alpha: p.alpha ?? 1, lantern: p.lantern, lanternLit: p.lanternLit, rim: p.rim ?? 1.6, rimSide: p.rimSide, red: p.red });
    }
  }
  sparkle(ctx, x, y, near) {
    const a = 0.35 + 0.35 * Math.sin(this.t * 2.2 + x) + (near ? 0.3 : 0);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,214,150,${a})`;
    ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 1.6, y - 1.6); ctx.lineTo(x + 6, y); ctx.lineTo(x + 1.6, y + 1.6); ctx.lineTo(x, y + 6); ctx.lineTo(x - 1.6, y + 1.6); ctx.lineTo(x - 6, y); ctx.lineTo(x - 1.6, y - 1.6); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  // ───────────────────────── 室内共用 ─────────────────────────
  _room(ctx, v, wallTop, wallBot, floor) {
    const top = -this.extra * 0.62 - 10, W = this.viewW;
    const g = ctx.createLinearGradient(0, top, 0, 560); g.addColorStop(0, wallTop); g.addColorStop(1, wallBot);
    ctx.fillStyle = g; ctx.fillRect(-20, top, W + 40, 600 - top);
    const fg = ctx.createLinearGradient(0, 560, 0, 760); fg.addColorStop(0, floor); fg.addColorStop(1, '#040304');
    ctx.fillStyle = fg; ctx.fillRect(-20, 556, W + 40, 220);
  }
  _lattice(ctx, x, y, w, h, outsideGlow = 1) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#0d0c14'; ctx.fillRect(x, y, w, h);
    const r = rng(x | 0); for (let i = 0; i < 8; i++) this.glow(ctx, x + r() * w, y + 30 + r() * (h - 40), 14 + r() * 22, WARM, outsideGlow * (0.45 + 0.25 * Math.sin(this.t * 0.8 + i)));
    ctx.restore();
    ctx.strokeStyle = '#21170f'; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h); ctx.lineWidth = 2.2;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x + w * i / 5, y); ctx.lineTo(x + w * i / 5, y + h); ctx.stroke(); }
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x, y + h * i / 6); ctx.lineTo(x + w, y + h * i / 6); ctx.stroke(); }
  }

  // ───────────────────────── 灯坊（阿蘅家） ─────────────────────────
  draw_shop(ctx, v) {
    this._room(ctx, v, '#0b0909', '#1a130e', '#140f0b');
    ctx.save(); ctx.translate(-v.camX, 0);
    // 梁与挂着的灯骨（没糊纸）
    ctx.fillStyle = '#0a0706'; ctx.fillRect(0, 60, 1300, 16);
    const r = rng(9);
    for (let i = 0; i < 14; i++) { const x = 160 + i * 80 + r() * 20, y = 120 + r() * 90; ctx.strokeStyle = 'rgba(10,8,6,.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, 76); ctx.lineTo(x, y - 14); ctx.stroke(); this.lantern(ctx, x, y, 1.3 + r() * 0.5, { kind: 'frame', string: false, lit: 0 }); }
    this._lattice(ctx, 760, 150, 200, 170, 1);
    this.snowfall(ctx, v.camX, 0.15);
    // 竹篾堆
    ctx.strokeStyle = 'rgba(170,140,90,.35)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 30; i++) { const x = 270 + r() * 120; ctx.beginPath(); ctx.moveTo(x, 560); ctx.lineTo(x + 30 + r() * 30, 430 + r() * 30); ctx.stroke(); }
    // 墙上空着的铜钩 + 地上几片红纸
    ctx.strokeStyle = '#6e5a3a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(560, 210); ctx.lineTo(560, 236); ctx.arc(553, 236, 7, 0, Math.PI); ctx.stroke();
    if (!v.lotusHome) for (let i = 0; i < 5; i++) { ctx.fillStyle = rgb(VERM, 0.75); ctx.save(); ctx.translate(530 + i * 14 + Math.sin(i) * 6, 552 - (i % 2) * 3); ctx.rotate(i * 1.3); ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    else this.lantern(ctx, 553, 262, 1.6, { kind: 'lotus', string: 20, lit: 1, glow: 110 });
    // 工作台 + 油灯
    const lampX = 980, lampY = 420;
    this.glow(ctx, lampX, lampY, 330, [255, 176, 96], 0.6 * this.flick(3));
    ctx.fillStyle = '#1d140d'; ctx.fillRect(900, 436, 300, 14); ctx.fillRect(920, 450, 10, 110); ctx.fillRect(1170, 450, 10, 110);
    ctx.fillStyle = '#e7dcc6'; ctx.save(); ctx.translate(1060, 433); ctx.rotate(-0.06); ctx.fillRect(-46, -4, 92, 5); ctx.restore();
    ctx.fillStyle = 'rgba(80,40,30,.5)'; ctx.fillRect(1035, 428, 30, 2);
    ctx.fillStyle = '#2a1d12'; ctx.beginPath(); ctx.ellipse(lampX, lampY + 14, 12, 4, 0, 0, TAU); ctx.fill(); ctx.fillRect(lampX - 2, lampY + 2, 4, 12);
    ctx.fillStyle = `rgba(255,220,150,${0.9 * this.flick(3)})`; ctx.beginPath(); ctx.ellipse(lampX, lampY - 2, 3, 6, 0, 0, TAU); ctx.fill();
    // 正在糊的兔子灯
    if (!v.rabbitDone) this.lantern(ctx, 1130, 420, 1.2, { kind: 'frame', string: false, lit: 0 });
    // 门（左侧，通往巷子）
    ctx.fillStyle = '#050404'; ctx.fillRect(40, 300, 110, 260); ctx.strokeStyle = '#2a1d12'; ctx.lineWidth = 4; ctx.strokeRect(40, 300, 110, 260);
    this._actors(ctx, v, 560);
    for (const sp of v.sparks || []) this.sparkle(ctx, sp.x, sp.y, sp.near);
    ctx.restore();
  }

  // ───────────────────────── 西市胡人酒肆 ─────────────────────────
  draw_market(ctx, v) {
    this._room(ctx, v, '#120908', '#2a140e', '#1c0e0a');
    ctx.save(); ctx.translate(-v.camX, 0);
    // 墙上的毯子（几何纹）
    ctx.fillStyle = 'rgba(110,36,26,.6)'; ctx.fillRect(250, 150, 320, 220);
    ctx.strokeStyle = 'rgba(214,160,90,.35)'; ctx.lineWidth = 2; ctx.strokeRect(262, 162, 296, 196);
    for (let i = 0; i < 5; i++) { const cx = 300 + i * 56, cy = 260; ctx.beginPath(); ctx.moveTo(cx, cy - 40); ctx.lineTo(cx + 22, cy); ctx.lineTo(cx, cy + 40); ctx.lineTo(cx - 22, cy); ctx.closePath(); ctx.stroke(); }
    // 琵琶
    ctx.save(); ctx.translate(180, 260); ctx.rotate(-0.3); ctx.fillStyle = '#2a170d'; ctx.beginPath(); ctx.ellipse(0, 40, 30, 46, 0, 0, TAU); ctx.fill(); ctx.fillRect(-5, -60, 10, 70); ctx.fillRect(-10, -72, 20, 14);
    ctx.strokeStyle = 'rgba(220,200,160,.4)'; ctx.lineWidth = 0.7; for (let i = -1; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 3, -60); ctx.lineTo(i * 3 + (i === 2 ? 6 : 0), 70); ctx.stroke(); } ctx.restore();
    // 酒瓮
    for (let i = 0; i < 4; i++) { const x = 380 + i * 52, y = 560; ctx.fillStyle = i % 2 ? '#2b1710' : '#24130d'; ctx.beginPath(); ctx.moveTo(x - 12, y - 92); ctx.quadraticCurveTo(x - 34, y - 60, x - 16, y); ctx.lineTo(x + 16, y); ctx.quadraticCurveTo(x + 34, y - 60, x + 12, y - 92); ctx.fill(); ctx.fillStyle = rgb(VERM, 0.6); ctx.fillRect(x - 10, y - 66, 20, 16); }
    // 矮桌与灯
    this.glow(ctx, 700, 440, 360, [255, 150, 80], 0.55 * this.flick(5));
    ctx.fillStyle = '#1a0d08'; ctx.fillRect(600, 500, 200, 12); ctx.fillRect(612, 512, 8, 48); ctx.fillRect(780, 512, 8, 48);
    ctx.fillStyle = '#c89a52'; ctx.beginPath(); ctx.moveTo(730, 500); ctx.lineTo(744, 500); ctx.lineTo(741, 486); ctx.lineTo(733, 486); ctx.fill();
    ctx.fillStyle = '#3a2412'; ctx.beginPath(); ctx.ellipse(760, 496, 14, 8, 0, 0, TAU); ctx.fill();
    this.lantern(ctx, 640, 480, 0.9, { kind: 'round', string: false, glow: 120, color: [230, 150, 60] });
    // 门洞（右侧），门口挂着那盏莲花灯
    ctx.fillStyle = '#07060a'; ctx.fillRect(1180, 260, 190, 300);
    ctx.save(); ctx.beginPath(); ctx.rect(1180, 260, 190, 300); ctx.clip();
    const sg = ctx.createLinearGradient(0, 260, 0, 560); sg.addColorStop(0, '#0e0c16'); sg.addColorStop(1, '#17121a'); ctx.fillStyle = sg; ctx.fillRect(1180, 260, 190, 300);
    for (let i = 0; i < 4; i++) this.glow(ctx, 1200 + i * 50, 360 + (i % 2) * 40, 26, WARM, 0.5);
    this.snowfall(ctx, v.camX, 0.4);
    ctx.restore();
    ctx.strokeStyle = '#3a2214'; ctx.lineWidth = 8; ctx.strokeRect(1180, 260, 190, 300);
    ctx.strokeStyle = '#6e5a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(1040, 240); ctx.lineTo(1040, 262); ctx.stroke();
    if (!v.lotusGone) this.lantern(ctx, 1040, 300, 1.8, { kind: 'lotus', string: 40, lit: v.lotusLit ? 1 : 0, glow: 100 });
    this._actors(ctx, v, 560);
    for (const sp of v.sparks || []) this.sparkle(ctx, sp.x, sp.y, sp.near);
    ctx.restore();
  }
}
