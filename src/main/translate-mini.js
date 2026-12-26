// Local translator for live captions: English <-> Malayalam (and the other Indian languages
// in the model), using the free indic-translate-mini model (48.8M parameters, int8 ONNX).
// It runs on the CPU with ONNX Runtime, uses about 60 MB of model files, and answers a short
// sentence in roughly 25-150 ms, so captions can update while the preacher is still speaking.
//
// Model: https://huggingface.co/sulabhkatiyar/indic-translate-mini (weights open; code Apache-2.0).
// The bundle has an encoder, two decoder sides (0 = English target, 1 = Indian language target),
// an output projection and a SentencePiece unigram vocabulary.
import fs from 'node:fs';
import path from 'node:path';
import ort from 'onnxruntime-node';

const LANGS = ['en', 'hi', 'ta', 'bn', 'te', 'ml', 'gu', 'pa', 'kn', 'mr', 'as', 'or'];
const SIDE = (tgt) => (tgt === 'en' ? 0 : 1);

/** Read a .npy file into its flat typed array plus shape and dtype. */
export function readNpy(file) {
  const buf = fs.readFileSync(file);
  if (buf.toString('latin1', 0, 6) !== '\x93NUMPY') throw new Error(`${path.basename(file)} is not a .npy file`);
  const major = buf[6];
  const headerLen = major === 1 ? buf.readUInt16LE(8) : buf.readUInt32LE(8);
  const start = (major === 1 ? 10 : 12) + headerLen;
  const head = buf.toString('latin1', major === 1 ? 10 : 12, start);
  const descr = /'descr'\s*:\s*'([^']+)'/.exec(head)?.[1] || '';
  const shape = (/ 'shape': \( (.*?) \)/.exec(head) || /'shape'\s*:\s*\(([^)]*)\)/.exec(head) || [])[1]
    ?.split(',').map((s) => s.trim()).filter(Boolean).map(Number) || [];
  const raw = buf.subarray(start);
  const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  let data;
  if (descr === '|i1' || descr === '<i1') data = new Int8Array(ab);
  else if (descr === '|u1' || descr === '<u1') data = new Uint8Array(ab);
  else if (descr === '<f4' || descr === '|f4') data = new Float32Array(ab);
  else if (descr === '<i8') data = new BigInt64Array(ab);
  else if (descr === '<i4') data = new Int32Array(ab);
  else throw new Error(`Unsupported array type ${descr} in ${path.basename(file)}`);
  return { data, shape, descr };
}

/** Text clean-up shared with the model's normaliser: NFC, plain quotes and dashes, ASCII digits, one space. */
export function normaliseText(text, keepNewlines = false) {
  let s = String(text || '').normalize('NFC');
  // Malayalam atomic chillus (consonant + virama + ZWJ) are single letters in the model's data.
  const CHILLU = { '\u0D23': '\u0D7A', '\u0D28': '\u0D7B', '\u0D30': '\u0D7C', '\u0D32': '\u0D7D', '\u0D33': '\u0D7E', '\u0D15': '\u0D7F', '\u0D2E': '\u0D54', '\u0D2F': '\u0D55', '\u0D34': '\u0D56' };
  s = s.replace(/([\u0D15\u0D23\u0D28\u0D2E\u0D2F\u0D30\u0D32\u0D33\u0D34])\u0D4D\u200D/g, (m, c) => CHILLU[c] || m);
  s = s.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD]/g, '');
  s = s.replace(/\u200D/g, '').replace(/\u200C/g, '');
  // full-width forms, spaces, quotes, dashes, ellipsis
  s = s.replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  s = s.replace(/[\u2018\u2019\u201A\u201B\u00B4\uFF07]/g, "'").replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB\uFF02]/g, '"');
  s = s.replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-').replace(/\u2026/g, '...');
  s = s.replace(/[\u0D66-\u0D6F]/g, (c) => String.fromCharCode(48 + c.charCodeAt(0) - 0x0D66));
  s = s.replace(/[\u0009\u000B\u000C\u00A0\u1680\u202F\u205F\u3000\u2000-\u200A]/g, ' ');
  if (keepNewlines) s = s.replace(/\r\n?|\u0085|\u2028|\u2029/g, '\n').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n');
  else s = s.replace(/[\r\n\u0085\u2028\u2029]+/g, ' ');
  return s.replace(/ {2,}/g, ' ').trim();
}

