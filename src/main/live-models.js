// Free local models for Live Beam AI (streaming listening on the CPU):
//   indicconformer-ml  AI4Bharat IndicConformer Malayalam 120M, int8 (MIT)      ~138 MB
//   parakeet-v3-en     NVIDIA Parakeet TDT 0.6B v3, int8 (CC-BY-4.0)            ~672 MB
//   itm                indic-translate-mini int8, English <-> 11 Indian languages ~62 MB
//   vad                Silero VAD v5 (MIT) and GTCRN speech denoiser (MIT)      ~1.2 MB
// They are downloaded once (or packed into the installer) and then work with no internet.
import fs from 'node:fs';
import path from 'node:path';

const HF = (process.env.HF_ENDPOINT || 'https://huggingface.co').replace(/\/$/, '');

export const LIVE_MODEL_FILES = [
  // voice activity: ignores hum, claps, thumps and other disturbance
  { group: 'vad', file: 'vad/silero_vad.onnx', url: `${HF}/R4kSo1997/sherpa-onnx-silero-vad-v5/resolve/main/silero_vad.onnx`, size: 643854, sha256: null },
  // speech denoiser (used automatically when hum is heard; also helps a loudspeaker room)
  { group: 'noise', file: 'vad/gtcrn.onnx', url: 'https://github.com/Xiaobin-Rong/gtcrn/raw/refs/heads/main/stream/onnx_models/gtcrn_simple.onnx', size: 535190, patchGtcrn: true },
  // Malayalam (and mixed Malayalam-English) speech recognition
  { group: 'ml', file: 'indicconformer-ml/model.int8.onnx', url: `${HF}/akm9191/sherpa-onnx-indicconformer-ml-int8/resolve/main/model.int8.onnx`, size: 137677591 },
  { group: 'ml', file: 'indicconformer-ml/tokens.txt', url: `${HF}/akm9191/sherpa-onnx-indicconformer-ml-int8/resolve/main/tokens.txt`, size: 2823 },
  // English speech recognition (also the strongest open model on accented English on a CPU)
  { group: 'en', file: 'parakeet-v3-en/encoder.int8.onnx', url: `${HF}/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/encoder.int8.onnx`, size: 653312901 },
  { group: 'en', file: 'parakeet-v3-en/decoder.int8.onnx', url: `${HF}/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/decoder.int8.onnx`, size: 11845274 },
  { group: 'en', file: 'parakeet-v3-en/joiner.int8.onnx', url: `${HF}/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/joiner.int8.onnx`, size: 6355277 },
  { group: 'en', file: 'parakeet-v3-en/tokens.txt', url: `${HF}/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/tokens.txt`, size: 93939 },
  // live caption translation
  { group: 'translate', file: 'itm/manifest.json', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/manifest.json`, size: 1349 },
  { group: 'translate', file: 'itm/encoder.onnx', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/encoder.onnx`, size: 30717715 },
  { group: 'translate', file: 'itm/decoder_side0.onnx', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/decoder_side0.onnx`, size: 6364405 },
  { group: 'translate', file: 'itm/decoder_side1.onnx', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/decoder_side1.onnx`, size: 6364405 },
  { group: 'translate', file: 'itm/outproj.onnx', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/outproj.onnx`, size: 8256575 },
  { group: 'translate', file: 'itm/embed_q.npy', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/embed_q.npy`, size: 8192128 },
  { group: 'translate', file: 'itm/embed_scale.npy', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/embed_scale.npy`, size: 64128 },
  { group: 'translate', file: 'itm/slice_ids.npy', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/slice_ids.npy`, size: 128128 },
  { group: 'translate', file: 'itm/tokenizer/spm.vocab', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/tokenizer/spm.vocab`, size: 375038 },
  { group: 'translate', file: 'itm/tokenizer/tokenizer.json', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/tokenizer/tokenizer.json`, size: 1345 },
  { group: 'translate', file: 'itm/tokenizer/masks.json', url: `${HF}/sulabhkatiyar/indic-translate-mini/resolve/main/tokenizer/masks.json`, size: 1076317 },
];

/** Groups of model files needed for a language and caption choice. */
export function modelGroups({ lang = 'ml', captions = 'off' } = {}) {
  const groups = new Set(['vad', 'noise']);
  if (lang === 'en') groups.add('en');
  else if (lang === 'auto') { groups.add('ml'); groups.add('en'); }
  else groups.add('ml');
  if (captions === 'english' || captions === 'malayalam') groups.add('translate');
  return [...groups];
}

