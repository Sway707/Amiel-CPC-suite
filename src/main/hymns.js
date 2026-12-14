// Built-in English hymn library (about 30,000 public-domain hymns from Hymnary.org).
// The file is read the first time someone searches it, then kept in memory; hymns are not copied
// into the user's own song list unless they add one (so saving songs stays fast).
import fs from 'node:fs';
import zlib from 'node:zlib';
import { newSong } from '../shared/songs.js';
import { phoneticKey } from '../shared/malayalam.js';

let lib = null;

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function loadHymns(file) {
  if (lib) return lib;
  if (!fs.existsSync(file)) return (lib = { hymns: [], keys: [], link: '' });
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const hymns = d.hymns;
  // search keys: title | first line | the rest of the words
  const keys = hymns.map((x) => {
    const first = x[3][0][1].split('\n')[0];
    return { t: norm(x[0]), f: norm(first), w: norm(`${x[5] || ''} ${x[3].map((s) => s[1]).join(' ')}`), a: norm(x[1]) };
  });
  return (lib = { hymns, keys, link: d.link || 'https://hymnary.org', source: d.source || '' });
}

export function hymnCount(file) { return loadHymns(file).hymns.length; }

function summary(i) {
  const x = lib.hymns[i];
  return { i, title: x[0], author: x[1], year: x[2], first: x[3][0][1].split('\n')[0] };
}

/** Best matches for a search: title and first line count most, then any line of the words. */
export function searchHymns(file, query, limit = 60) {
  const { keys } = loadHymns(file);
  const q = norm(query);
  if (!q) return [];
  const words = q.split(' ');
  const out = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    let score = 0;
    if (k.t === q || k.f === q) score = 100;
    else if (k.t.startsWith(q) || k.f.startsWith(q)) score = 80;
    else if (k.t.includes(q) || k.f.includes(q)) score = 60;
    else if (k.w.includes(q)) score = 40;
    else if (words.length > 1 && words.every((w) => k.t.includes(w) || k.f.includes(w))) score = 30;
    else if (words.length > 1 && words.every((w) => k.w.includes(w) || k.a.includes(w))) score = 15;
    else if (words.length === 1 && k.a.includes(q)) score = 10;
    if (score) out.push([score - Math.min(9, k.t.length / 20), i]);
  }
  out.sort((a, b) => b[0] - a[0]);
  return out.slice(0, limit).map(([, i]) => summary(i));
}

/** One hymn as a full song (not saved). */
export function hymnSong(file, i) {
  const { hymns, link } = loadHymns(file);
  const x = hymns[i];
  if (!x) return null;
  const sections = x[3].map(([id, text]) => {
    const type = id[0];
    const num = id.length > 1 ? +id.slice(1) : null;
    return { id, type, num, lines: text.split('\n') };
  });
  const first = sections[0].lines[0].replace(/[,;:.!]+$/, '');
  return newSong({
    id: `hymn_${i}`,
    title: x[0],
    altTitle: x[5] || (first.toLowerCase() !== x[0].toLowerCase() ? first : ''),
    author: x[1],
    copyright: `Public domain${x[2] ? ` · ${x[2]}` : ''} · ${link.replace(/^https?:\/\//, '')}`,
    sections,
    order: x[4] ? x[4].split(' ') : [],
    language: 'en',
    tags: ['Hymn'],
    source: 'hymnary',
  });
}

// ---------------------------------------------------------------- which hymn is being sung?
// A word index over every hymn's words (built once, the first time Live Beam listens to singing),
// so the last few lines heard can be matched against all 30,000 hymns in a few milliseconds.
let wordIndex = null, building = null;

function hymnWords(x) { return phoneticKey(x[3].map((s) => s[1]).join(' ')).split(' ').filter((w) => w.length > 2); }

async function buildIndex(file) {
  const { hymns } = loadHymns(file);
  const map = new Map();
  for (let i = 0; i < hymns.length; i++) {
    for (const w of new Set(hymnWords(hymns[i]))) { let a = map.get(w); if (!a) map.set(w, (a = [])); a.push(i); }
    if (i % 2000 === 1999) await new Promise((r) => setImmediate(r)); // keep the app responsive while building
  }
  const idx = new Map();
  for (const [w, a] of map) idx.set(w, { ids: Int32Array.from(a), idf: Math.log(1 + hymns.length / a.length) });
  return idx;
}

function grams(s) { const t = ` ${s} `, set = new Set(); for (let i = 0; i < t.length - 2; i++) set.add(t.slice(i, i + 3)); return set; }

/** Hymns whose words match what was just sung: [{ i, title, first, score }] best first (score 0–1). */
export async function identifyHymns(file, text, limit = 3) {
  if (!wordIndex) { building ||= buildIndex(file); wordIndex = await building; }
  const { hymns } = loadHymns(file);
  const said = phoneticKey(String(text || '')).split(' ').filter(Boolean).slice(-24);
  const words = [...new Set(said.filter((w) => w.length > 2))];
  if (words.length < 5) return [];
  // 1. hymns sharing the most (rare) words with what was heard
  const score = new Map();
  for (const w of words) {
    const e = wordIndex.get(w);
    if (!e || e.ids.length > hymns.length / 4) continue; // words in nearly every hymn tell us nothing
    for (const i of e.ids) score.set(i, (score.get(i) || 0) + e.idf);
  }
  const top = [...score].sort((a, b) => b[1] - a[1]).slice(0, 25);
  // 2. check those closely: how much of what was heard is in the hymn, letter by letter
  const q = grams(said.join(' '));
  if (q.size < 12) return [];
  // ...and word pairs in the same order, so ordinary talk that happens to share letters doesn't count
  const pairs = new Set(); for (let k = 1; k < said.length; k++) pairs.add(`${said[k - 1]} ${said[k]}`);
  const out = [];
  for (const [i] of top) {
    const hw = phoneticKey(hymns[i][3].map((s) => s[1]).join(' '));
    const d = grams(hw);
    let hit = 0; for (const g of q) if (d.has(g)) hit++;
    const ws = hw.split(' '), hp = new Set(); for (let k = 1; k < ws.length; k++) hp.add(`${ws[k - 1]} ${ws[k]}`);
    let ph = 0; for (const p of pairs) if (hp.has(p)) ph++;
    const sc = (hit / q.size) * 0.5 + (ph / Math.max(1, pairs.size)) * 0.5;
    if (sc > 0.6) out.push({ ...summary(i), score: Math.round(sc * 100) / 100 });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
