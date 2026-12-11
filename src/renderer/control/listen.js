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
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    this.ctx = new AudioContext({ sampleRate: 16000 });
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, 'deepam-tap');
    this.src.connect(this.node);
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
    const voiced = rms > Math.max(0.006, this.noise * 2.6);
    this.onLevel?.(Math.min(1, rms * 12), voiced);
    if (voiced || this.speech > 0) {
      if (!this.len && this.prebuf.length) { for (const p of this.prebuf) { this.chunks.push(p); this.len += p.length; } this.prebuf = []; }
      this.chunks.push(f); this.len += f.length;
      if (voiced) { this.speech += dt; this.silence = 0; } else this.silence += dt;
      const secs = this.len / this.sr;
      if ((this.silence >= this.pause && this.speech >= this.minSpeech) || secs >= this.maxSeg) this.flush();
      else if (this.silence >= 1.5 && this.speech < this.minSpeech) this.reset();
    } else {
      // keep ~0.3 s before speech starts so first syllables are not cut
      this.prebuf.push(f);
      let n = this.prebuf.reduce((a, b) => a + b.length, 0);
      while (n > this.sr * 0.3) n -= this.prebuf.shift().length;
    }
  }

  flush() {
    if (!this.len) return;
    const out = new Float32Array(this.len);
    let o = 0;
    for (const c of this.chunks) { out.set(c, o); o += c.length; }
    this.reset();
    this.onSegment?.(out, this.sr);
  }

  async stop() {
    if (!this.running) return;
    this.running = false;
    this.flush();
    try { this.node.port.onmessage = null; this.src.disconnect(); this.node.disconnect(); } catch { /* ignore */ }
    this.stream.getTracks().forEach((t) => t.stop());
    await this.ctx.close();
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
