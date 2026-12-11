// Song importers. Each returns an array of song field objects for newSong().
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import { rtfToText } from './rtf.js';
import { parseLyrics, newSong } from '../../shared/songs.js';
import { normalizeMl } from '../../shared/malayalam.js';

const require = createRequire(import.meta.url);
let SQL = null;
async function sqlite() {
  if (!SQL) {
    const initSqlJs = require('sql.js');
    SQL = await initSqlJs({ locateFile: (f) => require.resolve(`sql.js/dist/${f}`) });
  }
  return SQL;
}

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', preserveOrder: false, trimValues: false });

export const IMPORT_FILTERS = [
  { name: 'All supported', extensions: ['txt', 'cho', 'chordpro', 'chopro', 'crd', 'xml', 'sqlite', 'db', 'ewsx', 'pro6', 'pro', 'show', 'docx', 'pptx', 'usr', 'json'] },
  { name: 'EasyWorship (Songs.db / SongWords.db / .ewsx)', extensions: ['db', 'ewsx'] },
  { name: 'ProPresenter (.pro6 / .pro)', extensions: ['pro6', 'pro'] },
  { name: 'OpenLP (songs.sqlite) / OpenLyrics (.xml)', extensions: ['sqlite', 'xml'] },
  { name: 'FreeShow (.show)', extensions: ['show'] },
  { name: 'CCLI SongSelect (.usr / .txt)', extensions: ['usr', 'txt'] },
  { name: 'ChordPro', extensions: ['cho', 'chordpro', 'chopro', 'crd'] },
  { name: 'Word / PowerPoint', extensions: ['docx', 'pptx'] },
  { name: 'Deepam backup (.json)', extensions: ['json'] },
];

/** Import one file. Returns {songs: [...song], warnings: [...]} */
export async function importFile(file) {
  const ext = path.extname(file).toLowerCase().slice(1);
  const base = path.basename(file, path.extname(file));
  const warnings = [];
  let songs = [];
  const buf = fs.readFileSync(file);
  try {
    if (ext === 'txt') songs = importText(decodeText(buf), base);
    else if (['cho', 'chordpro', 'chopro', 'crd'].includes(ext)) songs = [importChordPro(decodeText(buf), base)];
    else if (ext === 'usr') songs = [importUsr(decodeText(buf), base)];
    else if (ext === 'xml') songs = [importOpenLyrics(decodeText(buf), base)];
    else if (ext === 'sqlite') songs = await importOpenLP(buf);
    else if (ext === 'db') songs = await importEasyWorshipDb(file, buf, warnings);
    else if (ext === 'ewsx') songs = await importEwsx(buf, warnings);
    else if (ext === 'pro6') songs = [importPro6(decodeText(buf), base)];
    else if (ext === 'pro') songs = [importPro7(buf, base)];
    else if (ext === 'show') songs = importFreeShow(decodeText(buf), base);
    else if (ext === 'docx') songs = await importDocx(buf, base);
    else if (ext === 'pptx') songs = [await importPptx(buf, base)];
    else if (ext === 'json') songs = importBackup(decodeText(buf));
    else throw new Error(`Unsupported file type .${ext}`);
  } catch (e) {
    warnings.push(`${path.basename(file)}: ${e.message}`);
    songs = [];
  }
  songs = songs.filter((s) => s && s.sections && s.sections.length).map((s) => newSong({ ...s, source: s.source || `${ext}:${path.basename(file)}` }));
  return { songs, warnings };
}

function decodeText(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.slice(2).toString('utf16le');
  if (buf[0] === 0xfe && buf[1] === 0xff) { const b = Buffer.from(buf.slice(2)); b.swap16(); return b.toString('utf16le'); }
  let s = buf.toString('utf8');
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  return normalizeMl(s);
}

function stripFooter(text) {
  // drop CCLI/copyright footer lines from SongSelect text exports
  return text.split('\n').filter((l) => !/^\s*(CCLI (Song|License)|©|Copyright|For use solely with the SongSelect|Note: Reproduction)/i.test(l)).join('\n');
}