/** SentencePiece unigram tokenizer (identity normalisation, dummy prefix, byte fallback). */
export class Unigram {
  constructor(vocabText) {
    const pieces = [], scores = [];
    const lines = vocabText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const tab = line.lastIndexOf('\t');
      const piece = tab >= 0 ? line.slice(0, tab) : line;
      const score = tab >= 0 ? parseFloat(line.slice(tab + 1)) : 0;
      pieces.push(piece); scores.push(Number.isFinite(score) ? score : 0);
    }
    this.pieces = pieces; this.scores = Float64Array.from(scores);
    this.ids = new Map(pieces.map((p, i) => [p, i]));
    this.bytes = new Int32Array(256).fill(-1);
    for (let b = 0; b < 256; b++) this.bytes[b] = this.ids.get(`<0x${b.toString(16).toUpperCase().padStart(2, '0')}>`) ?? -1;
    // a code-point trie of ordinary pieces, used by the Viterbi search
    this.trie = { next: new Map() };
    this.maxLen = 1;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (p.startsWith('<') && /^<[^\s]+>$/.test(p)) continue; // control, tag, byte and placeholder pieces
      const pcs = Array.from(p);
      if (!pcs.length) continue;
      let node = this.trie;
      for (const c of pcs) { let nn = node.next.get(c); if (!nn) { nn = { next: new Map() }; node.next.set(c, nn); } node = nn; }
      node.id = i; node.score = this.scores[i];
      if (pcs.length > this.maxLen) this.maxLen = pcs.length;
    }
    this.minScore = Math.min(...scores);
  }

  encode(text) {
    let t = text.replace(/ /g, '\u2581');
    if (!t.startsWith('\u2581')) t = '\u2581' + t;
    const chars = Array.from(t), n = chars.length;
    const best = new Float64Array(n + 1).fill(-Infinity), back = new Int32Array(n + 1).fill(-1), backId = new Int32Array(n + 1).fill(-1);
    best[0] = 0;
    for (let i = 0; i < n; i++) {
      if (best[i] === -Infinity) continue;
      const base = best[i];
      // ordinary pieces starting here (walk the trie while characters match)
      let node = this.trie, matched = false;
      for (let j = i; j < n && j - i < this.maxLen; j++) {
        node = node.next.get(chars[j]);
        if (!node) break;
        if (node.id != null) {
          matched = true;
          const sc = base + node.score;
          if (sc > best[j + 1]) { best[j + 1] = sc; back[j + 1] = i; backId[j + 1] = node.id; }
        }
      }
      if (!matched) {
        // no piece covers this character: UTF-8 byte fallback, else unknown
        const cp = chars[i].codePointAt(0);
        const ub = cp < 0x80 ? [cp] : cp < 0x800 ? [0xC0 | (cp >> 6), 0x80 | (cp & 63)] : cp < 0x10000 ? [0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)] : [0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)];
        let sum = base, ok = true;
        for (const b of ub) { const id = this.bytes[b]; if (id < 0) { ok = false; break; } sum += this.scores[id]; }
        if (ok && sum > best[i + 1]) { best[i + 1] = sum; back[i + 1] = i; backId[i + 1] = -1; }
        else if (base + this.minScore - 10 > best[i + 1]) { best[i + 1] = base + this.minScore - 10; back[i + 1] = i; backId[i + 1] = 1; }
      }
    }
    const ids = [];
    for (let j = n; j > 0;) {
      const id = backId[j];
      if (id >= 0) { ids.push(id); j = back[j]; }
      else {
        // byte fallback: rebuild the bytes for the code point that ended at j
        const cp = chars[j - 1].codePointAt(0);
        const ub = cp < 0x80 ? [cp] : cp < 0x800 ? [0xC0 | (cp >> 6), 0x80 | (cp & 63)] : cp < 0x10000 ? [0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)] : [0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)];
        for (let k = ub.length - 1; k >= 0; k--) ids.push(this.bytes[ub[k]]);
        j = back[j];
      }
    }
    return ids.reverse();
  }

  decode(ids) {
    let text = '', bytes = [];
    const flush = () => { if (bytes.length) { text += Buffer.from(bytes).toString('utf8'); bytes = []; } };
    for (const id of ids) {
      const p = this.pieces[id];
      if (p == null) continue;
      const m = /^<0x([0-9A-Fa-f]{2})>$/.exec(p);
      if (m) bytes.push(parseInt(m[1], 16));
      else { flush(); if (!p.startsWith('<') || p === '<unk>') text += p; }
    }
    flush();
    return text.replace(/\u2581/g, ' ').trim();
  }
}

