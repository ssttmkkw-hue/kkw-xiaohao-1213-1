// VoiceService — a pluggable voice layer.
//
// Resolution order for every line:
//   1. Prebaked clip (manifest.json, generated offline by tools/bake_tts.py)  ← final quality
//   2. Remote TTS endpoint (server/ → DashScope etc., key stays server-side)  ← dynamic text
//   3. Browser speechSynthesis                                               ← temporary fallback
//   4. Silent timed reveal (subtitles only)                                  ← always works
//
// Every path reports progress 0..1 so subtitles can be revealed in sync with the voice.

export class VoiceService {
  constructor(audio, { base, lang = 'zh', api = null, voices = {} } = {}) {
    this.audio = audio; this.base = base; this.lang = lang; this.api = api;
    this.voices = voices; // speaker -> {webPitch, webRate} hints for speechSynthesis
    this.manifest = {}; this.current = null; this.useWebSpeech = true; this.rate = 1;
    this.remoteOk = false;
  }
  async init() {
    try { this.manifest = await (await fetch(this.base + 'manifest.json')).json(); } catch (e) { this.manifest = {}; }
    if (this.api) { try { const r = await fetch(this.api + '/health'); const j = await r.json(); this.remoteOk = !!(j && j.tts); } catch (e) { this.remoteOk = false; } }
    return this;
  }
  has(id) { return !!(this.manifest[this.lang] && this.manifest[this.lang][id]); }
  duration(id) { const m = this.manifest[this.lang] && this.manifest[this.lang][id]; return m ? m.d : 0; }
  // A clip lives in a pack (p, o, n: see tools/pack_audio.py) or, in development, in its own file (f).
  load(id, lang = this.lang) {
    const m = this.manifest[lang][id];
    return m.p ? this.audio.loadClip(this.base + m.p, m.o, m.n) : this.audio.loadBuffer(this.base + lang + '/' + m.f);
  }
  prefetch(ids) {
    if (!this.audio.ready) return;
    ids.filter(id => this.has(id)).slice(0, 24).forEach(id => this.load(id).catch(() => {}));
  }
  stop() { if (this.current) this.current.cancel(); this.current = null; }

  // speak({id, text, speaker, pan}) -> {done: Promise, cancel()}  onProgress(p) called on rAF.
  speak({ id, text, speaker = 'narrator', pan = 0, gain = 1 }, onProgress = () => {}) {
    this.stop();
    let cancelled = false, cancelFn = () => {};
    const job = { cancel: () => { cancelled = true; cancelFn(); onProgress(1); } };
    this.current = job;
    const est = estimateDuration(text, this.lang) / this.rate;
    const timed = (dur) => new Promise(res => {
      const t0 = performance.now();
      const step = () => {
        if (cancelled) return res();
        const p = (performance.now() - t0) / (dur * 1000);
        onProgress(Math.min(1, p));
        if (p >= 1) return res();
        requestAnimationFrame(step);
      };
      step();
    });
    job.done = (async () => {
      // 1. prebaked
      if (id && this.has(id) && this.audio.ready && !this.audio.muted) {
        try {
          const buf = await this.load(id);
          if (cancelled) return;
          const h = this.audio.playBuffer(buf, { pan, gain, rate: this.rate });
          cancelFn = () => h.stop();
          await new Promise(res => {
            const step = () => {
              if (cancelled || h.stopped) return res();
              const p = (this.audio.now - h.start) / h.duration;
              onProgress(Math.max(0, Math.min(1, p)));
              if (p >= 1) return res();
              requestAnimationFrame(step);
            };
            step();
            h.ended.then(res);
          });
          onProgress(1);
          return;
        } catch (e) { console.warn('voice clip failed', id, e); }
      }
      // 2. remote dynamic TTS
      if (this.remoteOk && text && this.audio.ready && !this.audio.muted) {
        try {
          const r = await fetch(this.api + '/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, speaker, lang: this.lang }) });
          if (r.ok) {
            const ab = await r.arrayBuffer();
            const buf = await new Promise((res, rej) => this.audio.ctx.decodeAudioData(ab, res, rej));
            if (cancelled) return;
            const h = this.audio.playBuffer(buf, { pan, gain });
            cancelFn = () => h.stop();
            await Promise.race([h.ended, timed(h.duration)]);
            onProgress(1); return;
          }
        } catch (e) { console.warn('remote tts failed', e); }
      }
      // 3. browser speech (temporary quality)
      if (this.useWebSpeech && text && window.speechSynthesis && !this.audio.muted) {
        const ok = await this._webSpeak(text, speaker, () => cancelled, (fn) => (cancelFn = fn));
        if (ok) { await timed(0.01); return; }
      }
      // 4. silent timed reveal
      await timed(est);
    })();
    return job;
  }

  _webSpeak(text, speaker, isCancelled, setCancel) {
    return new Promise(resolve => {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = this.lang === 'zh' ? 'zh-CN' : 'en-US';
        const hint = this.voices[speaker] || {};
        u.pitch = hint.webPitch || 1; u.rate = (hint.webRate || 1) * this.rate;
        const vs = speechSynthesis.getVoices().filter(v => v.lang && v.lang.toLowerCase().startsWith(this.lang === 'zh' ? 'zh' : 'en'));
        if (vs.length) u.voice = vs[(hint.webIndex || 0) % vs.length];
        let done = false;
        const fin = (ok) => { if (!done) { done = true; resolve(ok); } };
        u.onend = () => fin(true); u.onerror = () => fin(false);
        setCancel(() => { speechSynthesis.cancel(); fin(true); });
        speechSynthesis.cancel(); speechSynthesis.speak(u);
        // engines that never fire events (some in-app browsers): bail out to timed reveal
        setTimeout(() => { if (!speechSynthesis.speaking && !done) fin(false); }, 1500);
        setTimeout(() => fin(true), estimateDuration(text, this.lang) * 2500 + 4000);
      } catch (e) { resolve(false); }
    });
  }
}

export function estimateDuration(text, lang) {
  if (!text) return 0.5;
  if (lang === 'zh') return 0.6 + text.replace(/\s/g, '').length * 0.235;
  return 0.6 + text.split(/\s+/).length * 0.34;
}

// Reveal helper: renders text into el, characters fade in as progress advances.
export function revealer(el, text, { lang = 'zh', cls = '' } = {}) {
  el.innerHTML = '';
  const units = lang === 'zh' ? Array.from(text) : text.split(/(\s+)/);
  const spans = units.map(u => { const s = document.createElement('span'); s.textContent = u; s.className = 'rv ' + cls; el.appendChild(s); return s; });
  let shown = 0;
  return (p) => {
    const n = Math.round(p * spans.length + 0.49);
    for (; shown < Math.min(n, spans.length); shown++) spans[shown].classList.add('on');
  };
}