// ---- Plain text (one or many songs) -------------------------------------
export function importText(text, fallbackTitle) {
  // Multiple songs can be separated by a line of '=====' or '---'
  const parts = text.split(/\n\s*(?:={3,}|-{5,})\s*\n/);
  return parts.map((p, idx) => {
    const lines = stripFooter(p).replace(/\r\n?/g, '\n').split('\n');
    while (lines.length && !lines[0].trim()) lines.shift();
    let title = fallbackTitle + (parts.length > 1 ? ` ${idx + 1}` : '');
    let meta = {};
    // "Title:" header or a first line followed by a blank line is treated as the title
    if (/^title\s*:/i.test(lines[0] || '')) title = lines.shift().replace(/^title\s*:/i, '').trim();
    else if (lines.length > 2 && lines[0].trim() && !lines[1].trim() && lines[0].length < 80) title = lines.shift().trim();
    while (lines.length && /^(author|copyright|ccli|key)\s*:/i.test(lines[0])) {
      const [k, ...v] = lines.shift().split(':');
      meta[k.trim().toLowerCase()] = v.join(':').trim();
    }
    const ccliLine = p.match(/CCLI Song #?\s*(\d+)/i);
    return { title, author: meta.author || '', copyright: meta.copyright || '', ccli: meta.ccli || ccliLine?.[1] || '', key: meta.key || '', sections: parseLyrics(lines.join('\n')) };
  });
}

// ---- ChordPro -------------------------------------------------------------
export function importChordPro(text, fallbackTitle) {
  let title = fallbackTitle, author = '', copyright = '', ccli = '', key = '';
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const d = raw.match(/^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i);
    if (d) {
      const name = d[1].toLowerCase(), val = d[2] || '';
      if (name === 't' || name === 'title') title = val;
      else if (['st', 'subtitle', 'artist', 'composer', 'lyricist'].includes(name)) author = author || val;
      else if (name === 'copyright') copyright = val;
      else if (name === 'ccli') ccli = val;
      else if (name === 'key') key = val;
      else if (['soc', 'start_of_chorus'].includes(name)) out.push('', val ? `Chorus` : 'Chorus');
      else if (['sov', 'start_of_verse'].includes(name)) out.push('', 'Verse');
      else if (['sob', 'start_of_bridge'].includes(name)) out.push('', 'Bridge');
      else if (['eoc', 'end_of_chorus', 'eov', 'end_of_verse', 'eob', 'end_of_bridge'].includes(name)) out.push('');
      else if (['c', 'comment', 'ci', 'comment_italic'].includes(name) && /^(verse|chorus|bridge|pre|tag|intro|ending|പല്ലവി|ചരണം|അനുപല്ലവി)/i.test(val)) out.push('', val);
      continue;
    }
    if (/^\s*#/.test(raw)) continue;
    out.push(raw.replace(/\[[^\]]*\]/g, '').replace(/\s{2,}/g, ' ').trimEnd());
  }
  return { title, author, copyright, ccli, key, sections: parseLyrics(out.join('\n')) };
}

// ---- CCLI SongSelect .usr -------------------------------------------------
export function importUsr(text, fallbackTitle) {
  const get = (k) => (text.match(new RegExp(`^${k}=(.*)$`, 'mi')) || [])[1] || '';
  const fields = get('Fields').split('/t');
  const words = get('Words').split('/t');
  const lyrics = fields.map((f, i) => `${f}\n${(words[i] || '').split('/n').join('\n')}`).join('\n\n');
  return { title: get('Title') || fallbackTitle, author: get('Author').replace(/\|/g, ', '), copyright: get('Copyright').replace(/\|/g, ', '), ccli: get('\\[S A?(\\d+)\\]') || (text.match(/\[S A?(\d+)\]/) || [])[1] || '', sections: parseLyrics(lyrics) };
}

// ---- OpenLyrics XML -------------------------------------------------------
function textOf(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node === 'object') return node['#text'] != null ? String(node['#text']) : Object.entries(node).filter(([k]) => !k.startsWith('@')).map(([, v]) => textOf(v)).join('');
  return '';
}
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

