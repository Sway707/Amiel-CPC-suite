// Audio clean-up for Live Beam listening: removes mains hum (50 Hz and 60 Hz and their first
// harmonics), cuts rumble below the voice band, detects hum so the speech denoiser is used only
// when it helps, and lifts quiet phrases from a laptop microphone across the room to a normal level.
//
// Pure JavaScript so the same code runs in the main process, the renderer and the tests.
// Biquad filters use the RBJ cookbook formulas.

/** Biquad section in transposed direct form II. */
class Section {
  constructor(b0, b1, b2, a1, a2) {
    this.b0 = b0; this.b1 = b1; this.b2 = b2; this.a1 = a1; this.a2 = a2;
    this.z1 = 0; this.z2 = 0;
  }
  reset() { this.z1 = 0; this.z2 = 0; }
  step(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

function highpassSection(freq, sampleRate) {
  const w0 = (2 * Math.PI * freq) / sampleRate, c = Math.cos(w0), alpha = Math.sin(w0) / (2 * Math.SQRT1_2), a0 = 1 + alpha;
  return new Section((1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - alpha) / a0);
}

function notchSection(freq, q, sampleRate) {
  const w0 = (2 * Math.PI * freq) / sampleRate, c = Math.cos(w0), alpha = Math.sin(w0) / (2 * q), a0 = 1 + alpha;
  return new Section(1 / a0, (-2 * c) / a0, 1 / a0, (-2 * c) / a0, (1 - alpha) / a0);
}

/** Mains hum frequencies we notch: 50 Hz and 60 Hz countries, plus the first harmonics. */
export const HUM_FREQS = [50, 60, 100, 120, 150, 180, 200, 240];

export class AudioCleaner {
  constructor({ sampleRate = 16000, highpass = 80, notches = HUM_FREQS, notchQ = 30 } = {}) {
    this.sampleRate = sampleRate;
    this.sections = [];
    if (highpass) this.sections.push(highpassSection(highpass, sampleRate));
    for (const f of notches) if (f > 20 && f < sampleRate / 2 - 100) this.sections.push(notchSection(f, notchQ, sampleRate));
  }
  reset() { for (const s of this.sections) s.reset(); }
  /** Filter one block; keeps filter state between calls. Returns a new Float32Array. */
  process(input) {
    const out = new Float32Array(input.length);
    for (let i = 0; i < input.length; i++) {
      let x = input[i];
      if (!(x >= -2 && x <= 2)) x = 0; // NaN, infinity or a broken sample becomes silence
      for (let k = 0; k < this.sections.length; k++) x = this.sections[k].step(x);
      out[i] = x;
    }
    return out;
  }
}

/** Root-mean-square level of a block. */
export function rms(samples) {
  let s = 0;
  for (let i = 0; i < samples.length; i++) s += samples[i] * samples[i];
  return Math.sqrt(s / Math.max(1, samples.length));
}

/** Largest absolute sample. */
export function peak(samples) {
  let p = 0;
  for (let i = 0; i < samples.length; i++) { const a = Math.abs(samples[i]); if (a > p) p = a; }
  return p;
}

/**
 * Lift a quiet phrase to a normal level without clipping. A laptop mic across the room from a
 * loudspeaker hears thin, quiet speech; recognition models expect about 0.9 peak.
 */
export function normalisePhrase(samples, { targetPeak = 0.9, maxGain = 20 } = {}) {
  const p = peak(samples);
  if (p < 1e-4) return samples;
  const gain = Math.min(maxGain, targetPeak / p);
  if (gain <= 1.02) return samples;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) { const v = samples[i] * gain; out[i] = v > 1 ? 1 : v < -1 ? -1 : v; }
  return out;
}

/** Amplitude (not power) at one frequency, using a Goertzel filter. Returns A^2 / 2 for a sine of amplitude A. */
function tonePower(samples, freq, sampleRate) {
  const n = samples.length, w = (2 * Math.PI * freq) / sampleRate, coeff = 2 * Math.cos(w);
  let s0 = 0, s1 = 0, s2 = 0;
  for (let i = 0; i < n; i++) { s0 = samples[i] + coeff * s1 - s2; s2 = s1; s1 = s0; }
  const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  const amp = (2 * Math.sqrt(Math.max(0, power))) / n;
  return (amp * amp) / 2;
}

/**
 * How much of the sound sits in mains-hum tones (50/60 Hz and harmonics), 0..~1+.
 * Speech spreads its energy over many frequencies (score ~0.02-0.15); hum is concentrated
 * (score close to 1); white noise has almost none at these exact frequencies (score ~0.01).
 */
export function humScore(samples, sampleRate = 16000) {
  const n = Math.min(samples.length, Math.round(sampleRate * 1.0));
  if (n < sampleRate * 0.2) return 0;
  const s = samples.subarray(samples.length - n);
  const total = rms(s) ** 2;
  if (total < 1e-9) return 0;
  let tonal = 0;
  for (const f of HUM_FREQS) tonal += tonePower(s, f, sampleRate);
  return tonal / total;
}

/** Convenience for tests and offline use: filter a whole clip. */
export function cleanAudio(samples, opts = {}) {
  const c = new AudioCleaner(opts);
  return c.process(samples);
}
