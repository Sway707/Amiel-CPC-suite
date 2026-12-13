// VerseVIEW songs: its song database (song/default.db, table "sm") and its XML song exports
// (<songDB><type>XMLsong</type><song>…</song></songDB>). In both, a song's slides are joined
// with the marker "<slide>", lines may be separated by <br>, and a second language (often the
// Malayalam song in English letters, or an English translation) is in lyrics2 / <slide2>.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { normalizeMl } from '../../shared/malayalam.js';

const clean = (t) => normalizeMl(String(t ?? '')
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(?:p|div|span|font|b|i|u)[^>]*>/gi, '').replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
  .replace(/\r\n?/g, '\n'));

/** "<slide>"-joined text → slides, each an array of lines. */
export function splitSlides(text) {
  return String(text ?? '').split(/<slide>/i).map((s) => clean(s).split('\n').map((l) => l.trim()).filter(Boolean)).filter((l) => l.length);
}

/**
 * One VerseVIEW record → song fields. Each slide becomes a section; a slide that comes back
 * (the chorus) becomes one section shown in each place. Leading stanza numbers ("1.", "2)")
 * become verse numbers. lyrics2 becomes the song's parallel translation, slide for slide.
 */
export function verseViewSong(rec) {
  const slides = splitSlides(rec.lyrics);
  if (!slides.length) return null;
  const second = splitSlides(rec.lyrics2);
  const keyOf = (lines) => lines.join('\n').replace(/^\s*\d+\s*[.):-]\s*/, '').toLowerCase().replace(/\s+/g, ' ');
  const count = new Map();
  for (const s of slides) count.set(keyOf(s), (count.get(keyOf(s)) || 0) + 1);
  const byKey = new Map();
  const sections = [], order = [], translation = {};
  let verse = 0, chorus = 0;
  slides.forEach((lines, i) => {
    const k = keyOf(lines);
    let sec = byKey.get(k);
    if (!sec) {
      const m = /^\s*(\d+)\s*[.):-]\s*(.*)$/.exec(lines[0]);
      const body = m ? [m[2], ...lines.slice(1)].filter(Boolean) : lines;
      if (count.get(k) > 1 && !m) { chorus++; sec = { id: chorus > 1 ? `c${chorus}` : 'c', type: 'c', num: chorus > 1 ? chorus : null, lines: body }; }
      else { const n = m ? +m[1] : ++verse; if (m) verse = Math.max(verse, n); sec = { id: `v${n}`, type: 'v', num: n, lines: body }; }
      // two slides numbered the same: keep them apart
      while (sections.some((x) => x.id === sec.id)) sec = { ...sec, id: `${sec.id}x`, num: null };
      byKey.set(k, sec);
      sections.push(sec);
      if (second[i]?.length) translation[sec.id] = second[i].map((l) => l.replace(/^\s*\d+\s*[.):-]\s*/, ''));
    }
    order.push(sec.id);
  });
  const tags = [rec.cat, rec.subcat, ...String(rec.tags || '').split(/[,\x1F]/)].map((t) => String(t || '').trim()).filter((t) => t && !/^_/.test(t) && t !== 'null');
  const simple = order.length === sections.length && order.every((id, i) => id === sections[i].id);
  return {
    title: clean(rec.name).replace(/\s+/g, ' ').trim() || 'Untitled',
    altTitle: clean(rec.name2 || rec.title2 || '').replace(/\s+/g, ' ').trim(),
    copyright: rec.copy && rec.copy !== 'null' ? String(rec.copy) : '',
    key: rec.key && rec.key !== 'null' ? String(rec.key) : '',
    tags: [...new Set(tags)].slice(0, 6),
    sections,
    order: simple ? [] : order,
    translation: Object.keys(translation).length ? translation : null,
  };
}

/** Is this XML a VerseVIEW song export? */
export function isVerseViewXml(text) { return /<songDB[\s>]/i.test(text.slice(0, 4000)) && /<type>\s*XMLsong\s*<\/type>/i.test(text.slice(0, 4000)); }

