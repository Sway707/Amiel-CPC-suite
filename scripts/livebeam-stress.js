#!/usr/bin/env node
// Stress test for Live Beam AI with the real local models (CPU, no GPU).
//
//   node scripts/livebeam-stress.js --root /path/to/livebeam-models [--clips 5] [--en 5] [--noise 3] [--json out.json]
//
// The folder must hold the model layout from `npm run fetch-models -- --live`:
//   indicconformer-ml/  parakeet-v3-en/  itm/  vad/silero_vad.onnx  vad/gtcrn.onnx
// Optional speech clips for accuracy and noise tests (FLEURS, 16 kHz):
//   fleurs-ml/*.wav + test.tsv, fleurs-en/*.wav + test.tsv   (columns: id, file, sentence, …)
// Without them the script still tests disturbance rejection and translation speed.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { LiveBeamEngine, cleanFinalText } from '../src/main/livebeam-local.js';
import { AudioCleaner, humScore, rms, normalisePhrase } from '../src/shared/audio-clean.js';
import { MiniTranslator } from '../src/main/translate-mini.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const SR = 16000;
const args = process.argv.slice(2);
const arg = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const modelRoot = arg('root', process.env.DEEPAM_LIVE_MODELS || '/tmp/livebeam-models');
const N_CLIPS = Number(arg('clips', 5)), N_EN = Number(arg('en', N_CLIPS)), N_NOISE = Number(arg('noise', 3));
const jsonOut = arg('json', '');
const threads = Math.max(1, Math.min(4, (await import('node:os')).cpus().length));

const pct = (x) => `${(x * 100).toFixed(1)}%`;
const ms = (x) => `${Math.round(x)} ms`;

// ------------------------------------------------------------------ audio helpers
function resample(a, from, to) {
  if (from === to) return a;
  const n = Math.round((a.length * to) / from), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i * from) / to, j = Math.floor(x), f = x - j; o[i] = (a[j] || 0) * (1 - f) + (a[Math.min(j + 1, a.length - 1)] || 0) * f; }
  return o;
}
function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, fmt = null, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { format: b.readUInt16LE(p + 8), bits: b.readUInt16LE(p + 22), sr: b.readUInt32LE(p + 12) };
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + sz); break; }
    p += 8 + sz + (sz & 1);
  }
  if (!fmt || !data) throw new Error(`Cannot read WAV ${file}`);
  const bytes = fmt.bits / 8, n = Math.floor(data.length / bytes), out = new Float32Array(n);
  if (fmt.format === 3) for (let i = 0; i < n; i++) out[i] = data.readFloatLE(i * 4);
  else for (let i = 0; i < n; i++) out[i] = data.readInt16LE(i * 2) / 32768;
  return resample(out, fmt.sr, SR);
}
function normText(t) { return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim(); }
function cer(ref, hyp) {
  const a = [...normText(ref).replace(/\s/g, '')], b = [...normText(hyp).replace(/\s/g, '')];
  if (!a.length) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length] / a.length;
}
function addHum(audio, dbOverSpeech) {
  const r = rms(audio), amp = r * 10 ** (dbOverSpeech / 20), out = new Float32Array(audio.length);
  for (let i = 0; i < audio.length; i++) {
    const t = i / SR;
    out[i] = audio[i] + amp * (Math.sin(2 * Math.PI * 50 * t) + 0.5 * Math.sin(2 * Math.PI * 100 * t) + 0.25 * Math.sin(2 * Math.PI * 150 * t) + 0.12 * Math.sin(2 * Math.PI * 200 * t));
  }
  return out;
}
function addWhite(audio, snrDb) {
  // uniform white noise with the wanted RMS (amplitude = RMS * sqrt(3))
  const r = rms(audio), k = r * 10 ** (-snrDb / 20) * Math.sqrt(3), out = new Float32Array(audio.length);
  let s = 12345;
  const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 2147483648 - 1; };
  for (let i = 0; i < out.length; i++) out[i] = audio[i] + rnd() * k;
  return out;
}
/** First moment the clip becomes clearly loud (speech onset), in seconds. */
function speechOnset(audio) {
  const win = SR / 10;
  for (let i = 0; i + win <= audio.length; i += win) if (rms(audio.subarray(i, i + win)) > 0.015) return +(i / SR).toFixed(2);
  return 0;
}
/** Laptop mic across the room: reverb (RT60 ≈ 0.6 s), dull high end (3.5 kHz low-pass), half volume. */
function farField(audio) {
  const len = Math.round(0.6 * SR), ir = new Float32Array(len);
  let s = 99, e = 0;
  for (let i = 0; i < len; i++) { s = (s * 1103515245 + 12345) >>> 0; ir[i] = (s / 4294967296 - 0.5) * Math.exp((-6.9 * i) / len); e += ir[i] * ir[i]; }
  ir[0] += 1; e = Math.sqrt(ir.reduce((a, v) => a + v * v, 0));
  const wet = new Float32Array(audio.length);
  const step = 3; // sparse taps: fast enough, same room effect
  for (let i = 0; i < audio.length; i++) {
    let v = audio[i] * ir[0];
    for (let j = step; j < len && j <= i; j += step) v += audio[i - j] * ir[j] * step * 0.35;
    wet[i] = v * 0.5;
  }
  // two-pole low-pass at 3.5 kHz
  const w = (2 * Math.PI * 3500) / SR, c = Math.cos(w), alpha = Math.sin(w) / (2 * Math.SQRT1_2), a0 = 1 + alpha;
  const b0 = ((1 - c) / 2) / a0, b1 = (1 - c) / a0, b2 = b0, a1 = (-2 * c) / a0, a2 = (1 - alpha) / a0;
  let z1 = 0, z2 = 0;
  for (let i = 0; i < wet.length; i++) { const x = wet[i]; const y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; wet[i] = y; }
  return wet;
}
function readTsv(file) {
  const dir = path.dirname(file);
  return fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => l.split('\t')).filter((c) => c.length >= 3)
    .map((c) => ({ file: path.join(dir, c[1]), text: c[2] })).filter((x) => fs.existsSync(x.file));
}

