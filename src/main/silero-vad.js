// Silero voice detector for Live Beam AI, run directly on ONNX Runtime.
//
// Why not the sherpa-onnx VAD wrapper: its detector has no working state reset and leaks
// memory when recreated, so quiet speech was missed after the first phrase. Here the same
// silero_vad.onnx model runs with our own small state machine, and reset() clears the
// recurrent state in microseconds. Speed: about 0.5 ms for each 32 ms window on one CPU thread.
//
// Model inputs:  x [1, 512], h [2, 1, 64], c [2, 1, 64]
// Model outputs: prob [1, 1], new_h, new_c
import ort from 'onnxruntime-node';

const SR = 16000;
const WIN = 512; // 32 ms

const sessions = new Map();

/** Load (once per model path) the Silero ONNX session. A failed load is not kept, so it can be retried. */
export function loadSileroVad(modelPath) {
  let p = sessions.get(modelPath);
  if (!p) {
    p = ort.InferenceSession.create(modelPath, { intraOpNumThreads: 1, interOpNumThreads: 1, executionMode: 'sequential' })
      .catch((e) => { sessions.delete(modelPath); throw e; });
    sessions.set(modelPath, p);
  }
  return p;
}

export class SileroVad {
  /**
   * @param {object} session  result of loadSileroVad()
   * @param {object} [opts]   threshold (speech probability), minSpeechSec, minSilenceSec
   */
  constructor(session, { threshold = 0.4, minSpeechSec = 0.13, minSilenceSec = 0.45 } = {}) {
    this.session = session;
    this.threshold = threshold;
    this.winSpeech = Math.max(1, Math.ceil((minSpeechSec * SR) / WIN)); // 5 windows = 0.16 s
    this.winSilence = Math.max(1, Math.round((minSilenceSec * SR) / WIN)); // 14 windows = 0.45 s
    this.pending = new Float32Array(WIN);
    this.xData = new Float32Array(WIN);
    this.reset();
  }

  /** Clear the voice state. Call between phrases so soft speech is never missed. */
  reset() {
    this.h = new ort.Tensor('float32', new Float32Array(2 * 64), [2, 1, 64]);
    this.c = new ort.Tensor('float32', new Float32Array(2 * 64), [2, 1, 64]);
    this.pendingLen = 0;
    this.speechRun = 0;
    this.silenceRun = 0;
    this.active = false;
  }

  isDetected() { return this.active; }

  /** Feed 16 kHz mono samples; resolves after every complete 32 ms window is scored. */
  async acceptWaveform(samples) {
    let off = 0;
    const n = samples.length;
    while (off < n) {
      const take = Math.min(WIN - this.pendingLen, n - off);
      this.pending.set(samples.subarray(off, off + take), this.pendingLen);
      this.pendingLen += take;
      off += take;
      if (this.pendingLen < WIN) continue;
      this.pendingLen = 0;
      this.xData.set(this.pending);
      const r = await this.session.run({ x: new ort.Tensor('float32', this.xData, [1, WIN]), h: this.h, c: this.c });
      this.h = r.new_h;
      this.c = r.new_c;
      const prob = r.prob.data[0];
      const above = prob >= this.threshold;
      if (!this.active) {
        // Speech must stay above the threshold for minSpeechSec, so one clap or knock is ignored.
        this.speechRun = above ? this.speechRun + 1 : 0;
        if (this.speechRun >= this.winSpeech) { this.active = true; this.speechRun = 0; this.silenceRun = 0; }
      } else {
        // Speech ends after minSilenceSec of quiet, so short breaths do not split a sentence.
        this.silenceRun = above ? 0 : this.silenceRun + 1;
        if (this.silenceRun >= this.winSilence) { this.active = false; this.silenceRun = 0; this.speechRun = 0; }
      }
    }
    return this.active;
  }
}