/** VerseVIEW XML song export → songs. */
export function importVerseViewXml(text) {
  const out = [];
  const tag = (block, name) => {
    const m = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'i').exec(block);
    if (!m) return '';
    const v = m[1];
    const cd = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(v);
    return cd ? cd[1] : v;
  };
  for (const m of text.matchAll(/<song>([\s\S]*?)<\/song>/gi)) {
    const b = m[1];
    const s = verseViewSong({ name: tag(b, 'name'), name2: tag(b, 'name2'), lyrics: tag(b, 'slide'), lyrics2: tag(b, 'slide2'), copy: tag(b, 'copyright'), key: tag(b, 'key'), tags: tag(b, 'tags'), cat: tag(b, 'category'), subcat: tag(b, 'subcat') });
    if (s) out.push(s);
  }
  return out;
}

/** Is this SQLite database VerseVIEW's (a table "sm" with name and lyrics)? */
export function isVerseViewDb(db) {
  const cols = db.exec("PRAGMA table_info(sm)")[0]?.values.map((r) => r[1]) || [];
  return cols.includes('name') && cols.some((c) => /^lyrics/.test(c));
}

/** VerseVIEW song database (sql.js Database) → songs. Columns differ between versions, so only those present are read. */
export function importVerseViewDb(db) {
  const cols = db.exec("PRAGMA table_info(sm)")[0]?.values.map((r) => r[1]) || [];
  const want = ['name', 'title2', 'lyrics', 'lyrics2', 'copy', 'key', 'tags', 'cat', 'subcat'].filter((c) => cols.includes(c));
  const res = db.exec(`SELECT ${want.join(',')} FROM sm`)[0];
  const out = [];
  for (const row of res?.values || []) {
    const rec = Object.fromEntries(want.map((c, i) => [c, row[i]]));
    const s = verseViewSong({ ...rec, name2: rec.title2 });
    if (s) out.push(s);
  }
  return out;
}

/**
 * Where VerseVIEW keeps its songs on this computer: the user's database (in the app's
 * "Local Store") and the one that came with the program. Newest and biggest first.
 */
export function findVerseViewDbs({ home = os.homedir(), env = process.env, platform = process.platform } = {}) {
  const roots = [];
  const ls = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
  const vv = (n) => /verse\s*view/i.test(n);
  const storeDirs = platform === 'win32'
    ? [env.APPDATA || path.join(home, 'AppData', 'Roaming')]
    : platform === 'darwin' ? [path.join(home, 'Library', 'Application Support'), path.join(home, 'Library', 'Preferences')] : [path.join(home, '.appdata'), path.join(home, '.config')];
  for (const d of storeDirs) {
    for (const e of ls(d)) {
      if (!e.isDirectory() || !vv(e.name)) continue;
      roots.push(path.join(d, e.name, 'Local Store', 'song', 'default.db'));
      // AIR puts a publisher id after the name, e.g. VerseVIEW.ABCD1234…
      for (const x of ls(path.join(d, e.name))) if (x.isDirectory()) roots.push(path.join(d, e.name, x.name, 'song', 'default.db'));
    }
  }
  const programDirs = platform === 'win32'
    ? [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs')].filter(Boolean)
    : platform === 'darwin' ? ['/Applications', path.join(home, 'Applications')] : [];
  for (const d of programDirs) {
    for (const e of ls(d)) {
      if (!vv(e.name)) continue;
      roots.push(path.join(d, e.name, 'song', 'default.db'));
      roots.push(path.join(d, e.name, 'Contents', 'Resources', 'song', 'default.db'));
    }
  }
  const found = [...new Set(roots)].map((p) => { try { const st = fs.statSync(p); return st.isFile() ? { path: p, size: st.size, mtime: st.mtimeMs } : null; } catch { return null; } }).filter(Boolean);
  return found.sort((a, b) => b.size - a.size || b.mtime - a.mtime);
}