export function importOpenLyrics(text, fallbackTitle) {
  // keep <br/> as newlines before parsing
  const doc = xml.parse(text.replace(/<br\s*\/?>/g, '\n').replace(/<chord[^>]*\/>/g, '').replace(/<\/?chord[^>]*>/g, '').replace(/<comment>.*?<\/comment>/gs, ''));
  const song = doc.song;
  if (!song) throw new Error('Not an OpenLyrics file');
  const props = song.properties || {};
  const title = textOf(arr(props.titles?.title)[0]) || fallbackTitle;
  const author = arr(props.authors?.author).map(textOf).join(', ');
  const sections = [];
  for (const v of arr(song.lyrics?.verse)) {
    const name = v['@name'] || 'v1';
    const type = (name[0] || 'v').toLowerCase();
    const num = parseInt(name.slice(1), 10) || null;
    const lines = arr(v.lines).map(textOf).join('\n').split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length) sections.push({ id: name.toLowerCase(), type: 'vcpbtie'.includes(type) ? type : 'o', num, lines });
  }
  const order = (props.verseOrder ? textOf(props.verseOrder) : '').toLowerCase().split(/\s+/).filter((id) => sections.some((s) => s.id === id));
  return { title, author, copyright: textOf(props.copyright), ccli: textOf(props.ccliNo), key: textOf(props.key), sections, order };
}

// ---- OpenLP database ------------------------------------------------------
async function importOpenLP(buf) {
  const SQLm = await sqlite();
  const db = new SQLm.Database(buf);
  const songs = [];
  const res = db.exec('SELECT id, title, alternate_title, lyrics, verse_order, copyright, ccli_number FROM songs');
  const authorsQ = (() => { try { return db.exec('SELECT asn.song_id, a.display_name FROM authors_songs asn JOIN authors a ON a.id = asn.author_id'); } catch { return []; } })();
  const authors = {};
  for (const [sid, name] of authorsQ[0]?.values || []) (authors[sid] ||= []).push(name);
  for (const [id, title, alt, lyrics, order, copyright, ccli] of res[0]?.values || []) {
    const doc = xml.parse(String(lyrics || ''));
    const sections = [];
    for (const v of arr(doc.song?.lyrics?.verse)) {
      const type = (v['@type'] || 'v').toLowerCase();
      const num = parseInt(v['@label'], 10) || null;
      const lines = textOf(v).replace(/\[---\]|\[===\]/g, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length) sections.push({ id: `${type}${num || ''}`, type: 'vcpbtie'.includes(type) ? type : 'o', num, lines });
    }
    const ord = String(order || '').toLowerCase().split(/\s+/).filter((x) => sections.some((s) => s.id === x));
    songs.push({ title, altTitle: alt || '', author: (authors[id] || []).join(', '), copyright: copyright || '', ccli: ccli || '', sections, order: ord });
  }
  db.close();
  return songs;
}

// ---- EasyWorship ----------------------------------------------------------
function ewSongsFromDbs(songDb, wordDb) {
  const cols = songDb.exec("PRAGMA table_info(song)")[0]?.values.map((r) => r[1]) || [];
  if (!cols.length) throw new Error('No "song" table found (choose Songs.db from the EasyWorship Data folder)');
  const pick = ['rowid', 'title', ...['author', 'copyright', 'vendor_id', 'administrator'].filter((c) => cols.includes(c))];
  const rows = songDb.exec(`SELECT ${pick.join(',')} FROM song`)[0];
  const words = {};
  const wcols = wordDb.exec("PRAGMA table_info(word)")[0]?.values.map((r) => r[1]) || [];
  if (wcols.includes('song_id')) {
    for (const [sid, w] of wordDb.exec('SELECT song_id, words FROM word')[0]?.values || []) words[sid] = w;
  }
  const out = [];
  for (const r of rows?.values || []) {
    const rec = Object.fromEntries(pick.map((c, i) => [c, r[i]]));
    const text = rtfToText(String(words[rec.rowid] || ''));
    out.push({ title: rec.title || 'Untitled', author: rec.author || '', copyright: rec.copyright || '', ccli: rec.vendor_id ? String(rec.vendor_id) : '', sections: parseLyrics(normalizeMl(text)) });
  }
  return out;
}

