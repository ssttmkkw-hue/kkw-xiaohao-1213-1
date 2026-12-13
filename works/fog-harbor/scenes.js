// Procedural painter for 雾港来信. Art direction: night picture-book silhouettes,
// blue-grey fog, amber lamplight, and one saturated colour — red — reserved for her
// (the umbrella, the key's string, the raincoat). Everything is drawn in design units
// (720 high) and scaled; no bitmaps are loaded.

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// palettes: night (0) → dawn (1)
const PAL = {
  night: { skyTop: [6, 11, 19], skyMid: [17, 29, 43], horizon: [44, 58, 74], sea: [12, 20, 30], far: [24, 34, 48], mid: [15, 23, 33], near: [8, 12, 18], ground: [12, 17, 24], fog: [128, 146, 166] },
  dawn: { skyTop: [70, 92, 128], skyMid: [176, 160, 170], horizon: [236, 196, 170], sea: [96, 116, 140], far: [96, 106, 126], mid: [62, 70, 88], near: [34, 38, 50], ground: [58, 62, 74], fog: [230, 220, 214] },
};
export const DESIGN_H = 720;

export class Painter {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.t = 0; this.tone = 0; this.fogDensity = 0.5; this.beam = 0; this.rain = 0.35;
    this.fogSprites = this._makeFogSprites();
    this.motes = Array.from({ length: 60 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.9, s: Math.random() }));
    this.drops = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), l: 0.5 + Math.random() }));
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1.75 : 2);
    const w = this.cv.clientWidth || window.innerWidth, h = this.cv.clientHeight || window.innerHeight;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.dpr = dpr; this.W = w; this.H = h;
    // On portrait phones show a bit more height of the world (scale by height but cap width loss)
    this.s = Math.max(h / DESIGN_H, Math.min(1, w / 900) * 0.75);
    this.viewW = w / this.s; // visible width in design units
  }
  pal() { const P = {}; for (const k in PAL.night) P[k] = mix(PAL.night[k], PAL.dawn[k], this.tone); return P; }
  _makeFogSprites() {
    const out = [];
    for (let k = 0; k < 3; k++) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
      const r = rng(17 + k * 31);
      for (let i = 0; i < 26; i++) {
        const x = 30 + r() * 196, y = 40 + r() * 50, rad = 18 + r() * 40;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
      }
      out.push(c);
    }
    return out;
  }

  // ───────────────────────── frame ─────────────────────────
  // view: {scene, camX, zoom, focusX, player:{x, facing, walk, lantern}, npcs:[...], spots:[...], world}
  frame(dt, view) {
    this.t += dt;
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    const z = view.zoom || 1;
    ctx.save();
    // zoom about screen point of focus
    const fx = this.W / 2, fy = this.H * 0.62;
    ctx.translate(fx, fy); ctx.scale(z, z); ctx.translate(-fx, -fy);
    ctx.scale(this.s, this.s);
    // vertical framing: keep ground near 78% on portrait, 76% on landscape
    const extra = (this.H / this.s - DESIGN_H);
    ctx.translate(0, extra * 0.62);
    this.extra = extra;
    const fn = this['draw_' + view.scene];
    if (fn) fn.call(this, ctx, view);
    ctx.restore();
    this._post(ctx, view);
  }

  _post(ctx, view) {
    // vignette
    const g = ctx.createRadialGradient(this.W / 2, this.H * 0.55, Math.min(this.W, this.H) * 0.3, this.W / 2, this.H * 0.55, Math.max(this.W, this.H) * 0.8);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.55 - this.tone * 0.3})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, this.W, this.H);
    // film grain-ish motes are drawn in world; subtle noise overlay is CSS
  }

  // ───────────────────────── helpers ─────────────────────────
  sx(x, cam, p = 1) { return x - cam * p; }
  glow(ctx, x, y, r, color, a = 1) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgb(color, 0.55 * a)); g.addColorStop(0.35, rgb(color, 0.16 * a)); g.addColorStop(1, rgb(color, 0));
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  reflection(ctx, x, y, w, h, color, a = 1) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, rgb(color, 0.32 * a)); g.addColorStop(1, rgb(color, 0));
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g;
    const wob = Math.sin(this.t * 2 + x) * 2;
    ctx.fillRect(x - w / 2 + wob, y, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  fogBand(ctx, y, h, cam, p, alpha, speed, seed = 0) {
    const P = this.pal(); const vw = this.viewW + 600;
    ctx.globalAlpha = alpha * (0.55 + this.fogDensity * 0.7);
    const spr = this.fogSprites[seed % 3]; const tile = 520;
    const off = ((cam * p + this.t * speed * 12 + seed * 137) % tile + tile) % tile;
    for (let x = -off - 300; x < vw; x += tile) {
      ctx.drawImage(spr, x, y, tile * 1.4, h);
    }
    ctx.globalAlpha = 1;
    // tint
    ctx.fillStyle = rgb(P.fog, 0.05 * alpha * (0.5 + this.fogDensity));
    ctx.fillRect(-50, y + h * 0.3, vw + 100, h * 0.5);
  }
  sky(ctx, horizonY, cam) {
    const P = this.pal(); const top = -this.extra * 0.62 - 10;
    const g = ctx.createLinearGradient(0, top, 0, horizonY);
    g.addColorStop(0, rgb(P.skyTop)); g.addColorStop(0.6, rgb(P.skyMid)); g.addColorStop(1, rgb(P.horizon));
    ctx.fillStyle = g; ctx.fillRect(-10, top, this.viewW + 20, horizonY - top + 2);
    // moon behind fog (night) / sun glow (dawn)
    const mx = this.viewW * 0.72 - cam * 0.02, my = 130;
    if (this.tone < 0.6) {
      ctx.globalAlpha = 1 - this.tone * 1.6;
      this.glow(ctx, mx, my, 220, [150, 170, 200], 0.7);
      ctx.fillStyle = 'rgba(214,222,230,0.55)'; ctx.beginPath(); ctx.arc(mx, my, 22, 0, TAU); ctx.fill(); this.glow(ctx, mx, my, 60, [200, 210, 225], 0.5);
      ctx.globalAlpha = 1;
      // a few stars through gaps in fog
      const r = rng(5);
      for (let i = 0; i < 40; i++) { const x = r() * this.viewW, y = top + r() * 260; const tw = 0.3 + 0.3 * Math.sin(this.t * (1 + r() * 2) + i); ctx.fillStyle = `rgba(220,230,255,${tw * 0.35 * (1 - this.fogDensity * 0.6) * (1 - this.tone)})`; ctx.fillRect(x, y, 1.2, 1.2); }
    }
    if (this.tone > 0.2) this.glow(ctx, this.viewW * 0.3 - cam * 0.03, horizonY - 10, 420, [255, 200, 150], this.tone * 0.9);
  }
  sea(ctx, y0, y1, cam, p = 0.3) {
    const P = this.pal();
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgb(mix(P.horizon, P.sea, 0.6))); g.addColorStop(1, rgb(P.sea));
    ctx.fillStyle = g; ctx.fillRect(-10, y0, this.viewW + 20, y1 - y0);
    // moonlight / glints
    const r = rng(9); ctx.strokeStyle = rgb(mix([150, 170, 200], [255, 220, 190], this.tone), 0.25); ctx.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const yy = y0 + Math.pow(r(), 1.6) * (y1 - y0); const depth = (yy - y0) / (y1 - y0);
      const x = ((r() * 2400 - cam * p * (0.3 + depth)) % 2400 + 2400) % 2400 - 200;
      const len = 6 + depth * 30 * r(); const a = 0.2 + 0.6 * Math.max(0, Math.sin(this.t * (0.6 + r()) + i));
      ctx.globalAlpha = a * (0.4 + depth * 0.6); ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + len, yy); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  drops_(ctx, cam) {
    if (this.rain <= 0) return;
    ctx.strokeStyle = 'rgba(180,200,220,0.16)'; ctx.lineWidth = 1;
    const top = -this.extra * 0.62;
    ctx.beginPath();
    for (const d of this.drops) {
      d.y += 0.012 * d.l; if (d.y > 1) { d.y = 0; d.x = Math.random(); }
      const x = d.x * (this.viewW + 100) - 50, y = top + d.y * (DESIGN_H + this.extra);
      ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 12 * d.l);
    }
    ctx.globalAlpha = this.rain; ctx.stroke(); ctx.globalAlpha = 1;
  }
  motes_(ctx, cam, warm = false) {
    for (const m of this.motes) {
      m.x += 0.00012 * m.z; m.y += Math.sin(this.t * 0.5 + m.s * 10) * 0.00015;
      const x = ((m.x * 3000 - cam * m.z) % (this.viewW + 100) + this.viewW + 100) % (this.viewW + 100) - 50;
      const y = 80 + m.y * 560;
      ctx.fillStyle = warm ? `rgba(255,210,150,${0.25 * m.z})` : `rgba(200,215,235,${0.18 * m.z})`;
      ctx.beginPath(); ctx.arc(x, y, 0.8 + m.z, 0, TAU); ctx.fill();
    }
  }
  sparkle(ctx, x, y, k = 0, strong = false) {
    const a = 0.45 + 0.35 * Math.sin(this.t * 2.4 + k);
    this.glow(ctx, x, y, strong ? 34 : 22, [255, 210, 140], a * (strong ? 1.2 : 0.8));
    ctx.fillStyle = `rgba(255,236,200,${a})`; ctx.beginPath(); ctx.arc(x, y, strong ? 2.4 : 1.6, 0, TAU); ctx.fill();
  }

  // ───────────────────────── people ─────────────────────────
  // style: player|zhou|lin|che|wei ; pose: stand|walk|sit
  person(ctx, x, y, o = {}) {
    const h = o.h || 118, f = o.facing || 1, ph = o.walk || 0, col = o.color || '#05080c';
    ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const sit = o.pose === 'sit'; const bend = o.style === 'lin' ? 0.12 : o.style === 'zhou' ? 0.08 : 0;
    const legH = sit ? h * 0.2 : h * 0.45, torso = h * 0.36, headR = h * 0.075;
    const hipY = -legH, shY = hipY - torso;
    // legs
    ctx.lineWidth = h * 0.07;
    if (sit) { ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(h * 0.22, hipY); ctx.lineTo(h * 0.24, 0); ctx.stroke(); }
    else {
      const sw = Math.sin(ph) * 0.42;
      for (const s of [1, -1]) { const a = sw * s; ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(Math.sin(a) * legH * 0.5, hipY + legH * 0.5); ctx.lineTo(Math.sin(a * 0.6) * legH * 0.6 + (a > 0 ? 3 : -1), 0); ctx.stroke(); }
    }
    // coat / body
    ctx.save(); ctx.rotate(bend);
    ctx.beginPath();
    const coatW = o.style === 'che' ? h * 0.15 : h * 0.19;
    const hem = o.style === 'player' || o.style === 'wei' ? hipY + legH * 0.55 : hipY + legH * 0.18;
    ctx.moveTo(-coatW * 0.55, shY + 4); ctx.quadraticCurveTo(-coatW * 0.8, (shY + hem) / 2, -coatW * 0.95, hem);
    ctx.lineTo(coatW * 0.95, hem); ctx.quadraticCurveTo(coatW * 0.8, (shY + hem) / 2, coatW * 0.55, shY + 4); ctx.closePath();
    if (o.style === 'wei') ctx.fillStyle = o.red || 'rgba(140,34,30,0.9)';
    if (o.style === 'lin') { ctx.moveTo(-coatW * 1.0, shY + 10); ctx.lineTo(coatW * 1.0, shY + 10); ctx.lineTo(0, shY + torso * 0.6); }
    ctx.fill();
    ctx.fillStyle = col;
    // arms
    ctx.lineWidth = h * 0.055;
    const armSw = sit ? 0.6 : Math.sin(ph + Math.PI) * 0.35;
    ctx.beginPath(); ctx.moveTo(-coatW * 0.4, shY + 6); ctx.lineTo(-coatW * 0.5 + Math.sin(armSw) * 14, shY + torso * 0.85); ctx.stroke();
    const handX = o.lantern ? coatW * 0.75 : coatW * 0.5 - Math.sin(armSw) * 14, handY = o.lantern ? shY + torso * 0.95 : shY + torso * 0.85;
    ctx.beginPath(); ctx.moveTo(coatW * 0.4, shY + 6); ctx.lineTo(sit ? coatW * 1.1 : handX, sit ? shY + torso * 0.7 : handY); ctx.stroke();
    // head
    const hy = shY - headR * 1.05;
    if (o.style === 'wei') { ctx.fillStyle = o.red || 'rgba(140,34,30,0.9)'; ctx.beginPath(); ctx.arc(0, hy, headR * 1.35, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.fillStyle = col; }
    ctx.beginPath(); ctx.arc(0, hy, headR, 0, TAU); ctx.fill();
    if (o.style === 'lin') { ctx.beginPath(); ctx.arc(-headR * 0.7, hy - headR * 0.5, headR * 0.55, 0, TAU); ctx.fill(); }
    if (o.style === 'zhou') { ctx.beginPath(); ctx.ellipse(0, hy - headR * 0.6, headR * 1.15, headR * 0.5, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(-headR * 1.1, hy - headR * 0.65, headR * 2.6, headR * 0.3); }
    if (o.style === 'che') { ctx.fillRect(-headR * 1.0, hy - headR * 1.05, headR * 2, headR * 0.6); ctx.fillRect(0, hy - headR * 0.55, headR * 1.6, headR * 0.22); }
    if (o.style === 'player') { // brimmed hat + satchel strap
      ctx.beginPath(); ctx.ellipse(0, hy - headR * 0.55, headR * 1.7, headR * 0.28, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, hy - headR * 0.9, headR * 0.9, headR * 0.6, 0, Math.PI, TAU); ctx.fill();
      ctx.fillRect(-coatW * 0.95, hipY - 8, coatW * 0.55, 16);
    }
    ctx.restore();
    // rim light (warm) on the side facing the light source
    if (o.rim) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,190,120,${Math.min(0.7, 0.22 * o.rim)})`; ctx.lineWidth = 1.5 + o.rim * 0.4;
      ctx.beginPath(); ctx.moveTo(coatW * 0.55 * 1.0, shY + 4); ctx.quadraticCurveTo(coatW * 0.8, (shY + hipY) / 2, coatW * 0.95, hipY + legH * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, hy, headR, -1.2, 0.9); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    // lantern (drawn unscaled so light is symmetric)
    if (o.lantern) {
      const lx = x + f * h * 0.15, ly = y - legH - torso * 0.0 + torso * 0.95 - h * 0.36 + h * 0.36;
      const ly2 = y - h * 0.45 + h * 0.02;
      const fl = 0.9 + 0.1 * Math.sin(this.t * 13) * Math.sin(this.t * 7.3);
      this.glow(ctx, lx, ly2 + 10, 120 * fl, [255, 180, 100], 0.9);
      ctx.fillStyle = '#ffd9a0'; ctx.fillRect(lx - 4, ly2 + 2, 8, 12);
      ctx.fillStyle = col; ctx.fillRect(lx - 5, ly2, 10, 3); ctx.fillRect(lx - 5, ly2 + 13, 10, 2);
      // light pool on ground
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(lx, y + 2, 0, lx, y + 2, 90);
      g.addColorStop(0, 'rgba(255,170,90,0.20)'); g.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(lx, y + 2, 90, 16, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  cat(ctx, x, y, f = 1, t = 0) {
    ctx.save(); ctx.translate(x, y); ctx.scale(f, 1); ctx.fillStyle = '#04060a';
    ctx.beginPath(); ctx.ellipse(0, -9, 13, 8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -18, 6.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(7, -22); ctx.lineTo(8, -29); ctx.lineTo(11, -23); ctx.moveTo(12, -23); ctx.lineTo(16, -29); ctx.lineTo(16, -21); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#04060a'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -9); ctx.quadraticCurveTo(-24, -14 + Math.sin(this.t * 2) * 4, -20, -28 + Math.sin(this.t * 1.3) * 3); ctx.stroke();
    ctx.fillRect(-9, -4, 3, 4); ctx.fillRect(6, -4, 3, 4);
    const blink = Math.sin(this.t * 0.7) > 0.97 ? 0 : 1;
    ctx.fillStyle = `rgba(190,230,140,${0.9 * blink})`; ctx.fillRect(12.5, -19.5, 2, 1.5);
    ctx.restore();
  }

  // ───────────────────────── STREET ─────────────────────────
  groundAt(x) { if (x < 2150) return 560; if (x < 2520) return lerp(560, 478, (x - 2150) / 370); return 478; }

  draw_street(ctx, v) {
    const cam = v.camX, P = this.pal(), vw = this.viewW;
    const HZ = 455;
    this.sky(ctx, HZ, cam);
    // far headland with the lighthouse across the bay (p=0.12)
    const fp = 0.12, lhX = 575 - cam * fp;
    ctx.fillStyle = rgb(P.far);
    ctx.beginPath(); ctx.moveTo(lhX - 520, HZ); ctx.quadraticCurveTo(lhX - 200, HZ - 40, lhX - 40, HZ - 52); ctx.lineTo(lhX + 260, HZ - 46); ctx.quadraticCurveTo(lhX + 520, HZ - 20, lhX + 760, HZ); ctx.closePath(); ctx.fill();
    ctx.fillRect(lhX - 9, HZ - 132, 18, 82); ctx.beginPath(); ctx.moveTo(lhX - 12, HZ - 50); ctx.lineTo(lhX - 8, HZ - 132); ctx.lineTo(lhX + 8, HZ - 132); ctx.lineTo(lhX + 12, HZ - 50); ctx.fill();
    ctx.fillRect(lhX - 13, HZ - 140, 26, 8); ctx.fillRect(lhX - 7, HZ - 152, 14, 12);
    this._beam(ctx, lhX, HZ - 146, 0.55);
    // sea band (visible everywhere, behind town)
    this.sea(ctx, HZ, 600, cam);
    this.fogBand(ctx, HZ - 70, 120, cam, 0.15, 0.7, 0.6, 0);
    // mid roofs (p=0.55)
    const mp = 0.55, r = rng(3);
    ctx.fillStyle = rgb(P.mid);
    for (let i = 0; i < 26; i++) {
      const bx = 520 + i * 92 + r() * 30 - cam * mp, bw = 70 + r() * 50, bh = 50 + r() * 70;
      if (bx > vw + 100 || bx + bw < -100) { r(); r(); continue; }
      const by = 520 - bh;
      ctx.fillRect(bx, by, bw, bh + 60);
      ctx.beginPath(); ctx.moveTo(bx - 6, by); ctx.lineTo(bx + bw / 2, by - 24 - r() * 12); ctx.lineTo(bx + bw + 6, by); ctx.fill();
      if (r() < 0.45) { const wx = bx + 12 + r() * (bw - 30), wy = by + 14 + r() * 30; ctx.fillStyle = `rgba(255,190,110,${0.55 * (1 - this.tone)})`; ctx.fillRect(wx, wy, 7, 9); this.glow(ctx, wx + 3, wy + 4, 18, [255, 180, 100], 0.4 * (1 - this.tone)); ctx.fillStyle = rgb(P.mid); }
      if (r() < 0.4) ctx.fillRect(bx + bw * 0.7, by - 28, 8, 22);
    }
    this.fogBand(ctx, 440, 130, cam, 0.4, 0.9, 0.9, 1);
    // ── near street (p=1) ──
    const X = (x) => x - cam;
    // ground
    ctx.fillStyle = rgb(P.ground);
    ctx.beginPath(); ctx.moveTo(X(620), 560); ctx.lineTo(X(2150), 560); ctx.lineTo(X(2520), 478); ctx.lineTo(X(3600), 478); ctx.lineTo(X(3600), 800); ctx.lineTo(X(620), 800); ctx.fill();
    // cobble hints
    ctx.strokeStyle = 'rgba(120,140,160,0.07)'; ctx.lineWidth = 1;
    for (let gx = Math.max(620, cam - 40); gx < Math.min(2150, cam + vw + 40); gx += 26) { ctx.beginPath(); ctx.moveTo(X(gx), 566 + (gx % 3) * 6); ctx.lineTo(X(gx + 14), 566 + (gx % 3) * 6); ctx.stroke(); }
    // pier (wood over water)
    ctx.fillStyle = rgb(mix(P.near, P.ground, 0.4));
    ctx.fillRect(X(-200), 560, 830, 10);
    for (let px = -180; px < 620; px += 70) { ctx.fillRect(X(px), 570, 9, 120); }
    ctx.fillStyle = rgb(P.sea); ctx.fillRect(X(-200), 590, 820, 200);
    // ferry (only before it leaves / at dawn)
    if (v.ferry != null) this._ferry(ctx, X(v.ferry), 600);
    // bell frame
    ctx.fillStyle = rgb(P.near);
    ctx.fillRect(X(110), 420, 8, 140); ctx.fillRect(X(186), 420, 8, 140); ctx.fillRect(X(100), 414, 104, 9);
    ctx.beginPath(); ctx.moveTo(X(130), 425); ctx.quadraticCurveTo(X(128), 468, X(122), 478); ctx.lineTo(X(182), 478); ctx.quadraticCurveTo(X(176), 468, X(174), 425); ctx.closePath();
    ctx.fillStyle = rgb(mix([40, 52, 46], P.near, 0.3)); ctx.fill();
    ctx.strokeStyle = 'rgba(120,160,140,0.2)'; ctx.lineWidth = 1; ctx.stroke();
    if (!v.clapperGone) { ctx.fillStyle = rgb(P.near); const sw = Math.sin(this.t * 0.8) * 3; ctx.beginPath(); ctx.arc(X(152) + sw, 486, 5, 0, TAU); ctx.fill(); ctx.fillRect(X(151) + sw / 2, 470, 2, 14); }
    // rope from bell
    ctx.strokeStyle = 'rgba(90,80,60,0.6)'; ctx.beginPath(); ctx.moveTo(X(152), 480); ctx.quadraticCurveTo(X(200), 530, X(250), 556); ctx.stroke();
    // pier lamp
    this._lamp(ctx, X(380), 560, 150, 1);
    // crates
    ctx.fillStyle = rgb(P.near); ctx.fillRect(X(300), 532, 42, 28); ctx.fillRect(X(560), 540, 30, 20);
    // net heap
    ctx.beginPath(); ctx.ellipse(X(450), 558, 40, 8, 0, Math.PI, TAU); ctx.fill();

    // inn (720..1120)
    this._building(ctx, X(700), 560, 430, 250, { roof: 'slope', sign: v.lang === 'en' ? 'TIDESOUND' : '潮声旅馆', door: X(905), warm: 1, windows: [[60, 70], [150, 70], [280, 70], [360, 70], [60, 160], [360, 160]] });
    // houses between
    this._building(ctx, X(1150), 560, 150, 170, { roof: 'slope', windows: [[50, 60]], warm: 0.4 });
    this._building(ctx, X(1310), 560, 170, 200, { roof: 'flat', windows: [[30, 50], [110, 50]], warm: 0.0 });
    this._lamp(ctx, X(1260), 560, 165, 1);
    // post office (1520..1900)
    this._building(ctx, X(1520), 560, 380, 210, { roof: 'flat', sign: v.lang === 'en' ? 'POST' : '邮 局', signGreen: true, door: X(1705), cold: 1, windows: [[50, 80], [270, 80]] });
    // paper boats in post window
    ctx.fillStyle = 'rgba(230,230,220,0.5)'; for (let i = 0; i < 4; i++) { const bx = X(1575 + i * 16), by = 560 - 210 + 128; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 12, by); ctx.lineTo(bx + 9, by + 5); ctx.lineTo(bx + 3, by + 5); ctx.fill(); }
    this._building(ctx, X(1930), 560, 200, 180, { roof: 'slope', windows: [[60, 60]], warm: 0.3 });
    // stairs up to the headland
    ctx.fillStyle = rgb(mix(P.near, P.ground, 0.5));
    for (let i = 0; i < 14; i++) { const sx = 2150 + i * 26.4; ctx.fillRect(X(sx), this.groundAt(sx) - 2, 27, 6); }
    ctx.strokeStyle = rgb(P.near); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(2150), 520); ctx.lineTo(X(2520), 438); ctx.stroke();
    for (let i = 0; i <= 7; i++) { const sx = 2150 + i * 53; ctx.beginPath(); ctx.moveTo(X(sx), this.groundAt(sx) - 40); ctx.lineTo(X(sx), this.groundAt(sx)); ctx.stroke(); }
    // signpost
    ctx.fillStyle = rgb(P.near); ctx.fillRect(X(2120), 470, 5, 90); ctx.fillRect(X(2085), 470, 75, 24);
    ctx.fillStyle = 'rgba(190,200,210,0.55)'; ctx.font = `${v.lang === 'en' ? 11 : 13}px ${this.font}`; ctx.textAlign = 'center';
    ctx.fillText(v.lang === 'en' ? 'LIGHTHOUSE RD' : '灯塔路', X(2122), 487);
    // headland houses
    this._building(ctx, X(2600), 478, 150, 130, { roof: 'slope', windows: [[50, 50]], warm: 0 });
    this._building(ctx, X(2770), 478, 130, 115, { roof: 'slope', windows: [[40, 45]], warm: 0 });
    // the lighthouse (near)
    this._tower(ctx, X(3160), 478, v);
    // flagstone + no.7 door
    ctx.fillStyle = v.flagLifted ? 'rgba(20,24,30,1)' : 'rgba(110,120,130,0.22)'; ctx.fillRect(X(2945), 478, 40, 4);
    // grass on headland
    ctx.strokeStyle = rgb(P.near); ctx.lineWidth = 1.2;
    const gr = rng(11); for (let i = 0; i < 80; i++) { const gx = 2520 + gr() * 1000; if (X(gx) < -20 || X(gx) > vw + 20) { gr(); continue; } const hh = 6 + gr() * 14; ctx.beginPath(); ctx.moveTo(X(gx), 478); ctx.quadraticCurveTo(X(gx) + 3, 478 - hh * 0.6, X(gx) + Math.sin(this.t + gx) * 3 + 2, 478 - hh); ctx.stroke(); }

    // NPCs, cat, player
    this._actors(ctx, v, X);
    // wet ground sheen + lamp reflections
    for (const lx of [380, 1260]) this.reflection(ctx, X(lx + 26), 562, 20, 90, [255, 190, 110], 1 - this.tone);
    this.reflection(ctx, X(905), 562, 36, 70, [255, 170, 90], 0.8 * (1 - this.tone));
    this.reflection(ctx, X(1705), 562, 30, 60, [200, 230, 220], 0.6 * (1 - this.tone));
    // foreground (p=1.3)
    const FX = (x) => x - cam * 1.3;
    ctx.fillStyle = '#020407';
    for (const fx of [240, 980, 1640, 2330, 2900]) { const sx = FX(fx); if (sx < -80 || sx > vw + 80) continue; ctx.fillRect(sx, 600, 16, 200); ctx.beginPath(); ctx.ellipse(sx + 8, 600, 14, 5, 0, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = 'rgba(2,4,7,0.9)'; ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const a = FX([240, 980, 1640, 2330][i]) + 8, b = FX([980, 1640, 2330, 2900][i]) + 8; if (b < -100 || a > vw + 100) continue; ctx.moveTo(a, 612); ctx.quadraticCurveTo((a + b) / 2, 660, b, 612); }
    ctx.stroke();
    this.fogBand(ctx, 470, 170, cam, 1.1, 0.5, 1.4, 2);
    this.drops_(ctx, cam);
    this.motes_(ctx, cam);
    // ground darkness gradient bottom
    const g = ctx.createLinearGradient(0, 600, 0, 760); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.7)');
    ctx.fillStyle = g; ctx.fillRect(-10, 600, vw + 20, 300);
  }
  _ferry(ctx, x, y) {
    ctx.fillStyle = '#05080d';
    ctx.beginPath(); ctx.moveTo(x - 160, y - 30); ctx.lineTo(x + 120, y - 30); ctx.lineTo(x + 100, y); ctx.lineTo(x - 140, y); ctx.fill();
    ctx.fillRect(x - 90, y - 70, 120, 40); ctx.fillRect(x - 40, y - 100, 12, 30);
    ctx.fillStyle = 'rgba(255,200,130,0.7)'; ctx.fillRect(x - 76, y - 60, 14, 10); ctx.fillRect(x - 50, y - 60, 14, 10);
    this.glow(ctx, x - 60, y - 55, 60, [255, 180, 100], 0.6);
  }
  _lamp(ctx, x, ground, h, on = 1) {
    const P = this.pal(); ctx.fillStyle = rgb(P.near);
    ctx.fillRect(x - 3, ground - h, 6, h); ctx.fillRect(x - 3, ground - h, 30, 4);
    ctx.beginPath(); ctx.moveTo(x + 18, ground - h + 4); ctx.lineTo(x + 34, ground - h + 4); ctx.lineTo(x + 30, ground - h + 20); ctx.lineTo(x + 22, ground - h + 20); ctx.fill();
    const a = on * (1 - this.tone) * (0.92 + 0.08 * Math.sin(this.t * 9 + x));
    if (a > 0.02) {
      ctx.fillStyle = `rgba(255,214,150,${a})`; ctx.fillRect(x + 22, ground - h + 8, 8, 10);
      this.glow(ctx, x + 26, ground - h + 14, 150, [255, 180, 100], a);
      // light cone through fog
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, ground - h + 14, 0, ground);
      g.addColorStop(0, `rgba(255,190,120,${0.10 * a})`); g.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + 22, ground - h + 18); ctx.lineTo(x + 30, ground - h + 18); ctx.lineTo(x + 90, ground); ctx.lineTo(x - 38, ground); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  _building(ctx, x, ground, w, h, o) {
    const P = this.pal(); const top = ground - h;
    ctx.fillStyle = rgb(mix(P.near, P.mid, 0.25));
    ctx.fillRect(x, top, w, h);
    if (o.roof === 'slope') { ctx.beginPath(); ctx.moveTo(x - 16, top + 2); ctx.lineTo(x + w * 0.5, top - 64); ctx.lineTo(x + w + 16, top + 2); ctx.fill(); ctx.fillRect(x + w * 0.75, top - 70, 14, 40); }
    else { ctx.fillRect(x - 8, top - 8, w + 16, 10); }
    // eaves line
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, top, w, 6);
    const warm = (o.warm ?? 0) * (1 - this.tone * 0.8);
    for (const [wx, wy] of o.windows || []) {
      const lit = o.cold ? 1 : warm;
      const c = o.cold ? [200, 225, 215] : [255, 190, 110];
      ctx.fillStyle = lit > 0.05 ? rgb(c, 0.75 * lit) : 'rgba(30,40,52,1)';
      ctx.fillRect(x + wx, top + wy, 34, 44);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + wx + 16, top + wy, 2, 44); ctx.fillRect(x + wx, top + wy + 20, 34, 2);
      if (lit > 0.05) this.glow(ctx, x + wx + 17, top + wy + 22, 60, c, 0.5 * lit);
    }
    if (o.door) {
      const dx = o.door, dw = 46, dh = 78; const c = o.cold ? [200, 225, 215] : [255, 175, 95];
      ctx.fillStyle = rgb(c, 0.8 * (1 - this.tone * 0.6)); ctx.fillRect(dx - dw / 2, ground - dh, dw, dh);
      ctx.fillStyle = 'rgba(10,8,6,0.55)'; ctx.fillRect(dx - dw / 2 + 4, ground - dh + 4, dw / 2 - 6, dh - 4);
      this.glow(ctx, dx, ground - dh / 2, 90, c, 0.7 * (1 - this.tone * 0.6));
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(dx - dw / 2 - 6, ground - dh - 8, dw + 12, 8);
    }
    if (o.sign) {
      const vertical = /[一-鿿]/.test(o.sign) && !o.signGreen;
      ctx.save();
      if (vertical) {
        const sx = o.door ? o.door - 70 : x + 20, sy = ground - 200;
        ctx.fillStyle = 'rgba(20,14,10,0.95)'; ctx.fillRect(sx - 16, sy, 32, 120);
        ctx.strokeStyle = 'rgba(255,190,110,0.35)'; ctx.strokeRect(sx - 16, sy, 32, 120);
        ctx.fillStyle = `rgba(255,205,140,${0.85 - this.tone * 0.3})`; ctx.font = `20px ${this.font}`; ctx.textAlign = 'center';
        Array.from(o.sign).forEach((ch, i) => ctx.fillText(ch, sx, sy + 26 + i * 27));
        this.glow(ctx, sx, sy + 60, 60, [255, 180, 100], 0.35);
      } else {
        const sx = o.door || x + w / 2, sy = top + 22;
        ctx.fillStyle = o.signGreen ? 'rgba(18,48,36,0.95)' : 'rgba(20,14,10,0.95)'; ctx.fillRect(sx - 60, sy, 120, 30);
        ctx.fillStyle = o.signGreen ? 'rgba(190,235,210,0.85)' : 'rgba(255,205,140,0.85)'; ctx.font = `${/[一-鿿]/.test(o.sign) ? 19 : 15}px ${this.font}`; ctx.textAlign = 'center';
        ctx.fillText(o.sign, sx, sy + 21);
      }
      ctx.restore();
    }
  }
  _tower(ctx, x, ground, v) {
    const P = this.pal(); const H = 560, bw = 150, tw = 92;
    ctx.fillStyle = rgb(mix(P.near, P.mid, 0.35));
    ctx.beginPath(); ctx.moveTo(x - bw / 2, ground); ctx.lineTo(x - tw / 2, ground - H); ctx.lineTo(x + tw / 2, ground - H); ctx.lineTo(x + bw / 2, ground); ctx.fill();
    // bands
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 1; i < 5; i++) { const yy = ground - H * i / 5; const ww = lerp(bw, tw, i / 5); ctx.fillRect(x - ww / 2, yy, ww, 10); }
    // gallery + lamp room
    const gy = ground - H;
    ctx.fillStyle = rgb(P.near); ctx.fillRect(x - tw / 2 - 18, gy - 6, tw + 36, 8);
    ctx.strokeStyle = rgb(P.near); ctx.lineWidth = 2; for (let i = 0; i <= 8; i++) { const rx = x - tw / 2 - 16 + i * (tw + 32) / 8; ctx.beginPath(); ctx.moveTo(rx, gy - 6); ctx.lineTo(rx, gy - 30); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - tw / 2 - 16, gy - 30); ctx.lineTo(x + tw / 2 + 16, gy - 30); ctx.stroke();
    const lit = v.lampLit ? 1 : 0;
    ctx.fillStyle = lit ? 'rgba(255,236,190,0.95)' : 'rgba(40,52,66,0.9)'; ctx.fillRect(x - 30, gy - 70, 60, 62);
    ctx.fillStyle = rgb(P.near); for (let i = 0; i < 4; i++) ctx.fillRect(x - 30 + i * 20, gy - 70, 3, 62);
    ctx.beginPath(); ctx.moveTo(x - 38, gy - 70); ctx.lineTo(x, gy - 104); ctx.lineTo(x + 38, gy - 70); ctx.fill(); ctx.fillRect(x - 2, gy - 120, 4, 18);
    if (lit) this._beam(ctx, x, gy - 40, 1.6);
    // windows
    ctx.fillStyle = 'rgba(30,40,52,1)'; ctx.fillRect(x - 8, ground - 300, 16, 26); ctx.fillRect(x - 10, ground - 180, 16, 26);
    // door no.7
    const dx = x - 110; // world 3050
    ctx.fillStyle = 'rgba(14,18,24,1)'; ctx.fillRect(dx - 24, ground - 70, 48, 70);
    ctx.strokeStyle = 'rgba(120,130,140,0.25)'; ctx.strokeRect(dx - 24, ground - 70, 48, 70);
    ctx.fillStyle = 'rgba(190,200,210,0.55)'; ctx.font = `13px ${this.font}`; ctx.textAlign = 'center'; ctx.fillText('7', dx, ground - 80);
    if (v.lhOpen) { ctx.fillStyle = 'rgba(255,200,140,0.35)'; ctx.fillRect(dx - 22, ground - 68, 20, 68); }
  }
  _beam(ctx, x, y, scale) {
    if (!this.beam) return;
    const ang = this.t * 0.7; const c = Math.cos(ang);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const len = 1400 * scale, spread = 0.12;
    for (const dir of [1, -1]) {
      const a = (c * dir); const w = Math.abs(a);
      const g = ctx.createLinearGradient(x, y, x + a * len, y);
      g.addColorStop(0, `rgba(255,240,200,${0.5 * this.beam})`); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g; ctx.globalAlpha = w;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + a * len, y - len * spread * w); ctx.lineTo(x + a * len, y + len * spread * w); ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.glow(ctx, x, y, 90 * scale * (0.6 + 0.4 * Math.abs(Math.sin(ang))), [255, 240, 200], this.beam);
    ctx.restore();
  }

  _actors(ctx, v, X) {
    // npcs: [{id, x, style, pose, facing, alpha, talking}]
    for (const n of v.npcs || []) {
      if (n.style === 'cat') { this.cat(ctx, X(n.x), v.ground ? v.ground(n.x) : 560, n.facing || 1); continue; }
      const y = v.ground ? v.ground(n.x) : 560;
      if (n.style === 'zhou' && n.pose === 'sit') {
        this.person(ctx, X(n.x), y - 28, { style: 'zhou', pose: 'sit', h: 112, facing: -1, rim: 1 });
        // pipe glow
        const pg = 0.5 + 0.5 * Math.sin(this.t * 0.9); this.glow(ctx, X(n.x) - 18, y - 28 - 82, 16 + pg * 8, [255, 120, 50], 0.6 + pg * 0.4);
        continue;
      }
      const rimLight = v.indoor ? 2.4 : 0.8;
      this.person(ctx, X(n.x), y, { style: n.style, pose: n.pose, facing: n.facing || -1, h: n.h || 116, alpha: n.alpha ?? 1, rim: rimLight, walk: n.walk || 0, red: n.red, color: v.indoor && n.style !== 'wei' ? '#120d0a' : undefined });
      if (n.style === 'wei') {
        // she is made of fog: shimmer particles
        for (let i = 0; i < 10; i++) { const a = this.t * 0.6 + i; ctx.fillStyle = `rgba(255,200,190,${0.25 * (n.alpha ?? 1)})`; ctx.beginPath(); ctx.arc(X(n.x) + Math.sin(a * 1.3) * 24, y - 20 - ((this.t * 18 + i * 13) % 110), 1.4, 0, TAU); ctx.fill(); }
      }
    }
    const p = v.player;
    if (p && !p.hidden) {
      const y = v.ground ? v.ground(p.x) : 560;
      this.person(ctx, X(p.x), y, { style: 'player', h: 120, facing: p.facing, walk: p.walk, lantern: (!v.indoor || v.scene === 'lh') && this.tone < 0.7, rim: v.indoor ? 2.2 : 0.6, alpha: p.alpha ?? 1, color: v.indoor ? '#120d0a' : undefined });
    }
    // interactable sparkles
    for (const s of v.sparks || []) this.sparkle(ctx, X(s.x), s.y, s.x, s.near);
  }

  // ───────────────────────── INTERIORS ─────────────────────────
  _room(ctx, v, wall, floorY = 560) {
    const vw = this.viewW, X = (x) => x - v.camX; const top = -this.extra * 0.62 - 20;
    const g = ctx.createLinearGradient(0, top, 0, floorY);
    g.addColorStop(0, rgb(wall[0])); g.addColorStop(1, rgb(wall[1]));
    ctx.fillStyle = g; ctx.fillRect(-10, top, vw + 20, floorY - top);
    const fg = ctx.createLinearGradient(0, floorY, 0, 760);
    fg.addColorStop(0, rgb(wall[2])); fg.addColorStop(1, '#030202');
    ctx.fillStyle = fg; ctx.fillRect(-10, floorY, vw + 20, 400);
    // floorboards
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) { const yy = floorY + 6 + i * i * 4; ctx.beginPath(); ctx.moveTo(-10, yy); ctx.lineTo(vw + 10, yy); ctx.stroke(); }
    return X;
  }
  _window(ctx, x, y, w, h, night = true) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, night ? 'rgba(20,34,52,1)' : 'rgba(180,170,180,1)'); g.addColorStop(1, night ? 'rgba(44,60,78,1)' : 'rgba(236,200,176,1)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    // fog moving outside
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.globalAlpha = 0.35; ctx.drawImage(this.fogSprites[1], x - ((this.t * 8) % w), y + h * 0.3, w * 2, h * 0.7); ctx.globalAlpha = 1;
    // rain on glass
    ctx.strokeStyle = 'rgba(200,220,240,0.12)';
    for (let i = 0; i < 8; i++) { const rx = x + ((i * 37 + this.t * 3) % w), ry = y + ((i * 53 + this.t * 20 * (1 + i % 3)) % h); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + 6); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(10,6,4,1)'; ctx.lineWidth = 6; ctx.strokeRect(x, y, w, h);
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke();
  }
  _vignetteWarm(ctx, x, y, r, a = 1) {
    // darkness that the lamp pushes back
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.75 * a})`);
    ctx.fillStyle = g; ctx.fillRect(-10, -this.extra, this.viewW + 20, DESIGN_H + this.extra * 2);
  }

  draw_inn(ctx, v) {
    const X = this._room(ctx, v, [[46, 30, 20], [30, 19, 12], [24, 15, 10]]);
    const ink = '#0b0705';
    // wainscot
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-10, 430, this.viewW + 20, 130);
    this._window(ctx, X(170), 250, 150, 140);
    this._window(ctx, X(640), 240, 120, 130);
    // umbrella stand + red umbrella (the one colour)
    ctx.fillStyle = ink; ctx.fillRect(X(262), 500, 36, 60);
    if (!v.umbGone) {
      ctx.save(); ctx.translate(X(282), 500); ctx.rotate(-0.12);
      ctx.fillStyle = 'rgba(150,32,28,0.95)'; ctx.beginPath(); ctx.moveTo(-3, -110); ctx.quadraticCurveTo(-16, -40, -9, 8); ctx.lineTo(9, 8); ctx.quadraticCurveTo(16, -40, 3, -110); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,100,0.25)'; ctx.beginPath(); ctx.moveTo(-1, -105); ctx.lineTo(-6, 5); ctx.stroke();
      ctx.fillStyle = '#2a120e'; ctx.fillRect(-1.5, -130, 3, 22);
      ctx.restore();
    }
    // table with two cups (one steaming)
    ctx.fillStyle = ink; ctx.fillRect(X(470), 470, 180, 10); ctx.fillRect(X(485), 480, 8, 80); ctx.fillRect(X(627), 480, 8, 80);
    ctx.fillRect(X(420), 470, 40, 90); ctx.fillRect(X(660), 470, 40, 90); // chairs
    ctx.fillStyle = 'rgba(220,200,170,0.85)'; ctx.fillRect(X(520), 458, 16, 12); ctx.fillRect(X(585), 458, 16, 12);
    for (let i = 0; i < 3; i++) { const a = this.t * 0.8 + i * 2; ctx.strokeStyle = `rgba(240,230,210,${0.18 - i * 0.04})`; ctx.beginPath(); ctx.moveTo(X(528), 456 - i * 12); ctx.quadraticCurveTo(X(528) + Math.sin(a) * 8, 446 - i * 12, X(528) + Math.sin(a + 1) * 4, 434 - i * 12); ctx.stroke(); }
    // stove with fire
    ctx.fillStyle = ink; ctx.fillRect(X(760), 470, 70, 90); ctx.fillRect(X(785), 220, 16, 250);
    const fl = 0.75 + 0.25 * Math.sin(this.t * 11) * Math.sin(this.t * 4.7);
    ctx.fillStyle = `rgba(255,140,60,${0.8 * fl})`; ctx.fillRect(X(775), 500, 40, 22);
    this.glow(ctx, X(795), 510, 240 * fl, [255, 140, 60], 0.9);
    // counter
    ctx.fillStyle = ink; ctx.fillRect(X(880), 440, 200, 120); ctx.fillRect(X(870), 432, 220, 10);
    // shelves & bottles
    ctx.fillRect(X(880), 300, 200, 6); ctx.fillRect(X(880), 360, 200, 6);
    for (let i = 0; i < 7; i++) { ctx.fillRect(X(890 + i * 26), 272 + (i % 2) * 6, 12, 28 - (i % 2) * 6); }
    // radio
    ctx.fillRect(X(1150), 410, 64, 40); ctx.fillStyle = `rgba(255,190,110,${0.5 + 0.1 * Math.sin(this.t * 3)})`; ctx.fillRect(X(1160), 420, 26, 8);
    ctx.fillStyle = ink; ctx.fillRect(X(1140), 450, 84, 110);
    // wall clock
    ctx.strokeStyle = 'rgba(220,190,150,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(1000), 230, 20, 0, TAU); ctx.stroke();
    const mins = v.time || 0; const ha = ((mins / 60) % 12) / 12 * TAU - Math.PI / 2, ma = (mins % 60) / 60 * TAU - Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(X(1000), 230); ctx.lineTo(X(1000) + Math.cos(ha) * 11, 230 + Math.sin(ha) * 11); ctx.moveTo(X(1000), 230); ctx.lineTo(X(1000) + Math.cos(ma) * 16, 230 + Math.sin(ma) * 16); ctx.stroke();
    // stairs
    ctx.fillStyle = ink; for (let i = 0; i < 9; i++) ctx.fillRect(X(1300 + i * 22), 560 - i * 26, 200, 8);
    // hanging lamp
    ctx.fillRect(X(560), 120, 2, 110); ctx.beginPath(); ctx.moveTo(X(540), 240); ctx.lineTo(X(582), 240); ctx.lineTo(X(572), 225); ctx.lineTo(X(550), 225); ctx.fill();
    this.glow(ctx, X(561), 246, 300, [255, 180, 100], 0.85);
    this._actors(ctx, { ...v, indoor: true }, X);
    this.motes_(ctx, v.camX * 0.3, true);
    this._vignetteWarm(ctx, X(600), 420, 900);
  }

  draw_post(ctx, v) {
    const X = this._room(ctx, v, [[26, 34, 32], [16, 22, 21], [14, 18, 17]]);
    const ink = '#050807';
    this._window(ctx, X(960), 260, 200, 150);
    // pigeonholes of dead letters
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
      const x = X(250 + c * 38), y = 200 + r * 42;
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x, y, 34, 38);
      if ((r * 7 + c) % 3 !== 1) { ctx.fillStyle = `rgba(220,214,196,${0.35 + ((r + c) % 3) * 0.1})`; ctx.fillRect(x + 4, y + 10 + (c % 2) * 4, 26, 18); }
    }
    // counter
    ctx.fillStyle = ink; ctx.fillRect(X(560), 450, 420, 110); ctx.fillRect(X(550), 440, 440, 12);
    // ledger under green desk lamp
    ctx.fillStyle = 'rgba(230,226,206,0.9)'; ctx.beginPath(); ctx.moveTo(X(820), 438); ctx.lineTo(X(900), 438); ctx.lineTo(X(906), 430); ctx.lineTo(X(814), 430); ctx.fill();
    if (v.ledgerName) { ctx.fillStyle = 'rgba(40,40,40,0.8)'; ctx.fillRect(X(840), 432, 30, 2); }
    ctx.fillStyle = ink; ctx.fillRect(X(920), 360, 4, 80); ctx.fillStyle = 'rgba(30,80,60,1)'; ctx.beginPath(); ctx.moveTo(X(895), 372); ctx.lineTo(X(945), 372); ctx.lineTo(X(930), 352); ctx.lineTo(X(910), 352); ctx.fill();
    this.glow(ctx, X(905), 420, 230, [210, 240, 200], 0.75);
    // paper boats on sill
    ctx.fillStyle = 'rgba(235,232,220,0.85)';
    for (let i = 0; i < 6; i++) { const bx = X(985 + i * 28), by = 405; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 20, by); ctx.lineTo(bx + 15, by + 8); ctx.lineTo(bx + 5, by + 8); ctx.fill(); ctx.beginPath(); ctx.moveTo(bx + 6, by); ctx.lineTo(bx + 10, by - 9); ctx.lineTo(bx + 14, by); ctx.fill(); }
    // storeroom door + oil can
    ctx.fillStyle = ink; ctx.fillRect(X(1260), 300, 150, 260);
    ctx.fillStyle = 'rgba(255,200,130,0.12)'; ctx.fillRect(X(1270), 310, 50, 250);
    if (!v.oilGone) { ctx.fillStyle = 'rgba(60,70,64,1)'; ctx.fillRect(X(1320), 510, 40, 50); ctx.fillRect(X(1332), 500, 16, 10); ctx.fillStyle = 'rgba(230,220,200,0.6)'; ctx.fillRect(X(1326), 526, 28, 12); }
    // wall clock ticking pendulum
    ctx.strokeStyle = 'rgba(200,220,210,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(700), 190, 18, 0, TAU); ctx.stroke();
    const pa = Math.sin(this.t * Math.PI) * 0.25; ctx.beginPath(); ctx.moveTo(X(700), 208); ctx.lineTo(X(700) + Math.sin(pa) * 40, 208 + Math.cos(pa) * 40); ctx.stroke();
    this._actors(ctx, { ...v, indoor: true }, X);
    this.motes_(ctx, v.camX * 0.3, false);
    this._vignetteWarm(ctx, X(800), 420, 850);
  }

  draw_lh(ctx, v) {
    const X = this._room(ctx, v, [[30, 36, 44], [18, 22, 28], [16, 18, 22]]);
    const ink = '#06080b';
    // curved stone courses
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(-10, 120 + i * 36); ctx.quadraticCurveTo(this.viewW / 2, 100 + i * 36, this.viewW + 10, 120 + i * 36); ctx.stroke(); }
    // slit window
    this._window(ctx, X(600), 170, 40, 110);
    // bed
    ctx.fillStyle = ink; ctx.fillRect(X(160), 500, 200, 60); ctx.fillRect(X(160), 460, 14, 100);
    ctx.fillStyle = 'rgba(150,140,130,0.35)'; ctx.fillRect(X(178), 492, 170, 10);
    // desk, cup, logbook
    ctx.fillStyle = ink; ctx.fillRect(X(380), 470, 130, 8); ctx.fillRect(X(388), 478, 8, 82); ctx.fillRect(X(495), 478, 8, 82); ctx.fillRect(X(440), 486, 50, 30);
    ctx.fillStyle = 'rgba(220,210,190,0.85)'; ctx.fillRect(X(398), 458, 13, 12);
    ctx.fillStyle = 'rgba(225,218,196,0.85)'; ctx.fillRect(X(430), 462, 48, 7);
    // candle on desk (warm, flickering)
    const fl = 0.8 + 0.2 * Math.sin(this.t * 10) * Math.sin(this.t * 6.1);
    ctx.fillStyle = 'rgba(230,220,200,0.9)'; ctx.fillRect(X(486), 446, 6, 24);
    ctx.fillStyle = `rgba(255,210,120,${fl})`; ctx.beginPath(); ctx.ellipse(X(489), 440, 3, 6, 0, 0, TAU); ctx.fill();
    this.glow(ctx, X(489), 440, 170 * fl, [255, 180, 100], 0.85);
    // photo frame — with a neat empty space in the middle
    ctx.fillStyle = 'rgba(20,16,12,1)'; ctx.fillRect(X(660), 300, 96, 70);
    ctx.fillStyle = 'rgba(170,160,140,0.55)'; ctx.fillRect(X(666), 306, 84, 58);
    ctx.fillStyle = 'rgba(40,36,30,0.85)';
    for (const px of [676, 694, 734]) { ctx.beginPath(); ctx.arc(X(px), 326, 5, 0, TAU); ctx.fill(); ctx.fillRect(X(px) - 6, 331, 12, 26); }
    if (v.weiVisible) { ctx.fillStyle = 'rgba(140,40,34,0.6)'; ctx.beginPath(); ctx.arc(X(714), 326, 5, 0, TAU); ctx.fill(); ctx.fillRect(X(708), 331, 12, 26); }
    // spiral stair
    ctx.fillStyle = ink;
    for (let i = 0; i < 14; i++) { const yy = 560 - i * 34; const sx = X(1040 + Math.sin(i * 0.9) * 70); ctx.fillRect(sx, yy, 110, 7); }
    ctx.fillRect(X(1100), 60, 10, 500);
    this._actors(ctx, { ...v, indoor: true }, X);
    this.motes_(ctx, v.camX * 0.3, false);
    this._vignetteWarm(ctx, X(500), 440, 700);
  }

  draw_lamp(ctx, v) {
    const vw = this.viewW, X = (x) => x - v.camX, P = this.pal();
    // night sky and sea seen through the glazing
    this.sky(ctx, 420, v.camX * 0.1);
    this.sea(ctx, 420, 600, v.camX);
    this.fogBand(ctx, 330, 160, v.camX, 0.3, 0.9, 0.8, 0);
    // glazing mullions
    ctx.fillStyle = '#040507';
    for (let i = -1; i < 7; i++) ctx.fillRect(X(i * 170 + 40), 80, 10, 470);
    ctx.fillRect(-10, 80, vw + 20, 12); ctx.fillRect(-10, 540, vw + 20, 30);
    // floor
    ctx.fillStyle = '#07090c'; ctx.fillRect(-10, 560, vw + 20, 300);
    // the great lens
    const lx = X(500), ly = 380; const lit = v.lampLit ? 1 : 0;
    ctx.fillStyle = '#05070a'; ctx.fillRect(lx - 60, 470, 120, 90);
    for (let i = 0; i < 9; i++) {
      const rr = 18 + i * 10; const a = 0.08 + (lit ? 0.12 : 0.04) * (1 + Math.sin(this.t * 1.5 + i));
      ctx.strokeStyle = lit ? `rgba(255,236,190,${a + 0.2})` : `rgba(170,195,215,${a + 0.08})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(lx, ly, rr * 0.7, rr, 0, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = lit ? 'rgba(255,244,210,0.9)' : 'rgba(70,90,110,0.6)'; ctx.beginPath(); ctx.ellipse(lx, ly, 10, 14, 0, 0, TAU); ctx.fill();
    if (lit) { this.glow(ctx, lx, ly, 420, [255, 230, 180], 1.2); this._beam(ctx, lx, ly, 1.0); }
    else this.glow(ctx, lx, ly, 120, [150, 180, 210], 0.25);
    this._actors(ctx, { ...v, indoor: true, ground: () => 560 }, X);
    this.drops_(ctx, v.camX);
    this._vignetteWarm(ctx, lx, 380, lit ? 1400 : 700, lit ? 0.5 : 1);
  }
}
