// AudioDirector — one WebAudio graph shared by narration, dialogue, ambience, music and SFX.
// Everything except voice is synthesized procedurally: no audio files for ambience or music,
// which keeps first load tiny (important on mobile / WeChat) and lets sound react to world state.
//
//   voice ─┐                      ┌─> reverb ─┐
//   music ─┼─> (duck) ──> master ─┤           ├─> compressor ─> out
//   amb ───┘ (indoor lowpass)     └───────────┘
//   sfx  ─────────────────────────────────────┘

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class AudioDirector {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.layers = {};
    this.muted = false;
    this.volumes = { voice: 1, music: 0.55, amb: 0.8, sfx: 0.8 };
    this._musicTimer = null;
    this._voiceCount = 0;
  }

  get ready() { return !!this.ctx; }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  // Must be called from a user gesture (iOS / WeChat requirement).
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.connect(comp);
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this._impulse(3.8, 2.6);
    this.reverbOut = ctx.createGain(); this.reverbOut.gain.value = 0.9;
    this.reverb.connect(this.reverbOut); this.reverbOut.connect(this.master);

    const bus = (name, vol) => { const g = ctx.createGain(); g.gain.value = vol; return g; };
    this.voiceBus = bus('voice', this.volumes.voice); this.voiceBus.connect(this.master);
    this.duckGain = ctx.createGain(); this.duckGain.connect(this.master);
    this.musicBus = bus('music', this.volumes.music); this.musicBus.connect(this.duckGain);
    this.musicSend = ctx.createGain(); this.musicSend.gain.value = 0.7; this.musicBus.connect(this.musicSend); this.musicSend.connect(this.reverb);
    this.ambFilter = ctx.createBiquadFilter(); this.ambFilter.type = 'lowpass'; this.ambFilter.frequency.value = 16000;
    this.ambBus = bus('amb', this.volumes.amb); this.ambBus.connect(this.ambFilter); this.ambFilter.connect(this.duckGain);
    this.sfxBus = bus('sfx', this.volumes.sfx); this.sfxBus.connect(this.master);
    this.sfxSend = ctx.createGain(); this.sfxSend.gain.value = 0.5; this.sfxBus.connect(this.sfxSend); this.sfxSend.connect(this.reverb);
    this.noise = this._noiseBuffer(4);
    // silent tick to fully unlock iOS
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : 1, this.now, 0.1);
  }

  // ---------- helpers ----------
  _impulse(sec, decay) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }
  _noiseBuffer(sec) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    // pink-ish noise (Paul Kellet economy)
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
    }
    return b;
  }
  _noiseSrc() { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 3); return s; }
  _filter(type, f, q = 0.7) { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
  _gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }

  // ---------- ambience layers ----------
  // Each layer: {out: GainNode, level} ; setAmbience fades them.
  _makeLayer(name) {
    const ctx = this.ctx; const out = this._gain(0); out.connect(this.ambBus);
    const L = { out, timers: [] };
    if (name === 'sea') {
      const n = this._noiseSrc(), lp = this._filter('lowpass', 420), sw = this._gain(0.5);
      const n2 = this._noiseSrc(), hp = this._filter('bandpass', 1600, 0.5), wash = this._gain(0);
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      n.connect(lp); lp.connect(sw); n2.connect(hp); hp.connect(wash);
      if (pan) { pan.pan.value = -0.35; sw.connect(pan); wash.connect(pan); pan.connect(out); L.pan = pan; } else { sw.connect(out); wash.connect(out); }
      const swell = () => {
        const t = this.now, dur = 3 + Math.random() * 4, peak = 0.5 + Math.random() * 0.7;
        sw.gain.setTargetAtTime(peak, t, dur * 0.35); sw.gain.setTargetAtTime(0.25, t + dur * 0.55, dur * 0.4);
        wash.gain.setTargetAtTime(peak * 0.22, t + dur * 0.3, dur * 0.2); wash.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.3);
        L.timers.push(setTimeout(swell, dur * 1000));
      };
      swell();
    } else if (name === 'wind') {
      const n = this._noiseSrc(), bp = this._filter('bandpass', 500, 1.2), g = this._gain(0.6);
      n.connect(bp); bp.connect(g); g.connect(out);
      const gust = () => {
        const t = this.now, d = 4 + Math.random() * 6;
        bp.frequency.setTargetAtTime(300 + Math.random() * 700, t, d / 3);
        g.gain.setTargetAtTime(0.25 + Math.random() * 0.6, t, d / 3);
        L.timers.push(setTimeout(gust, d * 1000));
      };
      gust();
    } else if (name === 'rain') {
      const n = this._noiseSrc(), hp = this._filter('highpass', 3500), g = this._gain(0.25);
      n.connect(hp); hp.connect(g); g.connect(out);
      const drip = () => { this._click(5000 + Math.random() * 3000, 0.012, 0.04 * Math.random(), out); L.timers.push(setTimeout(drip, 40 + Math.random() * 160)); };
      drip();
    } else if (name === 'fire') {
      const n = this._noiseSrc(), lp = this._filter('lowpass', 180), g = this._gain(0.7);
      n.connect(lp); lp.connect(g); g.connect(out);
      const crack = () => { if (Math.random() < 0.7) this._click(1800 + Math.random() * 3500, 0.006 + Math.random() * 0.02, 0.05 + Math.random() * 0.12, out); L.timers.push(setTimeout(crack, 60 + Math.random() * 500)); };
      crack();
    } else if (name === 'clock') {
      let k = 0;
      const tick = () => { this._click(k++ % 2 ? 2600 : 3100, 0.015, 0.09, out); L.timers.push(setTimeout(tick, 1000)); };
      tick();
    } else if (name === 'crowd') {
      // a festival crowd far off: murmur band + now and then a laugh-like formant blip
      const n = this._noiseSrc(), bp = this._filter('bandpass', 520, 0.9), g = this._gain(0.5);
      n.connect(bp); bp.connect(g); g.connect(out);
      const swell = () => { g.gain.setTargetAtTime(0.3 + Math.random() * 0.4, this.now, 0.8); L.timers.push(setTimeout(swell, 900 + Math.random() * 1800)); };
      swell();
      const voice = () => {
        const t = this.now, o = ctx.createOscillator(), f = this._filter('bandpass', 900 + Math.random() * 700, 6), vg = this._gain(0);
        o.type = 'sawtooth'; o.frequency.setValueAtTime(160 + Math.random() * 160, t); o.frequency.linearRampToValueAtTime(130 + Math.random() * 200, t + 0.35);
        o.connect(f); f.connect(vg); vg.connect(out);
        vg.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.012, t + 0.06); vg.gain.linearRampToValueAtTime(0, t + 0.4);
        o.start(t); o.stop(t + 0.45);
        L.timers.push(setTimeout(voice, 300 + Math.random() * 1400));
      };
      voice();
    } else if (name === 'room') {
      // low room tone + faint electrical hum (radio/lamp)
      const n = this._noiseSrc(), lp = this._filter('lowpass', 250), g = this._gain(0.35);
      n.connect(lp); lp.connect(g); g.connect(out);
      const o = ctx.createOscillator(); o.frequency.value = 50; const og = this._gain(0.015); o.connect(og); og.connect(out); o.start();
    }
    return L;
  }
  _click(freq, dur, vol, dest) {
    const ctx = this.ctx, t = this.now;
    const s = ctx.createBufferSource(); s.buffer = this.noise; const bp = this._filter('bandpass', freq, 3); const g = this._gain(0);
    s.connect(bp); bp.connect(g); g.connect(dest || this.sfxBus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
  }

  // levels: {sea:0.6, wind:0.2, ...}; layers not listed fade to 0
  setAmbience(levels, fade = 2.5) {
    if (!this.ctx) return;
    const names = new Set([...Object.keys(this.layers), ...Object.keys(levels)]);
    for (const n of names) {
      const v = levels[n] || 0;
      if (!this.layers[n]) { if (!v) continue; this.layers[n] = this._makeLayer(n); }
      this.layers[n].out.gain.setTargetAtTime(v, this.now, fade / 3);
    }
  }
  setSeaPan(p) { const L = this.layers.sea; if (L && L.pan) L.pan.pan.setTargetAtTime(clamp(p, -1, 1), this.now, 0.4); }
  setIndoor(indoor, fade = 0.8) {
    if (!this.ctx) return;
    this.ambFilter.frequency.setTargetAtTime(indoor ? 1400 : 16000, this.now, fade / 3);
  }

  // ---------- SFX ----------
  // Bronze bell: inharmonic partials with long decays. pan -1..1, dist 0..1 (1 = far)
  bell({ pan = 0, gain = 0.5, pitch = 196, dist = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now;
    const out = this._gain(gain * (1 - dist * 0.7));
    const lp = this._filter('lowpass', 9000 - dist * 7000);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    out.connect(lp);
    if (p) { p.pan.value = clamp(pan, -1, 1); lp.connect(p); p.connect(this.sfxBus); } else lp.connect(this.sfxBus);
    const send = this._gain(0.6 + dist * 0.8); lp.connect(send); send.connect(this.reverb);
    [[0.5, 0.5, 9], [1, 1, 7], [1.183, 0.55, 5], [1.506, 0.4, 4], [2.0, 0.35, 3.5], [2.74, 0.2, 2.5], [3.76, 0.12, 1.6], [5.4, 0.06, 1]].forEach(([r, a, d]) => {
      const o = ctx.createOscillator(), g = this._gain(0);
      o.frequency.value = pitch * r * (1 + (Math.random() - 0.5) * 0.002);
      o.connect(g); g.connect(out);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * 0.3, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.start(t); o.stop(t + d + 0.1);
    });
    this._click(3000, 0.03, 0.15 * gain, out);
  }
  chime() { // shop door bell
    if (!this.ctx) return;
    [1318, 1760, 2093].forEach((f, i) => setTimeout(() => this.note(f, { vol: 0.08, dur: 1.6, bus: this.sfxBus }), i * 70));
  }
  footstep(surface = 'stone') {
    if (!this.ctx) return;
    if (surface === 'wood') { this._click(380 + Math.random() * 120, 0.09, 0.22); this._click(1200, 0.02, 0.05); }
    else if (surface === 'stair') { this._click(700, 0.07, 0.18); }
    else { this._click(900 + Math.random() * 500, 0.05, 0.12); this._click(3500, 0.015, 0.03); }
  }
  door(open = true) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; const bp = this._filter('bandpass', 600, 8); const g = this._gain(0);
    o.connect(bp); bp.connect(g); g.connect(this.sfxBus);
    o.frequency.setValueAtTime(open ? 90 : 140, t); o.frequency.linearRampToValueAtTime(open ? 150 : 80, t + 0.5);
    bp.frequency.setValueAtTime(500, t); bp.frequency.linearRampToValueAtTime(900, t + 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.08); g.gain.linearRampToValueAtTime(0, t + 0.55);
    o.start(t); o.stop(t + 0.6);
    setTimeout(() => this._click(160, 0.18, 0.4), open ? 50 : 520);
  }
  // 更鼓 / 晓鼓: a low membrane drum. n strikes, spaced.
  drum({ n = 1, gap = 0.9, gain = 0.5, dist = 0.4 } = {}) {
    if (!this.ctx) return;
    for (let i = 0; i < n; i++) {
      const ctx = this.ctx, t = this.now + i * gap;
      const o = ctx.createOscillator(), g = this._gain(0), lp = this._filter('lowpass', 900 - dist * 500);
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.5);
      o.connect(g); g.connect(lp); lp.connect(this.sfxBus);
      const send = this._gain(0.4 + dist); lp.connect(send); send.connect(this.reverb);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * (1 - dist * 0.5), t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.start(t); o.stop(t + 1.5);
      setTimeout(() => this._click(300, 0.06, 0.25 * gain), i * gap * 1000);
    }
  }
  // 醒木: a hard wooden block on a table, with the room answering
  clap(gain = 0.9) {
    if (!this.ctx) return;
    this._click(1800, 0.05, gain * 0.9); this._click(700, 0.09, gain * 0.7); this._click(4200, 0.02, gain * 0.4);
    const ctx = this.ctx, t = this.now, o = ctx.createOscillator(), g = this._gain(0);
    o.frequency.value = 620; o.connect(g); g.connect(this.sfxSend);
    g.gain.setValueAtTime(gain * 0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.start(t); o.stop(t + 0.15);
  }
  // 活字落进字盘：木块相碰的一声“嗒”
  sort(gain = 0.5) { if (!this.ctx) return; this._click(1300 + Math.random() * 500, 0.035, gain * 0.6); this._click(3200 + Math.random() * 800, 0.012, gain * 0.3); }
  // A plucked string (Karplus–Strong), pipa-like; slide = semitones of 滑音 after the attack
  pluck(freq, { vol = 0.12, when = 0, slide = 0, bus, dur = 2.2 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, sr = ctx.sampleRate, len = Math.floor(sr * dur);
    const key = Math.round(freq);
    this._ks = this._ks || new Map();
    let buf = this._ks.get(key);
    if (!buf) {
      buf = ctx.createBuffer(1, len, sr); const d = buf.getChannelData(0);
      const p = Math.max(2, Math.round(sr / freq)); const ring = new Float32Array(p);
      for (let i = 0; i < p; i++) ring[i] = (Math.random() * 2 - 1) * (i < p * 0.5 ? 1 : 0.6);
      let idx = 0, prev = 0;
      for (let i = 0; i < len; i++) { const cur = ring[idx]; const nx = 0.996 * 0.5 * (cur + prev); prev = cur; ring[idx] = nx; d[i] = cur; idx = (idx + 1) % p; }
      if (this._ks.size > 60) this._ks.clear();
      this._ks.set(key, buf);
    }
    const t = this.now + when, src = ctx.createBufferSource(); src.buffer = buf;
    if (slide) { src.playbackRate.setValueAtTime(1, t + 0.12); src.playbackRate.linearRampToValueAtTime(Math.pow(2, slide / 12), t + 0.45); }
    const g = this._gain(vol), lp = this._filter('lowpass', 3800);
    src.connect(lp); lp.connect(g); g.connect(bus || this.musicBus);
    src.start(t); src.stop(t + dur);
  }
  // a short pentatonic run, as when a pipa starts up in the next room
  pluckRun(root = 293.66) {
    const sc = [0, 2, 4, 7, 9, 12, 14];
    let st = 0;
    for (let i = 0; i < 6; i++) { st = sc[Math.min(sc.length - 1, i + (Math.random() < 0.3 ? 1 : 0))]; this.pluck(root * Math.pow(2, st / 12), { vol: 0.07, when: i * 0.11 + Math.random() * 0.02, bus: this.sfxBus, slide: i === 5 ? -2 : 0 }); }
  }

  paper() { if (!this.ctx) return; for (let i = 0; i < 6; i++) setTimeout(() => this._click(2500 + Math.random() * 4000, 0.03 + Math.random() * 0.05, 0.06), i * 35 + Math.random() * 40); }
  whoosh(dur = 1.2, vol = 0.25) {
    if (!this.ctx) return;
    const s = this._noiseSrc(), bp = this._filter('bandpass', 300, 0.8), g = this._gain(0), t = this.now;
    s.connect(bp); bp.connect(g); g.connect(this.sfxBus);
    bp.frequency.setValueAtTime(200, t); bp.frequency.exponentialRampToValueAtTime(2400, t + dur);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
    setTimeout(() => s.stop(), dur * 1000 + 100);
  }
  meow() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now, o = ctx.createOscillator(), g = this._gain(0), bp = this._filter('bandpass', 1400, 2);
    o.type = 'sawtooth'; o.connect(bp); bp.connect(g); g.connect(this.sfxBus);
    o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(820, t + 0.18); o.frequency.linearRampToValueAtTime(430, t + 0.55);
    g.gain.linearRampToValueAtTime(0.05, t + 0.05); g.gain.linearRampToValueAtTime(0.0, t + 0.6);
    o.start(t); o.stop(t + 0.65);
  }

  // A soft felt-piano / music-box voice.
  note(freq, { vol = 0.12, dur = 3.5, when = 0, bus } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.now + when;
    const g = this._gain(0); g.connect(bus || this.musicBus);
    const lp = this._filter('lowpass', 2600); lp.connect(g);
    [[1, 1], [2, 0.28], [3, 0.08], [4.02, 0.04]].forEach(([h, a]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * h * (1 + (Math.random() - 0.5) * 0.0015);
      const og = this._gain(a); o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.1);
    });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  // ---------- generative score ----------
  // mood: {scale:[semitones], root:Hz, density:0..1, drone:0..1, tempo:sec}
  setMusic(mood) {
    if (!this.ctx) return;
    this._mood = mood;
    if (!this._drone) {
      const ctx = this.ctx, out = this._gain(0); out.connect(this.musicBus);
      const lp = this._filter('lowpass', 380); lp.connect(out);
      const oscs = [0, 7, 12].map((st, i) => { const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.detune.value = (i - 1) * 6; o.connect(lp); o.start(); return [o, st]; });
      this._drone = { out, oscs, lp };
    }
    const d = this._drone, t = this.now;
    if (!mood) { d.out.gain.setTargetAtTime(0, t, 1.5); clearTimeout(this._musicTimer); this._musicTimer = null; return; }
    d.oscs.forEach(([o, st]) => o.frequency.setTargetAtTime(mood.root / 2 * Math.pow(2, st / 12), t, 2));
    d.out.gain.setTargetAtTime((mood.drone ?? 0.3) * 0.09, t, 2.5);
    if (!this._musicTimer) this._musicStep();
  }
  _musicStep() {
    const m = this._mood; if (!m) { this._musicTimer = null; return; }
    const tempo = m.tempo || 1.6;
    if (Math.random() < (m.density ?? 0.4)) {
      const sc = m.scale || [0, 3, 5, 7, 10];
      const oct = Math.random() < 0.3 ? 2 : 1;
      const st = sc[Math.floor(Math.random() * sc.length)] + 12 * (oct - 1);
      if (m.voice === 'pluck') this.pluck(m.root * Math.pow(2, st / 12), { vol: 0.07 + Math.random() * 0.05, slide: Math.random() < 0.18 ? (Math.random() < 0.5 ? 2 : -2) : 0 });
      else this.note(m.root * Math.pow(2, st / 12), { vol: 0.05 + Math.random() * 0.05, dur: 4 });
      if (Math.random() < 0.25) this.note(m.root * Math.pow(2, (st + (sc[2] || 7)) / 12) / 2, { vol: 0.04, dur: 5, when: 0.02 });
    }
    this._musicTimer = setTimeout(() => this._musicStep(), tempo * 1000 * (0.6 + Math.random() * 0.8));
  }
  // play a fixed motif: array of [semitone, beatOffset]
  motif(notes, { root = 293.66, beat = 0.42, vol = 0.1 } = {}) {
    notes.forEach(([st, b, len]) => this.note(root * Math.pow(2, st / 12), { vol, when: b * beat, dur: (len || 3) }));
  }

  // ---------- voice ----------
  // A clip inside an audio pack (tools/pack_audio.py): bytes [o, o+n) of packUrl.
  // Ask for just those bytes with a Range request; a host that ignores Range answers 200 with
  // the whole pack, which is then kept and sliced for every other clip in it.
  loadClip(packUrl, o, n) {
    const key = packUrl + '#' + o;
    if (this.buffers.has(key)) return this.buffers.get(key);
    this.packs = this.packs || new Map();
    const whole = () => {
      if (!this.packs.has(packUrl)) {
        const w = fetch(packUrl).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
        this.packs.set(packUrl, w); w.catch(() => this.packs.delete(packUrl));
      }
      return this.packs.get(packUrl).then(ab => ab.slice(o, o + n));
    };
    const bytes = (this.rangeOk === false || this.packs.has(packUrl)) ? whole()
      : fetch(packUrl, { headers: { Range: `bytes=${o}-${o + n - 1}` } }).then(r => {
          if (r.status === 206) { this.rangeOk = true; return r.arrayBuffer(); }
          if (!r.ok) throw new Error(r.status);
          this.rangeOk = false;
          const w = r.arrayBuffer(); this.packs.set(packUrl, w); w.catch(() => this.packs.delete(packUrl));
          return w.then(ab => ab.slice(o, o + n));
        });
    const p = bytes.then(ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)));
    this.buffers.set(key, p);
    p.catch(() => this.buffers.delete(key));
    return p;
  }
  async loadBuffer(url) {
    if (this.buffers.has(url)) return this.buffers.get(url);
    const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)));
    this.buffers.set(url, p);
    p.catch(() => this.buffers.delete(url));
    return p;
  }
  // returns {start, duration, stop(), ended: Promise}
  playBuffer(buf, { pan = 0, gain = 1, rate = 1 } = {}) {
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    const g = this._gain(gain); src.connect(g);
    let node = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); node = p; }
    node.connect(this.voiceBus);
    const small = this._gain(0.12); g.connect(small); small.connect(this.reverb); // a little room on voices
    this._duck(true);
    const start = this.now + 0.03;
    src.start(start);
    const handle = { start, duration: buf.duration / rate, src, stopped: false };
    handle.ended = new Promise(res => { src.onended = () => { this._duck(false); res(); }; });
    handle.stop = () => { if (handle.stopped) return; handle.stopped = true; try { g.gain.setTargetAtTime(0, this.now, 0.05); src.stop(this.now + 0.2); } catch (e) {} };
    return handle;
  }
  _duck(on) {
    this._voiceCount = Math.max(0, this._voiceCount + (on ? 1 : -1));
    if (!this.ctx) return;
    this.duckGain.gain.setTargetAtTime(this._voiceCount ? 0.42 : 1, this.now, on ? 0.15 : 0.8);
  }
}