async function importEasyWorshipDb(file, buf, warnings) {
  const SQLm = await sqlite();
  const dir = path.dirname(file);
  const name = path.basename(file).toLowerCase();
  let songsPath = file, wordsPath = path.join(dir, 'SongWords.db');
  if (name === 'songwords.db') { songsPath = path.join(dir, 'Songs.db'); wordsPath = file; }
  if (!fs.existsSync(wordsPath)) {
    const alt = fs.readdirSync(dir).find((f) => f.toLowerCase() === 'songwords.db');
    if (alt) wordsPath = path.join(dir, alt);
  }
  const songDb = new SQLm.Database(songsPath === file ? buf : fs.readFileSync(songsPath));
  let wordDb = songDb;
  if (fs.existsSync(wordsPath)) wordDb = new SQLm.Database(fs.readFileSync(wordsPath));
  else warnings.push('SongWords.db was not found next to Songs.db, so lyrics may be missing.');
  const out = ewSongsFromDbs(songDb, wordDb);
  songDb.close(); if (wordDb !== songDb) wordDb.close();
  return out;
}

async function importEwsx(buf, warnings) {
  const zip = await JSZip.loadAsync(buf);
  const SQLm = await sqlite();
  const dbs = Object.values(zip.files).filter((f) => /\.db$/i.test(f.name));
  for (const f of dbs) {
    const db = new SQLm.Database(await f.async('uint8array'));
    try {
      const has = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='song'");
      if (has.length) { const r = ewSongsFromDbs(db, db); db.close(); return r; }
    } catch (e) { warnings.push(e.message); }
    db.close();
  }
  throw new Error('No song database found inside the .ewsx file');
}

// ---- ProPresenter 6 (.pro6, XML) -----------------------------------------
export function importPro6(text, fallbackTitle) {
  const doc = xml.parse(text);
  const root = doc.RVPresentationDocument;
  if (!root) throw new Error('Not a ProPresenter 6 file');
  const title = fallbackTitle;
  const sections = [];
  const groups = [];
  (function walk(n) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(walk); return; }
    for (const [k, v] of Object.entries(n)) {
      if (k === 'RVSlideGrouping') arr(v).forEach((g) => groups.push(g));
      else if (typeof v === 'object') walk(v);
    }
  })(root);
  let counts = {};
  for (const g of groups) {
    const label = g['@name'] || 'Verse';
    const lines = [];
    (function walk(n) {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      for (const [k, v] of Object.entries(n)) {
        if (k === 'NSString' || k === 'RVTextElement') {
          for (const s of arr(v)) {
            const kind = s['@rvXMLIvarName'];
            const raw = typeof s === 'string' ? '' : (s['#text'] || s['@RTFData'] || s['@PlainText'] || '');
            if (kind && kind !== 'PlainText' && kind !== 'RTFData') continue;
            if (!raw) { walk(s); continue; }
            try {
              const decoded = Buffer.from(String(raw), 'base64').toString('utf8');
              const t = decoded.startsWith('{\\rtf') ? rtfToText(decoded) : decoded;
              if (kind === 'PlainText' || !lines.length) lines.push(...t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
            } catch { /* ignore */ }
          }
        } else if (typeof v === 'object') walk(v);
      }
    })(g);
    if (!lines.length) continue;
    const parsed = parseLyrics(`${label}\n${[...new Set(lines)].join('\n')}`)[0];
    if (parsed) {
      counts[parsed.id] = (counts[parsed.id] || 0) + 1;
      if (counts[parsed.id] > 1) parsed.id += `_${counts[parsed.id]}`;
      sections.push(parsed);
    }
  }
  const ccli = root['@CCLISongNumber'] || '';
  return { title: root['@CCLISongTitle'] || title, author: root['@CCLIAuthor'] || '', copyright: root['@CCLICopyrightYear'] ? `© ${root['@CCLICopyrightYear']} ${root['@CCLIPublisher'] || ''}`.trim() : '', ccli, sections };
}

