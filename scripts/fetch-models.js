#!/usr/bin/env node
// Downloads the speech (Whisper) and semantic-search models so Deepam Suite works with no internet.
//
//   npm run fetch-models                    -> default models into this computer's Deepam Suite data folder
//   npm run fetch-models -- --bundle        -> Whisper Small + Base + embeddings into ./models, packed into the installer
//   npm run fetch-models -- --model onnx-community/whisper-large-v3-turbo
//   npm run fetch-models -- --all           -> every speech model offered in Settings
//   npm run fetch-models -- --live          -> Live Beam AI models (Malayalam + English + captions + noise) ~870 MB
//   npm run fetch-models -- --live --bundle -> the same into ./models/live, packed into the installer
//
// Set HF_ENDPOINT to use a Hugging Face mirror. The app also caches models on first use automatically;
// this script is for machines that will be offline during services.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pipeline as streamPipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { ensureLiveModels } from '../src/main/live-models.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HF = (process.env.HF_ENDPOINT || 'https://huggingface.co').replace(/\/$/, '');

const SPEECH = ['onnx-community/whisper-small', 'onnx-community/whisper-base', 'onnx-community/whisper-large-v3-turbo'];
const EMBED = 'Xenova/multilingual-e5-small';
// Weights the app actually loads: WebGPU uses fp32 encoder + q4 decoder, CPU uses q8 ("_quantized"); embeddings use q8.
const SPEECH_ONNX = /^onnx\/(encoder_model(_quantized)?|decoder_model_merged_(q4|quantized))\.onnx(_data(_\d+)?)?$/;
const EMBED_ONNX = /^onnx\/model_quantized\.onnx$/;
const CONFIG = /^[^/]+\.json$/;

function userDataDir() {
  const name = 'Deepam Suite';
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), name);
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', name);
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), name);
}

function args() {
  const a = process.argv.slice(2);
  const out = { bundle: a.includes('--bundle'), all: a.includes('--all'), live: a.includes('--live'), models: [], noEmbed: a.includes('--no-embed') };
  for (let i = 0; i < a.length; i++) if (a[i] === '--model' && a[i + 1]) out.models.push(a[++i]);
  return out;
}

async function listFiles(repo) {
  const r = await fetch(`${HF}/api/models/${repo}/tree/main?recursive=true`);
  if (!r.ok) throw new Error(`Could not list ${repo}: HTTP ${r.status}`);
  return (await r.json()).filter((f) => f.type === 'file').map((f) => ({ path: f.path, size: f.lfs?.size ?? f.size ?? 0 }));
}

const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;

async function download(repo, file, dest) {
  const out = path.join(dest, repo, file.path);
  if (fs.existsSync(out) && file.size && fs.statSync(out).size === file.size) { console.log(`  ✓ ${file.path} (already downloaded)`); return; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = await fetch(`${HF}/${repo}/resolve/main/${file.path}`);
  if (!r.ok || !r.body) throw new Error(`${file.path}: HTTP ${r.status}`);
  const total = Number(r.headers.get('content-length')) || file.size;
  let done = 0, last = 0;
  const body = Readable.fromWeb(r.body);
  body.on('data', (c) => {
    done += c.length;
    if (process.stdout.isTTY && Date.now() - last > 300) { last = Date.now(); process.stdout.write(`\r  ↓ ${file.path} ${mb(done)} / ${mb(total)}   `); }
  });
  const tmp = `${out}.part`;
  await streamPipeline(body, fs.createWriteStream(tmp));
  fs.renameSync(tmp, out);
  if (process.stdout.isTTY) process.stdout.write('\r');
  console.log(`  ✓ ${file.path} ${mb(done)}                    `);
}

async function fetchRepo(repo, dest, onnxRe) {
  console.log(`\n${repo}`);
  const files = (await listFiles(repo)).filter((f) => CONFIG.test(f.path) || onnxRe.test(f.path));
  if (!files.some((f) => f.path.endsWith('.onnx'))) throw new Error(`${repo} has no ONNX weights the app can use.`);
  const total = files.reduce((a, f) => a + f.size, 0);
  console.log(`  ${files.length} files, ${mb(total)}`);
  for (const f of files) await download(repo, f, dest);
}

async function main() {
  const o = args();
  if (o.live) {
    const liveDest = o.bundle ? path.join(ROOT, 'models', 'live') : path.join(userDataDir(), 'live-models');
    const groups = ['vad', 'noise', 'ml', 'en', 'translate'];
    console.log(`Live Beam AI models (Malayalam + English + captions + noise filtering) → ${liveDest}`);
    let lastPct = -1;
    const r = await ensureLiveModels(liveDest, groups, {
      onProgress: (p) => {
        const pct = p.overallTotal ? Math.floor((p.overall / p.overallTotal) * 100) : 0;
        if (process.stdout.isTTY && pct !== lastPct) { lastPct = pct; process.stdout.write(`\r  ↓ ${p.file} — ${pct}% of ${mb(p.overallTotal)}   `); }
      },
    });
    if (process.stdout.isTTY) process.stdout.write('\r');
    console.log(`  ✓ Live Beam AI models ready in ${r.root} (${mb(r.totalBytes)} total)`);
    if (!o.bundle && !o.models.length) { console.log('\nDone. Deepam Suite will now load Live Beam AI without the internet.'); return; }
  }
  const dest = o.bundle ? path.join(ROOT, 'models') : path.join(userDataDir(), 'models');
  const speech = o.all ? SPEECH : o.models.length ? o.models : o.bundle ? SPEECH.slice(0, 2) : [SPEECH[0]];
  console.log(`Saving models to ${dest}`);
  for (const repo of speech) await fetchRepo(repo, dest, SPEECH_ONNX);
  if (!o.noEmbed) await fetchRepo(EMBED, dest, EMBED_ONNX);
  console.log('\nDone. Deepam Suite will now load these models without the internet.');
}

main().catch((e) => {
  console.error(`\nModel download failed: ${e.message}`);
  console.error('Check the internet connection (or set HF_ENDPOINT to a mirror) and run the command again; finished files are kept.');
  process.exit(1);
});
