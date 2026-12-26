// Live Beam AI: local streaming listening on the CPU.
//
//   microphone → hum filter → voice detection → growing phrase decoded every ~1.2 s
//              → partial words straight away, final words at a short pause or, when the phrase
//                gets long, at a word boundary from the model's token timestamps
//              → live translation for the lower third (English <-> Malayalam)
//
// Models (all free, downloaded once, then offline):
//   Malayalam  AI4Bharat IndicConformer 120M int8 (sherpa-onnx) — about 8x faster than live on 2 cores
//   English    NVIDIA Parakeet TDT 0.6B v3 int8 (sherpa-onnx) — strong with heavy accents, punctuates
//   Translation indic-translate-mini int8 (ONNX Runtime) — 10-150 ms a sentence on a CPU
//   Listening  Silero VAD (ignores hum, claps and thumps) + GTCRN denoiser when hum is detected
//
// This file has no Electron imports, so the stress tests can run it directly in Node.
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import { AudioCleaner, humScore, normalisePhrase, rms } from '../shared/audio-clean.js';
import { MiniTranslator } from './translate-mini.js';
import { SileroVad, loadSileroVad } from './silero-vad.js';

const require = createRequire(import.meta.url);
const SR = 16000;
const CUT_LEAD_SEC = 0.24; // audio kept before the next word when a phrase is cut at a word boundary
const TAIL_PAD_SEC = 0.5; // silence added after each phrase so the Malayalam model finishes its last word
const MAX_ML_SEC = 8, MAX_EN_SEC = 9; // phrase length limits (all audio, including silence in front)
const SOFT_ML_SEC = 6, SOFT_EN_SEC = 5.5; // after this, a quiet gap ends the phrase