// ---- ProPresenter 7 (.pro, protobuf) -------------------------------------
// The format is protobuf; rather than shipping the schema we pull the embedded RTF blocks out in order.
// Group names are recovered from short UTF-8 strings that precede each group (best effort).
export function importPro7(buf, fallbackTitle) {
  const s = buf.toString('latin1');
  const texts = [];
  let i = 0;
  while ((i = s.indexOf('{\\rtf', i)) !== -1) {
    let depth = 0, j = i;
    for (; j < s.length; j++) {
      if (s[j] === '\\') { j++; continue; }
      if (s[j] === '{') depth++;
      else if (s[j] === '}') { depth--; if (depth === 0) break; }
    }
    const rtf = Buffer.from(s.slice(i, j + 1), 'latin1').toString('utf8');
    const t = rtfToText(rtf).trim();
    if (t && texts[texts.length - 1] !== t) texts.push(t);
    i = j + 1;
  }
  if (!texts.length) throw new Error('No slide text found in ProPresenter 7 file');
  const lyrics = texts.map((t) => t).join('\n\n');
  return { title: fallbackTitle, sections: parseLyrics(lyrics) };
}

// ---- FreeShow (.show, JSON) -------------------------------------------------
export function importFreeShow(text, fallbackTitle) {
  const data = JSON.parse(text);
  const list = Array.isArray(data) && typeof data[0] === 'string' ? [data] : Array.isArray(data) ? data : [[null, data]];
  return list.map(([, show]) => {
    const slides = show.slides || {};
    const layoutId = show.settings?.activeLayout || Object.keys(show.layouts || {})[0];
    const layout = show.layouts?.[layoutId]?.slides || Object.keys(slides).map((id) => ({ id }));
    const sections = [];
    const order = [];
    const seen = {};
    for (const ref of layout) {
      const sl = slides[ref.id];
      if (!sl) continue;
      const lines = [];
      const collect = (s) => (s.items || []).forEach((it) => (it.lines || []).forEach((ln) => { const t = (ln.text || []).map((x) => x.value || '').join(''); if (t.trim()) lines.push(t.trim()); }));
      collect(sl);
      for (const childId of sl.children || []) if (slides[childId]) collect(slides[childId]);
      if (!lines.length) continue;
      const label = sl.group || 'Verse';
      if (!seen[ref.id]) {
        const p = parseLyrics(`${label}\n${lines.join('\n')}`)[0];
        let id = p.id, n = 2;
        while (sections.some((x) => x.id === id)) id = `${p.id}_${n++}`;
        p.id = id;
        sections.push(p);
        seen[ref.id] = id;
      }
      order.push(seen[ref.id]);
    }
    return { title: show.name || fallbackTitle, author: show.meta?.author || '', copyright: show.meta?.copyright || '', ccli: show.meta?.CCLI || '', sections, order };
  });
}

// ---- Word / PowerPoint ----------------------------------------------------
async function importDocx(buf, base) {
  const mammoth = (await import('mammoth')).default;
  const { value } = await mammoth.extractRawText({ buffer: buf });
  return importText(normalizeMl(value), base);
}

async function importPptx(buf, base) {
  const zip = await JSZip.loadAsync(buf);
  const slideFiles = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/g).pop()) - parseInt(b.match(/\d+/g).pop()));
  const blocks = [];
  for (const f of slideFiles) {
    const x = await zip.file(f).async('string');
    const paras = x.split(/<\/a:p>/).map((p) => (p.match(/<a:t>([^<]*)<\/a:t>/g) || []).map((t) => t.replace(/<\/?a:t>/g, '')).join('')).map((t) => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim()).filter(Boolean);
    if (paras.length) blocks.push(paras.join('\n'));
  }
  const title = blocks.length && blocks[0].split('\n').length === 1 ? blocks.shift() : base;
  return { title, sections: parseLyrics(normalizeMl(blocks.join('\n\n'))) };
}

// ---- Deepam backup / song list JSON --------------------------------------
function importBackup(text) {
  const d = JSON.parse(text);
  const songs = Array.isArray(d) ? d : d.songs || [];
  return songs.map((s) => ({ ...s, id: undefined }));
}
