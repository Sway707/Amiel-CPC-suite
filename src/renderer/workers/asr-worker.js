// Speech recognition (Whisper) and sentence embeddings, run fully on this computer.
// Uses WebGPU when the graphics card supports it, otherwise multithreaded WebAssembly.
// Models built into the app (/models/) are used first; any other model downloads once and is cached.
import { pipeline, env } from '../../../node_modules/@huggingface/transformers/dist/transformers.js';

const ORT = '/node_modules/onnxruntime-web/dist/';
env.backends.onnx.wasm.wasmPaths = { mjs: `${ORT}ort-wasm-simd-threaded.asyncify.mjs`, wasm: `${ORT}ort-wasm-simd-threaded.asyncify.wasm` };
env.backends.onnx.wasm.numThreads = Math.max(1, Math.min(8, (self.navigator?.hardwareConcurrency || 4) - 1));
env.allowLocalModels = true;
env.localModelPath = '/models/';
env.allowRemoteModels = true;

let asr = null, asrKey = '';
let embedder = null;

async function hasWebGPU() {
  try { return !!(self.navigator?.gpu && (await self.navigator.gpu.requestAdapter())); } catch { return false; }
}

function progress(kind) {
  const files = {};
  return (p) => {
    if (p.status === 'progress' && p.file) {
      files[p.file] = { loaded: p.loaded || 0, total: p.total || 0 };
      const tot = Object.values(files).reduce((a, f) => a + f.total, 0);
      const done = Object.values(files).reduce((a, f) => a + f.loaded, 0);
      self.postMessage({ type: 'progress', kind, pct: tot ? Math.round((done / tot) * 100) : 0, mb: Math.round(tot / 1e6) });
    }
  };
}

async function loadAsr({ model, device }) {
  const key = `${model}|${device}`;
  if (asr && asrKey === key) return asr;
  asr = null;
  let dev = device;
  if (dev === 'auto') dev = (await hasWebGPU()) ? 'webgpu' : 'wasm';
  self.postMessage({ type: 'status', status: 'loading', device: dev, model });
  const opts = { device: dev, progress_callback: progress('asr') };
  // WebGPU: fp32 encoder + q4 decoder is a good speed/quality balance; WASM: q8 everywhere.
  // Moonshine (English only) is small enough to run fp32 on the GPU.
  opts.dtype = dev === 'webgpu' ? (/moonshine/i.test(model) ? 'fp32' : { encoder_model: 'fp32', decoder_model_merged: 'q4' }) : 'q8';
  try {
    asr = await pipeline('automatic-speech-recognition', model, opts);
  } catch (e) {
    if (dev === 'webgpu') {
      self.postMessage({ type: 'status', status: 'fallback', message: `WebGPU failed (${e.message}); using CPU.` });
      asr = await pipeline('automatic-speech-recognition', model, { device: 'wasm', dtype: 'q8', progress_callback: progress('asr') });
      dev = 'wasm';
    } else throw e;
  }
  asrKey = key;
  self.postMessage({ type: 'status', status: 'ready', device: dev, model });
  return asr;
}

const LANG = { ml: 'malayalam', en: 'english', auto: null };

async function transcribe({ id, audio, language, task, prompt, model }) {
  const started = performance.now();
  const secs = audio.length / 16000;
  const isWhisper = !/moonshine/i.test(asrKey);
  // Bound the output length: on noise Whisper can loop to its 448-token limit, which is the main
  // cause of multi-second stalls. Malayalam script needs more tokens per second than English.
  const perSec = language === 'en' ? 9 : 26;
  const opts = { max_new_tokens: Math.min(440, Math.ceil(16 + secs * perSec)) };
  if (isWhisper) {
    Object.assign(opts, { task: task || 'transcribe', return_timestamps: false });
    const l = LANG[language];
    if (l) opts.language = l;
    if (prompt && asr.tokenizer) {
      try {
        // keep the prompt short enough that prompt + answer fit Whisper's 448-token window
        const ids = Array.from(asr.tokenizer(prompt, { add_special_tokens: false }).input_ids, Number).slice(-120);
        opts.prompt_ids = ids;
        opts.max_new_tokens = Math.min(opts.max_new_tokens, 440 - ids.length);
      } catch { /* older models */ }
    }
  } else if (task === 'translate') { self.postMessage({ type: 'result', id, text: '', task, ms: 0 }); return; }
  const out = await asr(audio, opts);
  let text = (Array.isArray(out) ? out[0]?.text : out?.text) || '';
  text = cleanHallucinations(text);
  self.postMessage({ type: 'result', id, text, task: opts.task || 'transcribe', ms: Math.round(performance.now() - started) });
}

// Whisper sometimes invents stock phrases on silence/music; drop those.
const JUNK = [/^\s*(thank you\.?|thanks for watching!?|subtitles by.*|you)\s*$/i, /^\s*[\[(][^)\]]*(music|silence|applause|സംഗീതം)[^)\]]*[\])]\s*$/i, /^[\s.,!?♪-]*$/];
function cleanHallucinations(t) {
  const s = t.replace(/\s+/g, ' ').trim();
  if (JUNK.some((r) => r.test(s))) return '';
  // collapse a phrase repeated 3+ times
  return s.replace(/(\b.{6,60}?)(?:\s*\1){2,}/g, '$1');
}

async function loadEmbedder(model) {
  if (embedder) return embedder;
  // The embedding model is small: q8 on the CPU is fast enough and keeps the bundled copy to one file.
  embedder = await pipeline('feature-extraction', model, { device: 'wasm', dtype: 'q8', progress_callback: progress('embed') });
  return embedder;
}

async function embed({ id, texts, model }) {
  const e = await loadEmbedder(model);
  const out = await e(texts, { pooling: 'mean', normalize: true });
  const dim = out.dims[out.dims.length - 1];
  self.postMessage({ type: 'embeddings', id, dim, data: out.data }, [out.data.buffer]);
}

self.onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === 'load') await loadAsr(m);
    else if (m.type === 'transcribe') { if (!asr) await loadAsr(m); await transcribe(m); }
    else if (m.type === 'embed') await embed(m);
  } catch (e) {
    self.postMessage({ type: 'error', id: m.id, kind: m.type, message: e?.message || String(e) });
  }
};