// ------------------------------------------------------------------ real model wrappers (offline checks)
const sherpa = require('sherpa-onnx-node');
function recognizer(kind) {
  const featConfig = { sampleRate: SR, featureDim: 80 };
  if (kind === 'en') {
    const d = path.join(modelRoot, 'parakeet-v3-en');
    return new sherpa.OfflineRecognizer({ featConfig, modelConfig: { transducer: { encoder: path.join(d, 'encoder.int8.onnx'), decoder: path.join(d, 'decoder.int8.onnx'), joiner: path.join(d, 'joiner.int8.onnx') }, modelType: 'nemo_transducer', tokens: path.join(d, 'tokens.txt'), numThreads: threads, provider: 'cpu', debug: 0 } });
  }
  const d = path.join(modelRoot, 'indicconformer-ml');
  return new sherpa.OfflineRecognizer({ featConfig, modelConfig: { nemoCtc: { model: path.join(d, 'model.int8.onnx') }, tokens: path.join(d, 'tokens.txt'), numThreads: threads, provider: 'cpu', debug: 0 } });
}
function decodeWhole(rec, audio) {
  const s = rec.createStream(); s.acceptWaveform({ samples: audio, sampleRate: SR }); rec.decode(s);
  return rec.getResult(s).text || '';
}

// ------------------------------------------------------------------ streaming runs
let sink = null, clock = 0;
function makeEngine() { return new LiveBeamEngine({ root: modelRoot, threads, onEvent: (ev) => { if (sink && ev.type !== 'level') sink.push({ at: +clock.toFixed(2), ...ev }); } }); }
async function streamClip(eng, audio, lead = 0.8) {
  const padded = new Float32Array(audio.length + Math.round((lead + 0.9) * SR));
  padded.set(audio, Math.round(lead * SR));
  sink = []; clock = 0;
  for (let o = 0; o < padded.length; o += 4096) {
    const c = padded.subarray(o, Math.min(padded.length, o + 4096));
    clock = (o + c.length) / SR;
    eng.pushChunk(c);
    await eng.settle();
  }
  const evs = sink; sink = null;
  const partials = evs.filter((e) => e.type === 'partial' && !e.final);
  const finals = evs.filter((e) => e.type === 'final');
  const decodeMs = evs.filter((e) => typeof e.ms === 'number' && (e.type === 'partial' || e.type === 'final')).reduce((a, e) => a + e.ms, 0);
  const onset = speechOnset(audio);
  return {
    events: evs, partials, finals,
    onset,
    firstPartialAt: partials[0] ? +(partials[0].at - lead).toFixed(2) : null,
    firstWordsAfterSpeech: partials[0] ? +(partials[0].at - lead - onset).toFixed(2) : null,
    firstPartialMs: partials[0] ? Math.round(partials[0].ms) : null,
    finalMs: finals.length ? Math.round(Math.max(...finals.map((f) => f.ms || 0))) : null,
    decodeMs: Math.round(decodeMs),
    streamRtf: decodeMs / (audio.length / SR * 1000),
    finalText: finals.map((f) => f.text).join(' '),
    translation: finals.map((f) => f.translation).filter(Boolean).join(' '),
    partialCount: partials.length,
  };
}

