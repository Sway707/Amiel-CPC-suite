// Import Bible versions from files: JSON (Deepam format or book/chapter lists), Zefania XML,
// OSIS XML, simple book/chapter/verse XML, or a plain text / CSV / TSV table (Book, Chapter, Verse, Text).
// Every version is saved in the user's data folder as one JSON file with the same shape as the built-in Bibles:
//   { id, name, lang, books: [book][chapter][verse] -> text }   (66 books, in the order of BOOKS)
import fs from 'node:fs';
import path from 'node:path';
import { BOOKS } from '../shared/books.js';

const BOOK_COUNT = 66;

const normName = (s) => String(s ?? '')
  .normalize('NFC')
  .toLowerCase()
  .replace(/\b(?:the\s+)?(?:book|gospel|epistle|letter)\s+of\s+/g, '')
  .replace(/\b(?:1st|first|i)\b/g, '1')
  .replace(/\b(?:2nd|second|ii)\b/g, '2')
  .replace(/\b(?:3rd|third|iii)\b/g, '3')
  .replace(/\bpsalm\b/g, 'psalms')
  .replace(/[^a-z0-9\u0d00-\u0d7f]+/g, '');

const BOOK_INDEX = new Map();
const addName = (name, idx) => { const k = normName(name); if (k && !BOOK_INDEX.has(k)) BOOK_INDEX.set(k, idx); };
BOOKS.forEach((b, i) => {
  for (const n of [b.en, b.id, ...(b.a || []), b.ml, ...(b.mla || [])]) addName(n, i);
});
// OSIS book IDs and a few common names that are not in BOOKS
const OSIS_IDS = ['gen', 'exod', 'lev', 'num', 'deut', 'josh', 'judg', 'ruth', '1sam', '2sam', '1kgs', '2kgs', '1chr', '2chr', 'ezra', 'neh', 'esth', 'job', 'ps', 'psa', 'prov', 'eccl', 'song', 'sng', 'isa', 'jer', 'lam', 'ezek', 'dan', 'hos', 'joel', 'amos', 'obad', 'jonah', 'mic', 'nah', 'hab', 'zeph', 'hag', 'zech', 'mal', 'matt', 'mark', 'luke', 'john', 'acts', 'rom', '1cor', '2cor', 'gal', 'eph', 'phil', 'col', '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm', 'heb', 'jas', '1pet', '2pet', '1john', '2john', '3john', 'jude', 'rev'];
OSIS_IDS.forEach((name, i) => addName(name, i));
for (const [name, idx] of [['song of songs', 21], ['canticles', 21], ['revelation of john', 65], ['apocalypse', 65]]) addName(name, idx);

export function bookIndex(name) {
  const k = normName(name);
  return k && BOOK_INDEX.has(k) ? BOOK_INDEX.get(k) : -1;
}

const emptyBooks = () => Array.from({ length: BOOK_COUNT }, () => []);

function put(books, b, c, v, text) {
  if (b < 0 || b >= BOOK_COUNT || !(c >= 1) || !(v >= 1)) return false;
  const chs = books[b];
  while (chs.length < c) chs.push([]);
  const ch = chs[c - 1];
  while (ch.length < v) ch.push('');
  ch[v - 1] = text;
  return true;
}

const firstString = (...xs) => { for (const x of xs) if (typeof x === 'string' && x.trim()) return x.trim(); return ''; };

/** One chapter -> [[verseNumber, text], ...]. Accepts an array of verses or an object keyed by verse number. */
function chapterEntries(ch) {
  const out = [];
  if (Array.isArray(ch)) {
    ch.forEach((v, i) => {
      if (v == null) return;
      if (typeof v === 'string' || typeof v === 'number') { out.push([i + 1, String(v)]); return; }
      if (Array.isArray(v)) { out.push([i + 1, v.join(' ')]); return; }
      const n = parseInt(v.number ?? v.verseNumber ?? v.v ?? v.n, 10) || i + 1;
      out.push([n, firstString(v.text, v.t, v.verse, v.content, '')]);
    });
  } else if (ch && typeof ch === 'object') {
    if (Array.isArray(ch.verses)) return chapterEntries(ch.verses);
    for (const k of Object.keys(ch).filter((k) => /^\d+$/.test(k)).sort((a, b) => +a - +b)) {
      const v = ch[k];
      out.push([+k, typeof v === 'string' || typeof v === 'number' ? String(v) : firstString(v?.text, v?.verse, v?.content, '')]);
    }
  }
  return out;
}