/** Drop non-speech labels and runaway repeats; keep real words (even "thank you"). */
export function cleanFinalText(text) {
  let s = String(text || '').replace(/\s+/g, ' ').trim();
  s = s.replace(/^\s*[[(][^)\]]*(music|silence|applause|സംഗീതം|സൈലൻസ്)[^)\]]*[\])]\s*$/i, '').trim();
  if (/^[\s.,!?;:'"♪\-–—]*$/.test(s)) return '';
  // "and he said and he said and he said" → once (Unicode-safe: no \b, which is ASCII-only)
  s = s.replace(/(^|\s)(.{6,60}?)(?:\s+\2){2,}(?=\s|$)/gu, '$1$2');
  // a word stuck on repeat ("the the the the", "ആമേൻ ആമേൻ …")
  s = s.replace(/(^|\s)(\S+)(?:\s+\2){3,}(?=\s|$)/gu, '$1$2');
  return s.trim();
}

/** Share of letters that are Malayalam script. */
export function malayalamRatio(text) {
  const letters = (String(text || '').match(/\p{L}/gu) || []);
  if (!letters.length) return 0;
  const ml = letters.filter((c) => c >= '\u0D00' && c <= '\u0D7F').length;
  return ml / letters.length;
}

// Most frequent English function words. Parakeet's output for real English is full of these;
// its output for Malayalam speech is a sound-alike transliteration with almost none
// (measured on FLEURS: English 0.35-0.67, Malayalam 0.00-0.15).
const COMMON_EN = new Set(('the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us is was are were been has had did does said says unto thou thee thy shall let').split(' '));

/** Share of Latin words that are very common English words. */
export function englishScore(text) {
  const words = (String(text || '').toLowerCase().match(/[a-z']+/g) || []);
  if (!words.length) return { score: 0, hits: 0, words: 0 };
  let hits = 0;
  for (const w of words) if (COMMON_EN.has(w)) hits++;
  return { score: hits / words.length, hits, words: words.length };
}

/** True when Parakeet's text is fluent English rather than Malayalam written in Latin letters. */
export function likelyEnglish(text) {
  const s = englishScore(text);
  return s.words >= 3 && s.hits >= 2 && s.score >= 0.24;
}

/** Last n words of a sentence (for translating the unfinished end while someone speaks). */
export function tailWords(text, n = 28) {
  const w = String(text || '').trim().split(/\s+/).filter(Boolean);
  return w.slice(-n).join(' ');
}

/** Start indexes of word tokens: a token with a leading space, the first token, or the token after a space token. */
export function wordStarts(tokens) {
  const out = [];
  let seen = false;
  for (let i = 0; i < (tokens?.length || 0); i++) {
    const t = String(tokens[i] ?? '');
    if (!t.trim()) continue; // a standalone space token marks a gap between words
    const prev = i > 0 ? String(tokens[i - 1] ?? '') : '';
    if (!seen || /^\s/.test(t) || /\s$/.test(prev) || !prev.trim()) out.push(i);
    seen = true;
  }
  return out;
}

/**
 * Remove the start of a decode that repeats the end of the phrase before it. After a length cut,
 * the next phrase starts CUT_LEAD_SEC before the first new word, so the model may read the tail of
 * the old word as word pieces without a leading space; drop those pieces up to the first new word.
 */
export function trimLeadTokens(tokens, timestamps, leadSec = 0) {
  let toks = Array.isArray(tokens) ? tokens : [];
  let ts = Array.isArray(timestamps) ? timestamps : [];
  if (!(leadSec > 0) || toks.length !== ts.length || !toks.length) return { tokens: toks, timestamps: ts, dropped: 0 };
  let first = 0;
  while (first < toks.length && !String(toks[first] ?? '').trim()) first++;
  const afterSpace = first > 0 && !String(toks[first - 1] ?? '').trim();
  if (first < toks.length && !afterSpace && !/^\s/.test(String(toks[first]))) {
    let j = first;
    while (j < toks.length && !/^\s/.test(String(toks[j] ?? ''))) j++;
    if (j < toks.length) { toks = toks.slice(j); ts = ts.slice(j); return { tokens: toks, timestamps: ts, dropped: j }; }
  }
  return { tokens: toks, timestamps: ts, dropped: 0 };
}

/**
 * Choose where to cut a phrase from the model's token timestamps, always at the start of a word.
 * The left phrase keeps every word before that word. The next phrase starts `leadSec` before it,
 * so the next word is heard in full: no word is cut in half, sent twice, or lost.
 */
export function planTokenCut({ tokens, timestamps, audioSec, softSec = 6, leadSec = CUT_LEAD_SEC, minRightSec = 0.3 }) {
  if (!Array.isArray(tokens) || !Array.isArray(timestamps) || tokens.length !== timestamps.length || tokens.length < 2 || !(audioSec > 0)) return null;
  const starts = wordStarts(tokens);
  const pick = (minCut) => {
    let best = -1;
    for (const i of starts) {
      if (i <= 0) continue;
      const t = Number(timestamps[i]);
      if (!Number.isFinite(t)) continue;
      const cut = t - leadSec;
      if (cut < minCut || cut > audioSec - minRightSec) continue;
      if (best < 0 || t >= Number(timestamps[best])) best = i;
    }
    return best;
  };
  // Prefer a word boundary after softSec seconds. A very long word can push it later; if the phrase
  // has no boundary there, take the latest boundary that leaves enough audio for the next phrase.
  let b = pick(softSec);
  if (b < 0) b = pick(Math.min(Math.max(2, softSec * 0.5), Math.max(0, audioSec - minRightSec - 0.5)));
  if (b < 0) return null;
  const leftText = cleanFinalText(tokens.slice(0, b).join(''));
  if (!leftText) return null;
  const cutSample = Math.max(0, Math.round((Number(timestamps[b]) - leadSec) * SR));
  return { boundary: b, cutSample, leftText, nextWordAt: Number(timestamps[b]) };
}

/** Split audio into engine-sized chunks and measure the level of each chunk. */
function chunkAudio(audio) {
  const chunks = [], energy = [];
  for (let o = 0; o < audio.length; o += 4096) {
    const c = audio.subarray(o, Math.min(audio.length, o + 4096));
    chunks.push(c); energy.push(rms(c));
  }
  return { chunks, energy };
}

export function concatAudio(chunks) {
  let n = 0; for (const c of chunks) n += c.length;
  const out = new Float32Array(n);
  let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

function sherpa() { return require('sherpa-onnx-node'); }

function makeRecognizer(kind, root, threads) {
  const s = sherpa();
  const featConfig = { sampleRate: SR, featureDim: 80 };
  if (kind === 'en') {
    const dir = path.join(root, 'parakeet-v3-en');
    return new s.OfflineRecognizer({
      featConfig,
      modelConfig: {
        transducer: { encoder: path.join(dir, 'encoder.int8.onnx'), decoder: path.join(dir, 'decoder.int8.onnx'), joiner: path.join(dir, 'joiner.int8.onnx') },
        modelType: 'nemo_transducer', tokens: path.join(dir, 'tokens.txt'), numThreads: threads, provider: 'cpu', debug: 0,
      },
    });
  }
  const dir = path.join(root, 'indicconformer-ml');
  return new s.OfflineRecognizer({
    featConfig,
    modelConfig: { nemoCtc: { model: path.join(dir, 'model.int8.onnx') }, tokens: path.join(dir, 'tokens.txt'), numThreads: threads, provider: 'cpu', debug: 0 },
  });
}

function makeDenoiser(root) {
  const file = path.join(root, 'vad', 'gtcrn.onnx');
  if (!fs.existsSync(file)) return null;
  try {
    const s = sherpa();
    return new s.OfflineSpeechDenoiser({ model: { gtcrn: { model: file }, numThreads: 1, provider: 'cpu', debug: 0 } });
  } catch { return null; }
}

export class LiveBeamEngine {
  /**
   * @param {object} o
   * @param {string} [o.root]   folder holding indicconformer-ml, parakeet-v3-en, itm, vad
   * @param {(ev:object)=>void} [o.onEvent]
   * @param {number} [o.threads]
   * @param {object} [o.deps]   test hooks: { vad, recognizers:{ml,en}, translator, denoiser, transcribe }
   */
  constructor({ root = '', onEvent = () => {}, threads = Math.max(1, Math.min(4, os.cpus().length)), deps = null } = {}) {
    this.root = root; this.onEvent = onEvent; this.threads = threads; this.injected = !!deps; this.deps = deps;
    this.running = false; this.seg = null; this.pre = []; this.preEnergy = []; this.preSamples = 0; this.segId = 0;
    this.queue = []; this._pumping = null;
    this.humParts = []; this.humLen = 0; this.humCheck = 0; this.humSmooth = 0; this.humOn = false;
    this._starting = false; this._cancelled = false;
    this._finalJobs = new Set();
    this.lastMs = 0; this.lastPartial = null;
    this._trPromise = null; this._trSrc = ''; this._trTarget = ''; this._trText = '';
  }

  emit(ev) { try { this.onEvent(ev); } catch { /* listener must not break listening */ } }

  async _loadDeps() {
    const d = {};
    this.emit({ type: 'status', status: 'loading', message: 'Loading voice detector…' });
    d.vad = new SileroVad(await loadSileroVad(path.join(this.root, 'vad', 'silero_vad.onnx')));
    d.recognizers = {};
    d.denoiser = this.opts.denoise === 'off' ? null : makeDenoiser(this.root);
    if (this.opts.captions === 'english' || this.opts.captions === 'malayalam') {
      const dir = path.join(this.root, 'itm');
      this.emit({ type: 'status', status: 'loading', message: 'Loading translator…' });
      d.translator = await MiniTranslator.load(dir, { threads: 1 });
    } else d.translator = null;
    return d;
  }

  _recognizer(lang) {
    if (this.injected) {
      const r = this.deps.recognizers?.[lang];
      if (!r) throw new Error(`No ${lang} recogniser (test)`);
      return r;
    }
    if (!this.deps.recognizers) this.deps.recognizers = {};
    if (!this.deps.recognizers[lang]) {
      this.emit({ type: 'status', status: 'loading', message: lang === 'en' ? 'Loading Parakeet English…' : 'Loading IndicConformer Malayalam…' });
      // the constructor is synchronous; yield once so the status line reaches the window first
      this.deps.recognizers[lang] = makeRecognizer(lang, this.root, this.threads);
    }
    return this.deps.recognizers[lang];
  }

  async start(opts = {}) {
    if (this.running || this._starting) return;
    this._starting = true; this._cancelled = false;
    try {
      this.opts = { lang: opts.lang || 'ml', captions: opts.captions || 'off', denoise: opts.denoise || 'auto' };
      this.running = false; this.seg = null; this.pre = []; this.preEnergy = []; this.preSamples = 0;
      this.queue = []; this._pumping = null;
      this.humParts = []; this.humLen = 0; this.humCheck = 0; this.humSmooth = 0; this.humOn = false;
      this.cleaner = new AudioCleaner({ sampleRate: SR });
      this.lastPartial = null; this._trSrc = ''; this._trText = ''; this._trTarget = '';
      this.emit({ type: 'status', status: 'loading', message: 'Loading Live Beam AI…' });
      if (!this.deps) this.deps = await this._loadDeps();
      if (this._cancelled) return; // stop() was called while loading
      // load recognisers now so the first phrase is not delayed
      if (!this.injected) {
        this._recognizer(this.opts.lang === 'en' ? 'en' : 'ml');
        if (this.opts.lang === 'auto') this._recognizer('en');
        // One short decode with each model: the first decode after loading is slower than the rest,
        // and doing it here keeps the first live phrase quick.
        try {
          const warm = new Float32Array(SR);
          for (let i = 0; i < warm.length; i++) warm[i] = 0.05 * Math.sin((2 * Math.PI * 300 * i) / SR);
          const kinds = this.opts.lang === 'en' ? ['en'] : this.opts.lang === 'auto' ? ['ml', 'en'] : ['ml'];
          for (const k of kinds) { if (this.deps.recognizers?.[k]) this._transcribe(warm, k, false); }
        } catch { /* warm-up is best effort */ }
      }
      await new Promise((r) => setImmediate(r));
      if (this._cancelled) return; // stop() was called while the models warmed up
      this.running = true;
      this.emit({
        type: 'status', status: 'ready', engine: 'live',
        models: this.opts.lang === 'en' ? 'Parakeet English' : this.opts.lang === 'auto' ? 'IndicConformer + Parakeet' : 'IndicConformer Malayalam',
        translator: !!this.deps.translator,
      });
    } finally { this._starting = false; }
  }

  _pushHum(chunk) {
    this.humParts.push(chunk); this.humLen += chunk.length;
    while (this.humParts.length > 1 && this.humLen - this.humParts[0].length >= SR) { this.humLen -= this.humParts.shift().length; }
    this.humCheck += chunk.length;
    if (this.humCheck >= SR / 2 && this.humLen >= SR * 0.5) {
      this.humCheck = 0;
      const recent = this.humLen <= SR ? concatAudio(this.humParts) : concatAudio(this.humParts).subarray(-SR);
      const sc = humScore(recent, SR);
      this.humSmooth = this.humSmooth ? this.humSmooth * 0.6 + sc * 0.4 : sc;
      this.humOn = this.humSmooth > 0.35;
    }
  }

  _newSeg(init = null) {
    const seg = { id: ++this.segId, chunks: [], energy: [], len: 0, lang: null, lead: 0, lastDecodeLen: 0, avgDecode: 0, decoding: false, want: false, lastText: '', lastMs: 0 };
    if (init) {
      seg.chunks = init.chunks || []; seg.energy = init.energy || []; seg.len = init.len || 0;
      seg.lang = init.lang || null; seg.lead = init.lead || 0;
    }
    return seg;
  }

  /** One microphone chunk (any length, 16 kHz mono, raw from the microphone). */
  pushChunk(input) {
    if (!this.running) return;
    const chunk = input instanceof Float32Array ? input : new Float32Array(input);
    if (!chunk.length) return;
    this._pushHum(chunk);
    this.queue.push(chunk);
    this._pump();
  }

  /** Process queued chunks in order. The voice detector is async (ONNX Runtime), so this runs one at a time. */
  _pump() {
    if (this._pumping) return;
    this._pumping = (async () => {
      try {
        while (this.running && this.queue.length) {
          const chunk = this.queue.shift();
          const cleaned = this.cleaner.process(chunk);
          await this.deps.vad.acceptWaveform(cleaned);
          const active = !!this.deps.vad.isDetected();
          this.emit({ type: 'level', level: Math.min(1, rms(chunk) * 12), voiced: active || !!this.seg, hum: this.humOn });
          if (!this.running) break;
          this._afterVoice(chunk, cleaned, active);
        }
      } catch (e) {
        this.queue.length = 0;
        this.emit({ type: 'error', message: `Voice detector: ${e.message}`, soft: true });
      } finally {
        this._pumping = null;
      }
    })();
  }

  /** Mean level of the recent chunks (speech level for the quiet-gap test). */
  _recentLevel(seg) {
    const n = seg.energy.length;
    if (!n) return 0;
    const from = Math.max(0, n - 21);
    let sum = 0;
    for (let i = from; i < n; i++) sum += seg.energy[i];
    return sum / (n - from);
  }

  /** True when this chunk is a quiet gap between words (far quieter than the speech around it). */
  _isGap(seg, level) {
    const avg = this._recentLevel(seg);
    return avg > 0 && level < Math.max(0.0008, avg * 0.35);
  }

  _afterVoice(chunk, cleaned, active) {
    const level = rms(cleaned);
    if (!this.seg) {
      // Keep the last 2.5 seconds before speech is detected: the voice detector can start a little
      // late on soft or noisy first syllables, and this audio is then part of the phrase so no
      // word is lost. Decoding some silence in front is harmless for both speech models.
      this.pre.push(cleaned); this.preEnergy.push(level); this.preSamples += cleaned.length;
      while (this.pre.length > 1 && this.preSamples - this.pre[0].length >= Math.round(SR * 2.5)) {
        this.preSamples -= this.pre.shift().length; this.preEnergy.shift();
      }
      if (!active) return;
      const seg = this._newSeg({ chunks: this.pre.slice(), energy: this.preEnergy.slice(), len: this.preSamples });
      this.pre = []; this.preEnergy = []; this.preSamples = 0;
      this.seg = seg;
      this._schedule(seg);
      return;
    }

    const seg = this.seg;
    seg.chunks.push(cleaned); seg.energy.push(level); seg.len += cleaned.length;
    if (active) {
      const lang = seg.lang || (this.opts.lang === 'en' ? 'en' : 'ml');
      const maxSec = lang === 'en' ? MAX_EN_SEC : MAX_ML_SEC;
      const softSec = lang === 'en' ? SOFT_EN_SEC : SOFT_ML_SEC;
      // Limits count all the audio in the phrase, including the pre-roll, so a phrase never grows
      // long enough for the speech model to lose the words at its start.
      // After a long stretch, end at a quiet gap (a breath or between words).
      if (seg.len >= softSec * SR && this._isGap(seg, level)) { this._endAtGap(seg); return; }
      // Hard limit: cut at the start of a word from the model's timestamps. The next phrase starts
      // just before the first word it has not shown yet, so no word is split, repeated or lost.
      if (seg.len >= maxSec * SR) { this._cutAtLimit(seg, softSec); return; }
      this._schedule(seg);
    } else {
      this._finalize(seg, 'pause');
    }
  }

  /** End a phrase at a quiet gap while someone is still speaking (no voice-detector reset). */
  _endAtGap(seg) {
    if (this.seg === seg) this.seg = null;
    return this._runFinal(seg, concatAudio(seg.chunks), 'length');
  }

  /**
   * Cut a phrase at its hard length limit. Decode it once with token timestamps, choose a word
   * boundary near the end, emit the words before it, and start the next phrase at the audio just
   * before that word. The word and the words after it are decoded again in full by the next phrase.
   */
  _cutAtLimit(seg, softSec) {
    const audio = concatAudio(seg.chunks);
    const audioSec = audio.length / SR;
    let res = null, ms = 0;
    const t0 = performance.now();
    try { res = this._decodeSmart(seg, audio, true); ms = performance.now() - t0; }
    catch (e) { this.emit({ type: 'error', message: `Speech engine: ${e.message}`, soft: true }); }
    if (res && res.tokens?.length && res.timestamps?.length === res.tokens.length) {
      const plan = planTokenCut({ tokens: res.tokens, timestamps: res.timestamps, audioSec, softSec, leadSec: CUT_LEAD_SEC });
      if (plan && plan.cutSample > 0 && audio.length - plan.cutSample >= Math.round(SR * 0.1)) {
        if (this.seg === seg) this.seg = null;
        this.lastMs = ms;
        const nextAudio = audio.subarray(plan.cutSample);
        const { chunks, energy } = chunkAudio(nextAudio);
        const next = this._newSeg({ chunks, energy, len: nextAudio.length, lang: seg.lang, lead: CUT_LEAD_SEC });
        // Start the final of this phrase first so its words show before the next phrase's partials.
        this._runFinal(seg, audio, 'length', { text: plan.leftText, lang: res.lang, ms });
        this.seg = next;
        this._schedule(next);
        return;
      }
    }
    // No usable word timing (test models or no timings): cut at the quietest boundary near the end.
    this._splitAtGap(seg);
  }

  /**
   * Fallback length cut: the quietest chunk boundary in the last 2 seconds. The next phrase starts
   * at that boundary without overlap.
   */
  _splitAtGap(seg) {
    const n = seg.chunks.length;
    const minLeft = Math.max(Math.round(SR * 2.5), seg.len - Math.round(SR * 2));
    let best = -1, bestScore = Infinity, prefix = 0;
    for (let k = 1; k < n; k++) {
      prefix += seg.chunks[k - 1].length;
      if (prefix < minLeft) continue;
      // Prefer a cut just before a quiet chunk; a small penalty for a loud chunk before it.
      const score = seg.energy[k] + 0.5 * seg.energy[k - 1];
      if (score <= bestScore) { bestScore = score; best = k; }
    }
    if (best < 1) { this._finalize(seg, 'length'); return; }
    if (this.seg === seg) this.seg = null;
    const leftChunks = seg.chunks.slice(0, best), rightChunks = seg.chunks.slice(best), rightEnergy = seg.energy.slice(best);
    let rightLen = 0; for (const c of rightChunks) rightLen += c.length;
    this._runFinal(seg, concatAudio(leftChunks), 'length');
    if (rightLen >= Math.round(SR * 0.05)) {
      const next = this._newSeg({ chunks: rightChunks, energy: rightEnergy, len: rightLen, lang: seg.lang, lead: 0 });
      this.seg = next;
      this._schedule(next);
    }
  }

  _schedule(seg) {
    if (seg !== this.seg) return;
    if (seg.decoding) { seg.want = true; return; }
    if (seg.len < SR * 0.9) return; // wait for about a second of speech
    // Update partial words every ~1.2 s of speech, or about 2.3x the last decode time when the
    // computer is slower. Words still appear while the preacher speaks, and the CPU stays well
    // below real time even on slow 2-core laptops.
    const stride = Math.max(Math.round(SR * 1.15), Math.round((seg.avgDecode || 0.4) * 2.3 * SR));
    if (seg.len - seg.lastDecodeLen < stride) return;
    seg.decoding = true; seg.want = false; seg.lastDecodeLen = seg.len;
    const audio = concatAudio(seg.chunks);
    seg.partialJob = this._runPartial(seg, audio);
  }

  async _runPartial(seg, audio) {
    try { await this._runPartialInner(seg, audio); }
    finally { seg.partialJob = null; }
  }

  async _runPartialInner(seg, audio) {
    await new Promise((r) => setImmediate(r));
    if (seg !== this.seg) return;
    const t0 = performance.now();
    let text, lang;
    try { ({ text, lang } = this._decodeSmart(seg, audio, false)); }
    catch (e) { seg.decoding = false; this.emit({ type: 'error', message: `Speech engine: ${e.message}`, soft: true }); return; }
    const ms = performance.now() - t0;
    if (seg !== this.seg) return;
    if (!text) { seg.decoding = false; this._drain(seg); return; }
    // Auto mode decodes with both models once while choosing; count about half of that for pacing.
    const cost = ((seg.justLocked ? ms / 2 : ms) / 1000);
    seg.avgDecode = seg.avgDecode ? seg.avgDecode * 0.6 + cost * 0.4 : cost;
    seg.lastMs = ms; this.lastMs = ms;
    const changed = text !== seg.lastText;
    if (changed) {
      seg.lastText = text;
      const wantTr = !!this._captionTarget(lang);
      const showCap = wantTr || this.opts.captions === 'original';
      const translation = wantTr ? await this._caption(text, lang, false, seg) : '';
      if (seg !== this.seg) return;
      this.lastPartial = { text, lang, translation };
      this.emit({ type: 'partial', text, lang, ms, rtf: ms / 1000 / (audio.length / SR), translation: translation || undefined });
      if (showCap) this.emit({ type: 'caption', text: translation || text, source: text, final: false, lang });
    }
    seg.decoding = false;
    this._drain(seg);
  }

  _drain(seg) {
    if (seg !== this.seg) return;
    seg.decoding = false;
    if (seg.want) { seg.want = false; this._schedule(seg); }
  }

  /** Clean a raw result and drop lead-in pieces that repeat the end of the phrase before it. */
  _shape(raw, seg) {
    const r = raw && typeof raw === 'object' ? raw : { text: raw };
    let tokens = Array.isArray(r.tokens) ? r.tokens : [];
    let timestamps = Array.isArray(r.timestamps) ? r.timestamps : [];
    if (tokens.length && tokens.length === timestamps.length) {
      if (seg?.lead > 0) { const t = trimLeadTokens(tokens, timestamps, seg.lead); tokens = t.tokens; timestamps = t.timestamps; }
      return { text: cleanFinalText(tokens.join('')), tokens, timestamps };
    }
    return { text: cleanFinalText(r.text), tokens: null, timestamps: null };
  }

  _decodeSmart(seg, audio, final = false) {
    seg.justLocked = false;
    const denoise = this.opts.denoise === 'on' || (this.opts.denoise === 'auto' && this.humOn);
    if (this.opts.lang !== 'auto') {
      seg.lang ||= this.opts.lang;
      return { ...this._shape(this._recognize(audio, seg.lang, denoise), seg), lang: seg.lang };
    }
    if (!seg.lang) {
      // Both models write the other language as sounds in their own script, so script alone
      // cannot choose. Decode with both and ask whether Parakeet's text is fluent English.
      const ml = this._shape(this._recognize(audio, 'ml', denoise), seg);
      const en = this._shape(this._recognize(audio, 'en', denoise), seg);
      const sc = englishScore(en.text);
      // Clearly fluent English: lock English straight away.
      const enGood = likelyEnglish(en.text) || (final && sc.words >= 2 && sc.hits >= 1 && sc.score >= 0.4);
      if (enGood) {
        seg.lang = 'en'; seg.justLocked = true;
        return { ...en, text: en.text || ml.text, lang: 'en' };
      }
      // Lock Malayalam only when Parakeet's reading is long and has no English function words
      // (short English phrases can also have few of them, so wait for more words).
      if (final || (sc.words >= 8 && sc.hits <= 1)) {
        seg.lang = 'ml'; seg.justLocked = true;
        return { ...(ml.text ? ml : en), text: ml.text || en.text, lang: 'ml' };
      }
      // not sure yet: stay undecided, show the Malayalam reading
      return { ...(ml.text ? ml : en), text: ml.text || en.text, lang: 'ml' };
    }
    return { ...this._shape(this._recognize(audio, seg.lang, denoise), seg), lang: seg.lang };
  }

  /** Run one model on one phrase. Returns the text and, when the model gives them, its token timestamps. */
  _recognize(audio, lang, denoise) {
    if (this.deps.transcribe) {
      const r = this.deps.transcribe(audio, lang, { denoise });
      if (r && typeof r === 'object' && !Array.isArray(r)) {
        return { text: r.text || '', tokens: Array.isArray(r.tokens) ? r.tokens : [], timestamps: Array.isArray(r.timestamps) ? r.timestamps : [] };
      }
      return { text: String(r ?? ''), tokens: [], timestamps: [] };
    }
    let x = audio;
    if (denoise && this.deps.denoiser) {
      try {
        const d = this.deps.denoiser.run({ samples: x, sampleRate: SR });
        const out = d?.samples || d;
        if (out && out.length > x.length * 0.5) { const y = new Float32Array(x.length); y.set(out.subarray(0, Math.min(out.length, x.length))); x = y; }
      } catch { /* keep the unfinished audio */ }
    }
    x = normalisePhrase(x);
    // A short silence after the audio lets the Malayalam model finish its last word. Without it,
    // a phrase that ends in the middle of a word loses that word.
    const padded = new Float32Array(x.length + Math.round(SR * TAIL_PAD_SEC));
    padded.set(x); x = padded;
    const rec = this._recognizer(lang);
    const stream = rec.createStream();
    stream.acceptWaveform({ samples: x, sampleRate: SR });
    rec.decode(stream);
    const out = rec.getResult(stream) || {};
    return {
      text: out.text || '',
      tokens: Array.isArray(out.tokens) ? out.tokens : [],
      timestamps: Array.isArray(out.timestamps) ? out.timestamps : [],
    };
  }

  _transcribe(audio, lang, denoise) { return this._recognize(audio, lang, denoise).text; }

  _captionTarget(lang) {
    if (this.opts.captions === 'english') return lang === 'en' ? 'en' : 'en';
    if (this.opts.captions === 'malayalam') return 'ml';
    return null;
  }

  async _caption(text, lang, final, seg) {
    const target = this._captionTarget(lang);
    if (!target) return '';
    if (target === lang) return text;
    const tr = this.deps.translator;
    if (!tr) return '';
    const input = final ? text : tailWords(text, 28);
    if (!input) return '';
    if (!final && input === this._trSrc && target === this._trTarget) return this._trText;
    if (this._trPromise) {
      if (!final) return this._trText || '';
      // wait for the partial translation to finish: the translator sessions run one call at a time
      try { await this._trPromise; } catch { /* ignore */ }
    }
    const run = (async () => {
      try {
        const raw = await tr.translate(input, lang, target, { split: final });
        // greedy decode can repeat one word ("slowly slowly slowly..."); keep at most two
        const out = String(raw || '').replace(/(\S+)(?:\s+\1){2,}/gu, '$1 $1').trim();
        if (out) { this._trSrc = input; this._trTarget = target; this._trText = out; }
        return out || '';
      } catch (e) {
        this.emit({ type: 'error', message: `Translation: ${e.message}`, soft: true });
        return this._trText || '';
      }
    })();
    this._trPromise = run;
    try { return await run; } finally { if (this._trPromise === run) this._trPromise = null; }
  }

  _finalize(seg, reason) {
    if (this.seg === seg) this.seg = null;
    if (reason !== 'length') {
      // Phrase ended at a pause (or stop): reset the detector so soft or quiet speech is caught
      // fresh next time. A length cut leaves the detector alone, because someone is still speaking.
      try { this.deps.vad?.reset?.(); } catch { /* ignore */ }
    }
    return this._runFinal(seg, concatAudio(seg.chunks), reason);
  }

  /** Emit the final words of a phrase: decode it first, unless the caller already decoded it. */
  _runFinal(seg, audio, reason, pre = null) {
    const job = (async () => {
      if (audio.length < SR * 0.25 && !pre) { this.lastPartial = null; this.emit({ type: 'partial', text: '', final: true }); return; }
      await Promise.resolve();
      let text, lang, ms;
      if (pre) { ({ text, lang } = pre); ms = pre.ms || 0; }
      else {
        const t0 = performance.now();
        try { ({ text, lang } = this._decodeSmart(seg, audio, true)); }
        catch (e) { this.lastPartial = null; this.emit({ type: 'error', message: `Speech engine: ${e.message}`, soft: true }); return; }
        ms = performance.now() - t0;
        this.lastMs = ms;
      }
      if (!text) { this.lastPartial = null; this.emit({ type: 'partial', text: '', final: true }); return; }
      const wantTr = !!this._captionTarget(lang);
      const showCap = wantTr || this.opts.captions === 'original';
      const translation = wantTr ? await this._caption(text, lang, true, seg) : '';
      this.lastPartial = null; this._trSrc = ''; this._trTarget = ''; // next phrase translates fresh
      this.emit({ type: 'final', text, lang, ms, rtf: ms > 0 ? ms / 1000 / (audio.length / SR) : undefined, translation: translation && translation !== text ? translation : undefined, reason });
      if (showCap) this.emit({ type: 'caption', text: translation || text, source: text, final: true, lang });
    })();
    this._finalJobs.add(job);
    job.finally(() => this._finalJobs.delete(job)).catch(() => {});
    return job;
  }

  /** Wait until all in-flight decodes and translations are done (used by tests and stress runs). */
  async settle() {
    for (let i = 0; i < 500; i++) {
      const jobs = [];
      if (this._pumping) jobs.push(this._pumping);
      if (this.seg?.partialJob) jobs.push(this.seg.partialJob);
      if (this._trPromise) jobs.push(this._trPromise);
      for (const j of this._finalJobs) jobs.push(j);
      if (!jobs.length) {
        await new Promise((r) => setImmediate(r));
        if (!this._pumping && !this.queue.length && !this.seg?.partialJob && !this._trPromise && !this._finalJobs.size) return;
        continue;
      }
      await Promise.allSettled(jobs);
    }
  }

  async stop() {
    this._cancelled = true;
    // stop() during start(): start() checks the flag after each wait and stops itself
    if (this._starting) { this.queue.length = 0; return; }
    if (!this.running && !this.seg && !this._pumping) return;
    this.running = false;
    this.queue.length = 0;
    try { await this._pumping; } catch { /* ignore */ }
    const seg = this.seg; this.seg = null;
    if (seg) { try { await this._finalize(seg, 'stop'); } catch { /* ignore */ } }
    if (this._finalJobs.size) { try { await Promise.allSettled([...this._finalJobs]); } catch { /* ignore */ } }
    this.emit({ type: 'status', status: 'stopped' });
  }
}
