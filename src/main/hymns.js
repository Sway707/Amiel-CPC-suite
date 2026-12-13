// Built-in English hymn library (about 30,000 public-domain hymns from Hymnary.org).
// The file is read the first time someone searches it, then kept in memory; hymns are not copied
// into the user's own song list unless they add one (so saving songs stays fast).
import fs from 'node:fs';
import zlib from 'node:zlib';
import { newSong } from '../shared/songs.js';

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