// ------------------------------------------------------------------ XML helpers
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };

function xmlText(s) {
  return String(s ?? '')
    // keep CDATA content but stop it from looking like tags
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|(\w+));/g, (m, d, h, name) => {
      if (d) return String.fromCodePoint(+d);
      if (h) return String.fromCodePoint(parseInt(h, 16));
      return ENTITIES[name] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function attr(attrs, name) {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attrs || '');
  return m ? (m[1] ?? m[2] ?? '') : '';
}

function fromZefania(xml) {
  if (!/<BIBLEBOOK\b/i.test(xml)) return null;
  const books = emptyBooks();
  let found = false;
  let name = '';
  const info = /<INFORMATION\b[^>]*>([\s\S]*?)<\/INFORMATION>/i.exec(xml);
  if (info) {
    const t = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(info[1]) || /<description\b[^>]*>([\s\S]*?)<\/description>/i.exec(info[1]);
    if (t) name = xmlText(t[1]);
  }
  for (const bm of xml.matchAll(/<BIBLEBOOK\b([^>]*)>([\s\S]*?)<\/BIBLEBOOK>/gi)) {
    const attrs = bm[1], body = bm[2];
    const num = parseInt(attr(attrs, 'bnumber'), 10);
    let bi = num >= 1 && num <= BOOK_COUNT ? num - 1 : -1;
    if (bi < 0) bi = bookIndex(attr(attrs, 'bname') || attr(attrs, 'bsname') || attr(attrs, 'name'));
    if (bi < 0) continue;
    let ci = 0;
    for (const cm of body.matchAll(/<CHAPTER\b([^>]*)>([\s\S]*?)<\/CHAPTER>/gi)) {
      ci++;
      const c = parseInt(attr(cm[1], 'cnumber'), 10) || ci;
      let vi = 0;
      for (const vm of cm[2].matchAll(/<VERS\b([^>]*)>([\s\S]*?)<\/VERS>/gi)) {
        vi++;
        const v = parseInt(attr(vm[1], 'vnumber'), 10) || vi;
        const text = xmlText(vm[2]);
        if (text && put(books, bi, c, v, text)) found = true;
      }
    }
  }
  return found ? { name, books } : null;
}

function fromOsis(xml) {
  if (!/<osisText\b/i.test(xml) && !/<chapter\b[^>]*osisID\s*=/i.test(xml)) return null;
  const books = emptyBooks();
  let found = false;
  let name = '';
  const t = /<(?:[\w.-]+:)?work\b[^>]*>[\s\S]*?<(?:[\w.-]+:)?title\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?title>/i.exec(xml) || /<(?:[\w.-]+:)?title\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?title>/i.exec(xml);
  if (t) name = xmlText(t[1]);
  for (const cm of xml.matchAll(/<(?:[\w.-]+:)?chapter\b([^>]*)>([\s\S]*?)<\/(?:[\w.-]+:)?chapter>/gi)) {
    const id = attr(cm[1], 'osisID').split(/\s+/)[0] || '';
    const parts = id.split('.');
    const c = parseInt(parts[parts.length - 1], 10);
    const bi = bookIndex(parts.slice(0, -1).join('.'));
    if (bi < 0 || !(c >= 1)) continue;
    const inner = cm[2].replace(/<(?:[\w.-]+:)?note\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?note>/gi, ' ');
    const marks = [...inner.matchAll(/<(?:[\w.-]+:)?verse\b([^>]*?)\/?>/gi)];
    for (let k = 0; k < marks.length; k++) {
      const m = marks[k];
      const end = k + 1 < marks.length ? marks[k + 1].index : inner.length;
      const chunk = inner.slice(m.index + m[0].length, end).replace(/<\/(?:[\w.-]+:)?verse>/gi, ' ');
      const vid = (attr(m[1], 'osisID') || '').split(/\s+/)[0] || '';
      let v = parseInt(vid.split('.').pop(), 10);
      if (!v) v = parseInt(attr(m[1], 'n') || attr(m[1], 'number'), 10);
      if (!v) v = k + 1;
      const text = xmlText(chunk);
      if (text && put(books, bi, c, v, text)) found = true;
    }
  }
  return found ? { name, books } : null;
}