function sentenceParts(text) {
  const out = [];
  let start = 0;
  for (const m of text.matchAll(/([.?!\u0964\u0965])(\s+|$)/g)) {
    const end = m.index + 1;
    const piece = text.slice(start, end).trim();
    if (piece) out.push(piece);
    start = end + m[2].length;
  }
  const tail = text.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

export class MiniTranslator {
  constructor(bundle) { Object.assign(this, bundle); }

  static async load(dir, { threads = 1 } = {}) {
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const cfg = manifest.config;
    const tokDir = path.join(dir, 'tokenizer');
    const spec = JSON.parse(fs.readFileSync(path.join(tokDir, 'tokenizer.json'), 'utf8'));
    const masks = JSON.parse(fs.readFileSync(path.join(tokDir, 'masks.json'), 'utf8'));
    const vocab = fs.readFileSync(path.join(tokDir, 'spm.vocab'), 'utf8');
    const unigram = new Unigram(vocab);
    const embedQ = readNpy(path.join(dir, 'embed_q.npy'));
    const embedScale = readNpy(path.join(dir, 'embed_scale.npy'));
    const sliceIds = readNpy(path.join(dir, 'slice_ids.npy')).data;
    const opts = { intraOpNumThreads: threads, interOpNumThreads: 1, executionMode: 'sequential', graphOptimizationLevel: 'all' };
    const [encoder, decoder0, decoder1, outproj] = await Promise.all([
      ort.InferenceSession.create(path.join(dir, 'encoder.onnx'), opts),
      ort.InferenceSession.create(path.join(dir, 'decoder_side0.onnx'), opts),
      ort.InferenceSession.create(path.join(dir, 'decoder_side1.onnx'), opts),
      ort.InferenceSession.create(path.join(dir, 'outproj.onnx'), opts),
    ]);
    const self = new MiniTranslator({ cfg, spec, masks, unigram, embedQ, embedScale, sliceIds, encoder, decoder0, decoder1, outproj, threads });
    self._rope();
    self._allowed = {};
    self._bias = {};
    return self;
  }

  _rope() {
    const { cfg } = this;
    const table = (maxLen) => {
      const half = cfg.head_dim / 2, inv = new Float64Array(half);
      for (let j = 0; j < half; j++) inv[j] = Math.pow(cfg.rope_theta, -j / half);
      const cos = new Float32Array(maxLen * cfg.head_dim), sin = new Float32Array(maxLen * cfg.head_dim);
      for (let pos = 0; pos < maxLen; pos++) {
        for (let j = 0; j < cfg.head_dim; j++) {
          const a = pos * inv[j % half];
          cos[pos * cfg.head_dim + j] = Math.cos(a); sin[pos * cfg.head_dim + j] = Math.sin(a);
        }
      }
      return { cos, sin };
    };
    this.encRope = table(cfg.max_src_len);
    this.decRope = table(cfg.max_dec_pos);
  }

  tagId(lang) { return this.spec.tags[lang]; }
  eosId() { return this.spec.eos_id; }

  /** Allowed output token ids for a target language, as positions inside the output slice. */
  allowedPositions(tgt) {
    if (this.allowedCache?.[tgt]) return this.allowedCache[tgt];
    const ranges = this.masks.langs[tgt].ranges, allowed = new Uint8Array(this.cfg.vocab_size + 1);
    for (const [lo, hi] of ranges) for (let i = lo; i <= hi; i++) allowed[i] = 1;
    const pos = [];
    const identity = this.sliceIds.length === this.cfg.vocab_size && Number(this.sliceIds[0]) === 0 && Number(this.sliceIds[this.sliceIds.length - 1]) === this.cfg.vocab_size - 1;
    for (let i = 0; i < this.sliceIds.length; i++) if (allowed[Number(this.sliceIds[i])]) pos.push(i);
    this.allowedCache ||= {};
    this.allowedCache[tgt] = { pos, identity };
    return this.allowedCache[tgt];
  }

  _embed(ids) {
    const { d_model: d } = this.cfg, out = new Float32Array(ids.length * d);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i], q = this.embedQ.data, sc = this.embedScale.data[id], off = id * d, base = i * d;
      for (let k = 0; k < d; k++) out[base + k] = q[off + k] * sc;
    }
    return out;
  }

  async _encode(ids) {
    const { cfg } = this;
    const S = ids.length;
    const mask = new Uint8Array(S).fill(1);
    const out = await this.encoder.run({
      x: new ort.Tensor('float32', this._embed(ids), [1, S, cfg.d_model]),
      src_key_mask: new ort.Tensor('bool', mask, [1, S]),
      rope_cos: new ort.Tensor('float32', this.encRope.cos.subarray(0, S * cfg.head_dim), [S, cfg.head_dim]),
      rope_sin: new ort.Tensor('float32', this.encRope.sin.subarray(0, S * cfg.head_dim), [S, cfg.head_dim]),
    });
    const cross = [];
    for (let i = 0; i < cfg.dec_layers; i++) cross.push([out[`cross_k_${i}`], out[`cross_v_${i}`]]);
    const empty = new Float32Array(0);
    return { cross, past: cross.map(() => [new ort.Tensor('float32', empty, [1, cfg.dec_kv_heads, 0, cfg.head_dim]), new ort.Tensor('float32', empty, [1, cfg.dec_kv_heads, 0, cfg.head_dim])]), pos: 0, mask: new ort.Tensor('bool', mask, [1, S]) };
  }

  async _step(tok, state, side) {
    const { cfg } = this;
    const sess = side === 0 ? this.decoder0 : this.decoder1;
    const feeds = {
      x: new ort.Tensor('float32', this._embed([tok]), [1, 1, cfg.d_model]),
      src_key_mask: state.mask,
      rope_cos: new ort.Tensor('float32', this.decRope.cos.subarray(state.pos * cfg.head_dim, (state.pos + 1) * cfg.head_dim), [1, cfg.head_dim]),
      rope_sin: new ort.Tensor('float32', this.decRope.sin.subarray(state.pos * cfg.head_dim, (state.pos + 1) * cfg.head_dim), [1, cfg.head_dim]),
    };
    for (let i = 0; i < cfg.dec_layers; i++) {
      feeds[`past_k_${i}`] = state.past[i][0]; feeds[`past_v_${i}`] = state.past[i][1];
      feeds[`cross_k_${i}`] = state.cross[i][0]; feeds[`cross_v_${i}`] = state.cross[i][1];
    }
    const out = await sess.run(feeds);
    state.past = [];
    for (let i = 0; i < cfg.dec_layers; i++) state.past.push([out[`present_k_${i}`], out[`present_v_${i}`]]);
    state.pos++;
    return out.h;
  }

  async _generate(srcIds, tgt, maxNewFactor = 2.0) {
    const { cfg, spec } = this;
    const tag = this.tagId(tgt), side = SIDE(tgt), eos = spec.eos_id, pad = spec.pad_id;
    const rows = [tag, ...srcIds, eos];
    const maxLen = Math.max(8, Math.min(cfg.max_dec_pos, Math.ceil(rows.length * maxNewFactor) + 8));
    const { pos: allowedPos, identity } = this.allowedPositions(tgt);
    const state = await this._encode(rows);
    let tok = tag, out = [];
    for (let t = 0; t < maxLen; t++) {
      const h = await this._step(tok, state, side);
      const logits = (await this.outproj.run({ h }))[this.outproj.outputNames[0]].data;
      let best = -Infinity, bestPos = -1;
      for (const p of allowedPos) { const v = logits[p]; if (v > best) { best = v; bestPos = p; } }
      if (bestPos < 0) break;
      const next = identity ? bestPos : Number(this.sliceIds[bestPos]);
      if (next === eos || next === pad) break;
      out.push(next); tok = next;
    }
    return out;
  }

  /** Translate one sentence or a short passage. Returns '' for blank input. */
  async translate(text, src, tgt, { split = true, maxTokens = 180 } = {}) {
    if (!LANGS.includes(src) || !LANGS.includes(tgt) || src === tgt || !(src === 'en' || tgt === 'en')) {
      throw new Error(`Unsupported translation direction ${src} -> ${tgt}`);
    }
    const norm = normaliseText(text);
    if (!norm) return '';
    let s = norm;
    if (split) {
      const parts = sentenceParts(norm);
      if (parts.length > 1) {
        const out = [];
        for (const p of parts) out.push(await this.translate(p, src, tgt, { split: false, maxTokens }));
        return out.filter(Boolean).join(' ');
      }
    }
    let ids = this.unigram.encode(s).filter((id) => id !== this.spec.pad_id && id !== this.spec.eos_id && !Object.values(this.spec.tags).includes(id));
    if (ids.length > maxTokens) {
      // keep whole words near the limit (live captions are short; this only guards long pastes)
      const words = s.split(' '); let cur = '', kept = [];
      for (const w of words) { const trial = cur ? `${cur} ${w}` : w; if (this.unigram.encode(trial).length > maxTokens) break; cur = trial; }
      s = cur; ids = this.unigram.encode(s);
    }
    if (!ids.length) return '';
    const outIds = await this._generate(ids, tgt);
    return this.unigram.decode(outIds).trim();
  }

  /** Translate with the reference's sentence split and token chunking (same results as its Python API). */
  async translateText(text, src, tgt) { return this.translate(text, src, tgt, { split: true }); }
}

export { LANGS as TRANSLATE_LANGS };
