// Microphone capture + voice-activity segmentation, feeding the Whisper worker.
// Segments end at a natural pause (or every ~10 s while someone keeps talking) so results arrive steadily.

const WORKLET = `
class Tap extends AudioWorkletProcessor {
  process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; }
}
registerProcessor('deepam-tap', Tap);`;

export class Listener {
  constructor({ onSegment, onLevel, onState }) {
    this.onSegment = onSegment; this.onLevel = onLevel; this.onState = onState;
    this.running = false;
    this.maxSeg = 10; // seconds
    this.minSpeech = 0.8;
    this.pause = 0.6;
  }

  static async devices() {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      return all.filter((d) => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Microphone ${i + 1}` }));
    } catch { return []; }
  }

  async start(deviceId) {
    if (this.running) return;
    // Browser echo cancellation stays off: the sound comes from the church speaker, not from this
    // computer, and echo cancellation would cut it. Noise suppression and auto gain stay on.
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    this.ctx = new AudioContext({ sampleRate: 16000 });
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, 'deepam-tap');
    // cut low hum and rumble from a room microphone or a loudspeaker before voice detection
    this.hp = this.ctx.createBiquadFilter();
    this.hp.type = 'highpass'; this.hp.frequency.value = 70; this.hp.Q.value = 0.7;
    this.src.connect(this.hp); this.hp.connect(this.node);
    // keep the graph alive without making sound
    const mute = this.ctx.createGain(); mute.gain.value = 0; this.node.connect(mute).connect(this.ctx.destination);
    this.sr = this.ctx.sampleRate;
    this.reset();
    this.noise = 0.004;
    this.node.port.onmessage = (e) => this.onFrame(e.data);
    this.running = true;
    this.onState?.('listening');
  }

  reset() { this.chunks = []; this.len = 0; this.speech = 0; this.silence = 0; this.prebuf = []; }

  onFrame(f) {
    let sum = 0;
    for (let i = 0; i < f.length; i++) sum += f[i] * f[i];
    const rms = Math.sqrt(sum / f.length);
    const dt = f.length / this.sr;
    // adaptive noise floor
    this.noise = rms < this.noise * 2 ? this.noise * 0.995 + rms * 0.005 : this.noise * 0.9995 + rms * 0.0005;
    // Start a phrase only above the room noise, but keep a phrase open through soft syllables and
    // trailing words (useful for a quiet talker or a laptop mic across the room from a speaker).
    const voiced = rms > Math.max(0.005, this.noise * 2.2) || (this.speech > 0 && rms > Math.max(0.0035, this.noise * 1.5));
    this.onLevel?.(Math.min(1, rms * 12), voiced);
    if (voiced || this.speech > 0) {
      if (!this.len && this.prebuf.length) { for (const p of this.prebuf) { this.chunks.push(p); this.len += p.length; } this.prebuf = []; }
      this.chunks.push(f); this.len += f.length;
      if (voiced) { this.speech += dt; this.silence = 0; } else this.silence += dt;
      const secs = this.len / this.sr;
      if ((this.silence >= this.pause && this.speech >= this.minSpeech) || secs >= this.maxSeg) this.flush();
      else if (this.silence >= 1.5 && this.speech < this.minSpeech) this.reset();
    } else {
      // keep ~0.45 s before speech starts so soft first syllables are not cut
      this.prebuf.push(f);
      let n = this.prebuf.reduce((a, b) => a + b.length, 0);
      while (n > this.sr * 0.45) n -= this.prebuf.shift().length;
    }
  }

  flush() {
    if (!this.len) return;
    const out = new Float32Array(this.len);
    let o = 0, peak = 0;
    for (const c of this.chunks) {
      out.set(c, o); o += c.length;
      for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > peak) peak = a; }
    }
    this.reset();
    // A laptop mic across the room from a loudspeaker hears quiet, thin speech. Lift the whole
    // phrase (it is already cut around speech) so the speech engine gets a normal level.
    if (peak > 0.001) {
      const gain = Math.min(16, 0.9 / peak);
      if (gain > 1.05) for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i] * gain));
    }
    this.onSegment?.(out, this.sr);
  }

  async stop() {
    if (!this.running) return;
    this.running = false;
    this.flush();
    try { this.node.port.onmessage = null; this.src.disconnect(); this.hp.disconnect(); this.node.disconnect(); } catch { /* ignore */ }
    this.stream.getTracks().forEach((t) => t.stop());
    await this.ctx.close();
    this.onState?.('stopped');
  }
}

// Streaming microphone tap for Live Beam AI: raw audio in 256 ms blocks (4096 samples at 16 kHz),
// sent to the main process where the hum filter, voice detection and speech models run.
const STREAM_WORKLET = `
class StreamTap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(4096); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      let i = 0;
      while (i < ch.length) {
        const k = Math.min(ch.length - i, 4096 - this.n);
        this.buf.set(ch.subarray(i, i + k), this.n);
        this.n += k; i += k;
        if (this.n >= 4096) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor('deepam-stream', StreamTap);`;

export class StreamListener {
  constructor({ onChunk, onState }) {
    this.onChunk = onChunk; this.onState = onState;
    this.running = false;
  }
  async start(deviceId) {
    if (this.running) return;
    // Raw microphone sound: hum filtering, voice detection and gain are done in the main process,
    // so browser "enhancements" stay off (they cut soft speech from a church loudspeaker).
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    this.ctx = new AudioContext({ sampleRate: 16000 });
    const url = URL.createObjectURL(new Blob([STREAM_WORKLET], { type: 'text/javascript' }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, 'deepam-stream');
    const mute = this.ctx.createGain(); mute.gain.value = 0;
    this.src.connect(this.node); this.node.connect(mute).connect(this.ctx.destination);
    // normally the context runs at 16 kHz; resample just in case a system forces another rate
    this.ratio = this.ctx.sampleRate / 16000;
    this.pos = 0; this.prev = 0;
    this.node.port.onmessage = (e) => {
      if (!this.running) return;
      const chunk = this.ratio === 1 ? e.data : this.resample(e.data);
      if (chunk.length) this.onChunk?.(chunk);
    };
    this.running = true;
    this.onState?.('listening');
  }
  resample(input) {
    const out = new Float32Array(Math.max(1, Math.floor((input.length - this.pos) / this.ratio)));
    let o = 0;
    for (let i = 0; i < out.length; i++) {
      const x = this.pos + i * this.ratio, j = Math.floor(x), f = x - j;
      const a = j <= 0 ? this.prev : input[j - 1], b = input[Math.max(0, Math.min(j, input.length - 1))];
      out[i] = a * (1 - f) + b * f;
    }
    const next = this.pos + out.length * this.ratio;
    this.prev = input[Math.min(Math.max(0, Math.floor(next) - 1), input.length - 1)];
    this.pos = next - input.length;
    return out;
  }
  async stop() {
    if (!this.running) return;
    this.running = false;
    try { this.node.port.onmessage = null; this.src.disconnect(); this.node.disconnect(); } catch { /* ignore */ }
    try { this.stream.getTracks().forEach((t) => t.stop()); } catch { /* ignore */ }
    try { await this.ctx.close(); } catch { /* ignore */ }
    this.onState?.('stopped');
  }
}

/** Queue that keeps transcription real-time: when the model falls behind, pending audio is merged. */
export class AsrQueue {
  constructor(worker, onResult) {
    this.worker = worker; this.onResult = onResult; this.busy = false; this.pending = []; this.id = 0; this.cbs = new Map();
    worker.addEventListener('message', (e) => {
      const m = e.data;
      if ((m.type === 'result' || (m.type === 'error' && m.kind === 'transcribe')) && this.cbs.has(m.id)) {
        const cb = this.cbs.get(m.id); this.cbs.delete(m.id);
        this.busy = false;
        cb(m);
        this.pump();
      }
    });
  }
  push(audio, opts) {
    this.pending.push({ audio, opts });
    // merge if falling behind (keep segments under ~25 s)
    while (this.pending.length > 1) {
      const [a, b] = this.pending;
      if (a.audio.length + b.audio.length > 16000 * 25) { this.pending.shift(); continue; } // drop oldest rather than lag
      const m = new Float32Array(a.audio.length + b.audio.length); m.set(a.audio); m.set(b.audio, a.audio.length);
      this.pending.splice(0, 2, { audio: m, opts: b.opts });
    }
    this.pump();
  }
  pump() {
    if (this.busy || !this.pending.length) return;
    const { audio, opts } = this.pending.shift();
    const id = ++this.id;
    this.busy = true;
    this.cbs.set(id, (m) => this.onResult(m, opts));
    this.worker.postMessage({ type: 'transcribe', id, audio, ...opts }, [audio.buffer]);
  }
}

/**
 * Same interface as AsrQueue, but sends each phrase to the cloud speech service (main process).
 * Sends as soon as a phrase ends, so verses appear about a second after they are spoken. It only
 * slows down when the service says so (a 429 "too many requests", or few requests left), merging
 * phrases while it waits, then speeds back up. If the wait would be long, or the internet or
 * service fails, the phrase goes to the built-in model instead.
 */
export class CloudAsrQueue {
  constructor(transcribe, onResult, { minInterval = 0, maxWait = 6000, fallback, onError, onLimit } = {}) {
    this.transcribe = transcribe; this.onResult = onResult;
    this.base = minInterval; this.interval = minInterval; this.maxWait = maxWait;
    this.fallback = fallback; this.onError = onError; this.onLimit = onLimit;
    this.busy = false; this.pending = []; this.last = 0; this.timer = null; this.failures = 0; this.pausedUntil = 0; this.holdUntil = 0;
  }
  push(audio, opts) {
    const p = this.pending;
    const tail = p[p.length - 1];
    // merge with the waiting phrase of the same kind (fewer requests while waiting)
    if (tail && tail.opts.task === opts.task && tail.audio.length + audio.length < 16000 * 28) {
      const m = new Float32Array(tail.audio.length + audio.length); m.set(tail.audio); m.set(audio, tail.audio.length);
      tail.audio = m; tail.opts = opts;
    } else p.push({ audio, opts });
    while (p.length > 3) p.shift(); // never lag far behind live speech
    this.pump();
  }
  /** The service asked us to wait `sec` seconds. */
  hold(sec) {
    const ms = Math.max(1000, (sec ?? 5) * 1000);
    this.holdUntil = Math.max(this.holdUntil, Date.now() + ms);
    this.interval = Math.min(6000, Math.max(this.interval * 1.5, this.base + 800));
    this.onLimit?.(ms);
  }
  pump() {
    if (this.busy || !this.pending.length) return;
    const now = Date.now();
    // after a pause ends, give the cloud a fresh try (weak WiFi may have come back)
    if (this.pausedUntil && now >= this.pausedUntil) { this.pausedUntil = 0; this.failures = 0; }
    // after repeated failures, or a long wait asked for by the service, use the built-in model meanwhile
    const longHold = this.holdUntil - now > this.maxWait;
    if ((now < this.pausedUntil || longHold) && this.fallback) { const x = this.pending.shift(); this.fallback(x.audio, x.opts); return this.pump(); }
    const wait = Math.max(this.holdUntil, this.last + this.interval) - now;
    if (wait > 0) { clearTimeout(this.timer); this.timer = setTimeout(() => this.pump(), wait); return; }
    const { audio, opts } = this.pending.shift();
    this.busy = true; this.last = now;
    this.transcribe(audio, opts).then((r) => {
      this.failures = 0;
      this.interval = Math.max(this.base, this.interval * 0.85); // ease back to full speed
      if (r.limits && r.limits.remaining <= 1 && r.limits.resetSec) this.hold(r.limits.resetSec);
      this.onResult({ type: 'result', text: r.text, ms: r.ms, cloud: true }, opts);
    }).catch((e) => {
      if (e.unsupported) { if (this.fallback) this.fallback(audio, opts); return; } // e.g. this service cannot translate: built-in model, no penalty
      if (e.status === 429) {
        // not a failure: wait as asked, keeping the audio (merged with what comes next) unless the wait is long
        this.hold(e.retryAfter);
        if (this.holdUntil - Date.now() > this.maxWait && this.fallback) this.fallback(audio, opts);
        else this.pending.unshift({ audio, opts });
        return;
      }
      this.failures++;
      this.onError?.(e, this.failures);
      if (this.failures >= 2 || e.status === 401) this.pausedUntil = Date.now() + (e.status === 401 ? 3600e3 : 60e3);
      if (this.fallback) this.fallback(audio, opts);
    }).finally(() => { this.busy = false; this.pump(); });
  }
}

/** Phrase length that keeps up with how fast the recogniser is (on this computer or in the cloud). */
export function adaptiveMaxSegment(avgProcessSec, { cloud = false } = {}) {
  if (cloud) {
    if (!avgProcessSec) return 4.5; // the cloud answers in well under a second: short phrases → verses show quickly
    // weak WiFi: each answer takes longer, so send fewer and longer phrases and do not fall behind
    return Math.max(4.5, Math.min(10, avgProcessSec * 1.8 + 1));
  }
  if (!avgProcessSec) return 7;
  // fast (GPU): short phrases → verses appear quickly; slow (CPU): longer phrases so it never falls behind
  return Math.max(4, Math.min(12, avgProcessSec * 2.2 + 2));
}

// Guide words for the speech engine: it spells these names and worship words better when it hears them.
const ML_PROMPT = 'യേശു ക്രിസ്തു, യോഹന്നാൻ 3:16, സങ്കീർത്തനം 23, റോമർ 8:28, ഹല്ലേലൂയ്യാ, ആമേൻ.';
const EN_PROMPT = 'Jesus Christ, John 3:16, Psalm 23, Romans 8:28, Hallelujah, Amen.';

/**
 * Short prompt for the speech engine: worship words and book names, the song being sung, then the
 * last words said (so sentences stay connected). Kept under 200 characters, because cloud services
 * keep only the end of a long prompt.
 */
export function speechPrompt({ lang = 'ml', lastWords = '', song = '', lines = [], translation = [] } = {}) {
  const ml = lang === 'ml' || (lang === 'auto' && /[\u0d00-\u0d7f]/.test(lastWords || ''));
  const head = [ml ? ML_PROMPT : EN_PROMPT];
  const add = (text) => {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (t && (head.join(' ') + ' ' + t).length <= 190) head.push(t);
  };
  if (song) add(`${String(song).replace(/\s+/g, ' ').trim()}.`);
  const lyric = [...(lines || []), ...(translation || [])].join(' ').replace(/\s+/g, ' ').trim();
  if (lyric) add(lyric.slice(0, 80));
  let out = head.join(' ');
  const tail = String(lastWords || '').replace(/\s+/g, ' ').trim();
  const room = 200 - out.length - 1;
  if (tail && room > 10) {
    let t = tail;
    if (t.length > room) {
      t = t.slice(-room); // drop the oldest words, keep the most recent ones
      const sp = t.indexOf(' ');
      if (sp > 0) t = t.slice(sp + 1);
    }
    out += ' ' + t;
  }
  return out.trim();
}