// A simple <book><chapter><verse> structure (names or numbers in attributes or child tags).
function fromGenericXml(xml) {
  if (!/<book\b/i.test(xml)) return null;
  const books = emptyBooks();
  let found = false;
  let name = '';
  const t = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(xml) || /<name\b[^>]*>([\s\S]*?)<\/name>/i.exec(xml);
  if (t) name = xmlText(t[1]);
  for (const bm of xml.matchAll(/<book\b([^>]*)>([\s\S]*?)<\/book>/gi)) {
    const attrs = bm[1], body = bm[2];
    let bname = attr(attrs, 'name') || attr(attrs, 'title') || attr(attrs, 'book') || attr(attrs, 'id') || '';
    if (!bname) { const m = /<name\b[^>]*>([\s\S]*?)<\/name>/i.exec(body); if (m) bname = xmlText(m[1]); }
    let bi = bookIndex(bname);
    const bnum = parseInt(attr(attrs, 'number') || attr(attrs, 'bnumber'), 10);
    if (bi < 0 && bnum >= 1 && bnum <= BOOK_COUNT) bi = bnum - 1;
    if (bi < 0) continue;
    let ci = 0;
    for (const cm of body.matchAll(/<chapter\b([^>]*)>([\s\S]*?)<\/chapter>/gi)) {
      ci++;
      let c = parseInt(attr(cm[1], 'number') || attr(cm[1], 'cnumber') || attr(cm[1], 'n') || attr(cm[1], 'id'), 10);
      if (!c) { const m = /<number\b[^>]*>(\d+)<\/number>/i.exec(cm[2]); c = m ? +m[1] : ci; }
      let vi = 0;
      for (const vm of cm[2].matchAll(/<verse\b([^>]*)>([\s\S]*?)<\/verse>/gi)) {
        vi++;
        let v = parseInt(attr(vm[1], 'number') || attr(vm[1], 'vnumber') || attr(vm[1], 'n') || attr(vm[1], 'id'), 10);
        if (!v) { const m = /<number\b[^>]*>(\d+)<\/number>/i.exec(vm[2]); v = m ? +m[1] : vi; }
        const text = xmlText(vm[2].replace(/<(?:number|name|title)\b[^>]*>[\s\S]*?<\/(?:number|name|title)>/gi, ' '));
        if (text && put(books, bi, c, v, text)) found = true;
      }
    }
  }
  return found ? { name, books } : null;
}

function fromXml(xml, fallbackName) {
  const r = fromZefania(xml) || fromOsis(xml) || fromGenericXml(xml);
  if (!r) throw new Error('No Bible books were recognised in this XML file. Zefania XML, OSIS XML and simple <book>/<chapter>/<verse> files are supported, with English or Malayalam book names.');
  return r;
}