export function liveModelRoots({ userData, appRoot, resourcesPath } = {}) {
  const roots = [];
  if (process.env.DEEPAM_LIVE_MODELS) roots.push(process.env.DEEPAM_LIVE_MODELS);
  if (userData) roots.push(path.join(userData, 'live-models'));
  if (resourcesPath) roots.push(path.join(resourcesPath, 'models', 'live'));
  if (appRoot) roots.push(path.join(appRoot, 'models', 'live'));
  return roots;
}

/** Files still missing under a root for the chosen groups. */
export function missingLiveFiles(root, groups) {
  const want = new Set(groups);
  return LIVE_MODEL_FILES.filter((f) => want.has(f.group)).filter((f) => {
    const p = path.join(root, f.file);
    try { const st = fs.statSync(p); return !st.size || (f.size && st.size !== f.size && !f.patchGtcrn && !f.url.startsWith('https://github.com')); } catch { return true; }
  });
}

export function liveModelsReady(root, groups) { return missingLiveFiles(root, groups).length === 0; }

/** Find the first root that already has every file for these groups. */
export function findLiveModelRoot(roots, groups) {
  for (const root of roots) if (liveModelsReady(root, groups)) return root;
  return null;
}

/** Protobuf helpers: add the small metadata block sherpa-onnx looks for to the GTCRN ONNX file. */
function varint(n) { const out = []; do { let b = n & 0x7f; n = Math.floor(n / 128); if (n) b |= 0x80; out.push(b); } while (n); return Buffer.from(out); }
function lenField(num, buf) { return Buffer.concat([varint((num << 3) | 2), varint(buf.length), buf]); }
function strField(num, s) { return lenField(num, Buffer.from(String(s), 'utf8')); }

/** Append ONNX metadata_props (field 14) to a raw model: model_type=gtcrn, shapes and sample rate. */
export function patchGtcrn(raw) {
  const md = {
    model_type: 'gtcrn', version: 1, sample_rate: 16000,
    conv_cache_shape: '2,1,16,16,33', tra_cache_shape: '2,3,1,1,16', inter_cache_shape: '2,1,33,16',
    n_fft: 512, hop_length: 256, window_length: 512, window_type: 'hann_sqrt',
    comment: 'gtcrn_simple (metadata added by Deepam Suite)',
  };
  const extra = Object.entries(md).map(([k, v]) => lenField(14, Buffer.concat([strField(1, k), strField(2, v)])));
  return Buffer.concat([raw, ...extra]);
}

async function downloadOne(item, dest, onBytes) {
  const res = await fetch(item.url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`${item.file}: HTTP ${res.status}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.part`;
  const length = Number(res.headers.get('content-length')) || item.size || 0;
  let done = 0, lastReport = 0;
  const out = fs.createWriteStream(tmp);
  const reader = res.body.getReader();
  try {
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      done += value.length;
      if (!out.write(value)) await new Promise((r) => out.once('drain', r));
      if (onBytes && Date.now() - lastReport > 200) { lastReport = Date.now(); onBytes(done, length); }
    }
    await new Promise((res2, rej) => out.end((e) => (e ? rej(e) : res2())));
    if (item.patchGtcrn) {
      const raw = fs.readFileSync(tmp);
      fs.writeFileSync(dest, patchGtcrn(raw));
      fs.unlinkSync(tmp);
    } else fs.renameSync(tmp, dest);
    onBytes?.(done, done);
  } catch (e) {
    try { out.destroy(); fs.unlinkSync(tmp); } catch { /* ignore */ }
    throw e;
  }
}

/**
 * Download any missing model files into root. onProgress gets
 * { file, loaded, total, overall, overallTotal } in bytes.
 */
export async function ensureLiveModels(root, groups, { onProgress, signal } = {}) {
  const files = LIVE_MODEL_FILES.filter((f) => groups.includes(f.group));
  const missing = missingLiveFiles(root, groups);
  const totalAll = files.reduce((a, f) => a + (f.size || 0), 0);
  let baseDone = 0;
  for (const f of files) {
    if (missing.includes(f)) continue;
    let st = 0; try { st = fs.statSync(path.join(root, f.file)).size; } catch { /* ignore */ }
    baseDone += Math.max(st, 0);
  }
  let current = { loaded: 0, total: 0 };
  const report = (file) => onProgress?.({ file: file.file, loaded: current.loaded, total: current.total, overall: baseDone + current.loaded, overallTotal: totalAll });
  for (const item of missing) {
    if (signal?.aborted) throw new Error('Download cancelled');
    current = { loaded: 0, total: item.size || 0 };
    const dest = path.join(root, item.file);
    report(item);
    await downloadOne(item, dest, (done, length) => { current = { loaded: done, total: length || item.size || 0 }; report(item); });
    baseDone += current.loaded;
    report(item);
  }
  return { root, downloaded: missing.length, totalBytes: totalAll };
}