async function main() {
  if (!fs.existsSync(modelRoot)) { console.error(`Model folder not found: ${modelRoot}`); process.exit(1); }
  console.log(`Live Beam AI stress test — models: ${modelRoot}, threads: ${threads}, CPU cores: ${(await import('node:os')).cpus().length}`);
  const summary = { modelRoot, threads, streaming: {}, noise: {}, disturbance: {}, translation: {} };
  const mlClips = fs.existsSync(path.join(modelRoot, 'fleurs-ml', 'test.tsv')) ? readTsv(path.join(modelRoot, 'fleurs-ml', 'test.tsv')).slice(0, N_CLIPS) : [];
  const enClips = fs.existsSync(path.join(modelRoot, 'fleurs-en', 'test.tsv')) ? readTsv(path.join(modelRoot, 'fleurs-en', 'test.tsv')).slice(0, N_EN) : [];

  // ---------------- 1. streaming (live partials, finals, captions)
  for (const [lang, clips, startOpts] of [['ml', mlClips, { lang: 'ml', captions: 'english' }], ['en', enClips, { lang: 'en', captions: 'malayalam' }]]) {
    if (!clips.length) { console.log(`\n[${lang}] no FLEURS clips found, skipping streaming accuracy`); continue; }
    const eng = makeEngine();
    const t0 = performance.now();
    await eng.start({ ...startOpts, denoise: 'auto' });
    const loadMs = Math.round(performance.now() - t0);
    console.log(`\n=== Streaming ${lang === 'ml' ? 'Malayalam → English captions' : 'English → Malayalam captions'} (model start ${loadMs} ms) ===`);
    console.log('clip                         first words  decode  partials  final decode  stream RTF  CER     translation');
    const rows = [];
    for (const clip of clips) {
      const audio = readWav(clip.file);
      const r = await streamClip(eng, audio);
      const c = cer(clip.text, r.finalText);
      rows.push({ file: path.basename(clip.file), seconds: +(audio.length / SR).toFixed(1), onset: r.onset, firstPartialAt: r.firstPartialAt, firstWordsAfterSpeech: r.firstWordsAfterSpeech, firstPartialMs: r.firstPartialMs, partialCount: r.partialCount, finalMs: r.finalMs, streamRtf: +r.streamRtf.toFixed(3), cer: +c.toFixed(3), text: r.finalText, ref: clip.text, translation: r.translation });
      console.log(`${path.basename(clip.file).padEnd(28)} ${String(r.firstWordsAfterSpeech).padStart(5)} s     ${String(r.firstPartialMs).padStart(5)}   ${String(r.partialCount).padStart(4)}     ${String(r.finalMs).padStart(6)}       ${r.streamRtf.toFixed(2)}      ${pct(c).padStart(6)}  ${(r.translation || '').slice(0, 60)}`);
      if (process.env.STRESS_VERBOSE || c > 0.25) console.log(`   ref: ${clip.text}\n   got: ${r.finalText}${r.translation ? `\n   tr : ${r.translation}` : ''}`);
    }
    const avg = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0) / rows.length;
    summary.streaming[lang] = { loadMs, clips: rows.length, avgFirstWordsAfterSpeechSec: +avg('firstWordsAfterSpeech').toFixed(2), avgFirstPartialDecodeMs: Math.round(avg('firstPartialMs')), avgPartials: +avg('partialCount').toFixed(1), avgFinalDecodeMs: Math.round(avg('finalMs')), avgStreamRtf: +avg('streamRtf').toFixed(3), avgCer: +avg('cer').toFixed(3), rows };
    console.log(`AVERAGE: first words ${avg('firstWordsAfterSpeech').toFixed(2)} s after speech starts (decode ${Math.round(avg('firstPartialMs'))} ms), ${avg('partialCount').toFixed(1)} partials per phrase, final decode ${Math.round(avg('finalMs'))} ms, stream RTF ${avg('streamRtf').toFixed(2)}, CER ${pct(avg('cer'))}`);
    // disturbance test on the same engine (Silero VAD + cleaner + GTCRN path)
    if (lang === 'ml') {
      const parts = [];
      const push = (a) => parts.push(a);
      push(addHum(new Float32Array(3 * SR), 0)); // hum only, 3 s
      push(new Float32Array(1 * SR));
      for (let k = 0; k < 3; k++) { const clap = new Float32Array(Math.round(0.045 * SR)); let s = 5; for (let i = 0; i < clap.length; i++) { s = (s * 1103515245 + 12345) >>> 0; clap[i] = (s / 2147483648 - 1) * 0.8 * Math.exp(-i / (0.012 * SR)); } push(clap); push(new Float32Array(Math.round(0.35 * SR))); }
      push(new Float32Array(1 * SR));
      for (let k = 0; k < 2; k++) { const th = new Float32Array(Math.round(0.09 * SR)); for (let i = 0; i < th.length; i++) th[i] = 0.6 * Math.sin((2 * Math.PI * 65 * i) / SR) * Math.exp(-i / (0.03 * SR)); push(th); push(new Float32Array(Math.round(0.5 * SR))); }
      const wn = new Float32Array(2 * SR); let s = 3; for (let i = 0; i < wn.length; i++) { s = (s * 1103515245 + 12345) >>> 0; wn[i] = (s / 2147483648 - 1) * 0.05; } push(wn); push(new Float32Array(1 * SR));
      const total = parts.reduce((a, p) => a + p.length, 0), audio = new Float32Array(total);
      let o = 0; for (const p of parts) { audio.set(p, o); o += p.length; }
      sink = []; clock = 0;
      for (let off = 0; off < audio.length; off += 4096) { clock = Math.min(audio.length, off + 4096) / SR; eng.pushChunk(audio.subarray(off, off + 4096)); await eng.settle(); }
      const d = sink; sink = null;
      const falseFinals = d.filter((e) => e.type === 'final' && e.text).length;
      const falsePartials = d.filter((e) => e.type === 'partial' && e.text).length;
      summary.disturbance = { seconds: +(audio.length / SR).toFixed(1), humOnlySec: 3, claps: 3, thumps: 2, whiteNoiseSec: 2, falsePartials, falseFinals };
      console.log(`Disturbance (hum, 3 claps, 2 thumps, white noise — ${(audio.length / SR).toFixed(1)} s): false partials ${falsePartials}, false phrases ${falseFinals}`);
    }
    await eng.stop();
  }

  // ---------------- 2. noise, hum, far-field (offline full-clip decode, same models and cleaner)
  const noiseClips = mlClips.slice(0, N_NOISE);
  if (noiseClips.length) {
    console.log('\n=== Noise / hum / far-field (Malayalam, offline full-clip, CER %) ===');
    const rec = recognizer('ml');
    const gtcrnFile = path.join(modelRoot, 'vad', 'gtcrn.onnx');
    let denoiser = null;
    try { denoiser = new sherpa.OfflineSpeechDenoiser({ model: { gtcrn: { model: gtcrnFile }, numThreads: 1, provider: 'cpu', debug: 0 } }); } catch (e) { console.log(`GTCRN not available: ${e.message}`); }
    const run = (audio, { denoise = false } = {}) => {
      const cleaned = new AudioCleaner({ sampleRate: SR }).process(audio);
      let x = cleaned;
      if (denoise && denoiser) {
        const out = denoiser.run({ samples: cleaned, sampleRate: SR })?.samples;
        if (out && out.length) { x = new Float32Array(cleaned.length); x.set(out.subarray(0, Math.min(out.length, cleaned.length))); }
      }
      const t0 = performance.now();
      const text = decodeWhole(rec, normalisePhrase(x));
      return { text, ms: performance.now() - t0 };
    };
    const cases = [
      ['clean', (a) => a, 'plain'],
      ['hum +17 dB (notch only)', (a) => addHum(a, 17), 'plain'],
      ['hum +17 dB (notch + GTCRN, auto)', (a) => addHum(a, 17), 'denoise'],
      ['white noise 10 dB SNR', (a) => addWhite(a, 10), 'plain'],
      ['far-field (room + 3.5 kHz + quiet)', (a) => farField(a), 'plain'],
      ['far-field + white 10 dB', (a) => addWhite(farField(a), 10), 'plain'],
    ];
    const table = {};
    for (const [name, make, mode] of cases) {
      let sum = 0, sumMs = 0; const cers = [];
      for (const clip of noiseClips) {
        const audio = make(readWav(clip.file));
        const r = run(audio, { denoise: mode === 'denoise' });
        const c = cer(clip.text, r.text); cers.push(+c.toFixed(3)); sum += c; sumMs += r.ms;
      }
      const avgC = sum / noiseClips.length, avgMs = sumMs / noiseClips.length;
      table[name] = { avgCer: +avgC.toFixed(3), avgMs: Math.round(avgMs), cers };
      console.log(`${name.padEnd(36)} CER ${pct(avgC).padStart(6)}   decode ${String(Math.round(avgMs)).padStart(5)} ms   [${cers.map((v) => pct(v)).join(', ')}]`);
    }
    const sample = readWav(noiseClips[0].file);
    console.log(`humScore: clean clip ${humScore(sample).toFixed(2)}, same clip with +17 dB hum ${humScore(addHum(sample, 17)).toFixed(2)} (GTCRN engages above 0.35)`);
    summary.noise = { clips: noiseClips.length, cases: table, humScoreClean: +humScore(sample).toFixed(2), humScoreHum17: +humScore(addHum(sample, 17)).toFixed(2) };
  } else console.log('\nNo FLEURS Malayalam clips: skipped noise tests.');

  // ---------------- 3. translation speed and samples
  console.log('\n=== Live caption translation (indic-translate-mini int8, 1 thread) ===');
  const tr = await MiniTranslator.load(path.join(modelRoot, 'itm'), { threads: 1 });
  const samples = [
    ['ml', 'en', 'കർത്താവ് എന്റെ ഇടയനാണ്'],
    ['ml', 'en', 'ദൈവം ലോകത്തെ അത്രയധികം സ്നേഹിച്ചു'],
    ['ml', 'en', 'യേശു ക്രിസ്തു രക്ഷകനാണ്'],
    ['ml', 'en', 'നമുക്ക് പ്രാർത്ഥിക്കാം'],
    ['en', 'ml', 'The Lord is my shepherd'],
    ['en', 'ml', 'Let us pray'],
    ['en', 'ml', 'God so loved the world'],
    ['en', 'ml', 'Jesus Christ is the savior'],
  ];
  const trRows = [];
  for (const [src, tgt, text] of samples) {
    const t0 = performance.now();
    let out = ''; try { out = await tr.translate(text, src, tgt, { split: true }); } catch (e) { out = `ERROR ${e.message}`; }
    const elapsed = Math.round(performance.now() - t0);
    trRows.push({ src, tgt, text, out, ms: elapsed });
    console.log(`${src}→${tgt} ${String(elapsed).padStart(3)} ms | ${text} → ${out}`);
  }
  summary.translation = { avgMs: Math.round(trRows.reduce((a, r) => a + r.ms, 0) / trRows.length), maxMs: Math.max(...trRows.map((r) => r.ms)), rows: trRows };
  console.log(`Translation: average ${summary.translation.avgMs} ms, slowest ${summary.translation.maxMs} ms per phrase`);

  if (jsonOut) { fs.writeFileSync(jsonOut, JSON.stringify(summary, null, 2)); console.log(`\nSaved ${jsonOut}`); }
  console.log('\nDone.');
}

main().catch((e) => { console.error(e); process.exit(1); });