// ------------------------------------------------------------------ JSON
function fromJson(d, fallbackName) {
  if (!d || typeof d !== 'object') throw new Error('This JSON file does not contain Bible data.');
  const books = emptyBooks();
  let found = false;
  let name = firstString(d.name, d.title, d.bibleName, d.version, d.translation, '');
  const raw = Array.isArray(d) ? d : (d.books ?? d.Books ?? d.book);

  const assign = (idx, chs) => {
    if (idx == null || idx < 0 || idx >= BOOK_COUNT || chs == null) return;
    let list;
    if (Array.isArray(chs)) list = chs.map((ch, i) => [i + 1, ch]);
    else if (typeof chs === 'object') list = Object.keys(chs).filter((k) => /^\d+$/.test(k)).sort((a, b) => +a - +b).map((k) => [+k, chs[k]]);
    else return;
    for (const [c, ch] of list) {
      for (const [v, t] of chapterEntries(ch)) {
        if (t != null && String(t).trim() && put(books, idx, c, v, String(t).trim())) found = true;
      }
    }
  };

  if (Array.isArray(raw)) {
    const first = raw.find((x) => x != null);
    if (Array.isArray(first)) {
      // Deepam / app format: books[book][chapter][verse] -> text (positional)
      let offset = 0;
      if (raw.length === 27) offset = 39; // New Testament only
      else if (raw.length !== 39 && raw.length !== 66) throw new Error('This JSON has books without names. Use 66 books (or 27 for the New Testament), or a file that names each book.');
      raw.forEach((bk, i) => { if (Array.isArray(bk)) assign(offset + i, bk); });
    } else if (first && typeof first === 'object') {
      // [{ name|book|title, chapters: [[...], ...] }, ...]
      for (const bk of raw) {
        if (!bk || typeof bk !== 'object') continue;
        const label = firstString(bk.name, bk.title, bk.book, bk.bookName, bk.book_name, bk.abbreviation, bk.abbrev, bk.id, bk.osisID, bk.bname, bk['@name'] || '');
        let idx = bookIndex(label);
        const num = parseInt(bk.number ?? bk.bnumber ?? bk.bookNumber, 10);
        if (idx < 0 && num >= 1 && num <= BOOK_COUNT) idx = num - 1;
        if (idx < 0) continue;
        assign(idx, bk.chapters ?? bk.chapter ?? bk.verses);
      }
    }
  } else if (raw && typeof raw === 'object') {
    // { "Genesis": [[...], ...], ... }
    for (const [k, v] of Object.entries(raw)) {
      const idx = bookIndex(k);
      if (idx < 0) continue;
      assign(idx, Array.isArray(v) ? v : (v?.chapters ?? v?.chapter ?? v));
    }
  }
  if (!found) throw new Error('No Bible verses were found in this JSON file.');
  return { name, books };
}

// ------------------------------------------------------------------ plain text / CSV / TSV
function splitCsvLine(line, delim) {
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else if (ch === '"' && cur === '') q = true;
    else if (ch === delim) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function fromText(text) {
  const books = emptyBooks();
  let found = false;
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    let row = null;
    if (line.includes('\t')) row = line.split('\t').map((x) => x.trim());
    else if (line.includes('|')) row = line.split('|').map((x) => x.trim());
    else if (line.includes(',') || line.includes(';')) row = splitCsvLine(line, line.includes(';') && !line.includes(',') ? ';' : ',');
    if (row && row.length >= 4) {
      const bi = bookIndex(row[0]);
      const c = parseInt(row[1], 10), v = parseInt(row[2], 10);
      const t = row.slice(3).join(' ').trim();
      if (bi >= 0 && c >= 1 && v >= 1 && t) { put(books, bi, c, v, t); found = true; continue; }
    }
    // "Genesis 1:1 In the beginning…" or "John 3 16 For God so loved…"
    const m = /^(.+?)\s+(\d{1,3})\s*[:.]\s*(\d{1,3})\s+(.+)$/.exec(line) || /^(.+?)\s+(\d{1,3})\s+(\d{1,3})\s+(.+)$/.exec(line);
    if (m) {
      const bi = bookIndex(m[1]);
      if (bi >= 0) { put(books, bi, +m[2], +m[3], m[4].trim()); found = true; }
    }
  }
  if (!found) throw new Error('No Bible verses were found in this text file. Use lines like “Genesis 1:1 In the beginning…” or a table with columns Book, Chapter, Verse, Text.');
  return { name: '', books };
}

// ------------------------------------------------------------------ result normalisation
function countVerses(books) {
  let n = 0;
  for (const chs of books) for (const vs of chs) for (const t of vs) if (t) n++;
  return n;
}

function detectLang(books) {
  let ml = 0, other = 0;
  for (const chs of books) for (const vs of chs) for (const t of vs) {
    if (!t) continue;
    for (const ch of t) {
      const cp = ch.codePointAt(0);
      if (cp >= 0x0d00 && cp <= 0x0d7f) ml++;
      else if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) other++;
    }
  }
  return ml > other ? 'ml' : 'en';
}

/** Parse a Bible file's text into the shared Bible shape (no id yet). */
export function parseBibleText(input, filename = '') {
  let text;
  if (Buffer.isBuffer(input)) {
    if (input[0] === 0xFF && input[1] === 0xFE) text = input.subarray(2).toString('utf16le');
    else if (input[0] === 0xFE && input[1] === 0xFF) {
      const b = Buffer.from(input.subarray(2));
      for (let i = 0; i + 1 < b.length; i += 2) { const x = b[i]; b[i] = b[i + 1]; b[i + 1] = x; }
      text = b.toString('utf16le');
    } else text = input.toString('utf8');
  } else text = String(input ?? '');
  text = text.replace(/^\uFEFF/, '');
  if (!text.trim()) throw new Error('This file is empty.');
  const fallback = path.basename(filename || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported Bible';
  const head = text.replace(/^\s+/, '').slice(0, 500).toLowerCase();
  let r;
  if (head.startsWith('{') || head.startsWith('[')) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error(`This JSON file could not be read: ${e.message}`); }
    r = fromJson(data, fallback);
  } else if (text.includes('<')) r = fromXml(text, fallback);
  else r = fromText(text);
  const verses = countVerses(r.books);
  if (!verses) throw new Error('No Bible verses were found in this file.');
  return {
    id: '',
    name: (r.name || fallback).replace(/\s+/g, ' ').trim().slice(0, 80) || 'Imported Bible',
    lang: detectLang(r.books),
    books: r.books,
    verses,
  };
}

// ------------------------------------------------------------------ storage
const safeId = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'BIBLE';

export function listBibles(dir) {
  try {
    return fs.readdirSync(dir).filter((f) => f.endsWith('.meta.json'))
      .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } })
      .filter((m) => m && m.id && m.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch { return []; }
}

export function readBible(dir, id) {
  if (!/^[A-Z0-9_]+$/.test(String(id || ''))) return null;
  try { return JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8')); } catch { return null; }
}

export function deleteBibleFile(dir, id) {
  if (!/^[A-Z0-9_]+$/.test(String(id || ''))) return false;
  for (const suffix of ['.json', '.meta.json']) { try { fs.rmSync(path.join(dir, `${id}${suffix}`), { force: true }); } catch { /* ignore */ } }
  return true;
}

/** Read a Bible file, save it in `dir`, and return its details (id, name, lang, verses). */
export function importBibleFile(dir, filePath) {
  let raw;
  try { raw = fs.readFileSync(filePath); } catch { throw new Error('This file could not be opened.'); }
  const parsed = parseBibleText(raw, filePath);
  fs.mkdirSync(dir, { recursive: true });
  const base = `C_${safeId(parsed.name)}`;
  let id = base, n = 2;
  while (fs.existsSync(path.join(dir, `${id}.json`))) id = `${base}_${n++}`;
  const bible = { id, name: parsed.name, lang: parsed.lang, books: parsed.books };
  fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(bible));
  const meta = { id, name: parsed.name, lang: parsed.lang, verses: parsed.verses, custom: true };
  fs.writeFileSync(path.join(dir, `${id}.meta.json`), JSON.stringify(meta));
  return meta;
}
