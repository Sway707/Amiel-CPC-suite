// VerseVIEW songs: its song database (older song/default.db, table "sm"; newer song/songs.db, table "songs") and its XML song exports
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

/** Is this SQLite database VerseVIEW's? Older versions: table "sm"; newer versions (song/songs.db): table "songs". */
export function isVerseViewDb(db) {
  const colsOf = (t) => db.exec(`PRAGMA table_info(${t})`)[0]?.values.map((r) => r[1]) || [];
  const sm = colsOf('sm'), songs = colsOf('songs');
  return (sm.includes('name') && sm.some((c) => /^lyrics/.test(c))) || (songs.includes('name') && songs.includes('lyrics'));
}

const json = (v, fallback) => { try { const x = JSON.parse(v); return x ?? fallback; } catch { return fallback; } };

/** VerseVIEW song database (sql.js Database) → songs. Columns differ between versions, so only those present are read. */
export function importVerseViewDb(db) {
  const out = [];
  const colsOf = (t) => db.exec(`PRAGMA table_info(${t})`)[0]?.values.map((r) => r[1]) || [];
  // older VerseVIEW: lyrics are "<slide>"-joined text, a second language in lyrics2
  const sm = colsOf('sm');
  if (sm.includes('name')) {
    const want = ['name', 'title2', 'lyrics', 'lyrics2', 'copy', 'key', 'tags', 'cat', 'subcat'].filter((c) => sm.includes(c));
    for (const row of db.exec(`SELECT ${want.join(',')} FROM sm`)[0]?.values || []) {
      const rec = Object.fromEntries(want.map((c, i) => [c, row[i]]));
      const s = verseViewSong({ ...rec, name2: rec.title2 });
      if (s) out.push(s);
    }
  }
  // newer VerseVIEW: lyrics are JSON [{ font, slides: [...] }, { font, slides: [...] }] (second language second),
  // tags a JSON list, the song's own-language title in "title"
  const sg = colsOf('songs');
  if (sg.includes('name') && sg.includes('lyrics')) {
    const want = ['name', 'title', 'lyrics', 'author', 'copyright', 'key', 'tags', 'category'].filter((c) => sg.includes(c));
    for (const row of db.exec(`SELECT ${want.join(',')} FROM songs`)[0]?.values || []) {
      const rec = Object.fromEntries(want.map((c, i) => [c, row[i]]));
      const parts = json(rec.lyrics, null);
      const slides = (i) => (Array.isArray(parts) ? parts[i]?.slides || [] : []).map((x) => String(x ?? '').replace(/\n/g, '<br>')).join('<slide>');
      const lyrics = Array.isArray(parts) ? slides(0) : String(rec.lyrics || '');
      const tags = json(rec.tags, String(rec.tags || '').split(','));
      const s = verseViewSong({ name: rec.name, name2: rec.title, lyrics, lyrics2: Array.isArray(parts) ? slides(1) : '', copy: rec.copyright, key: rec.key, cat: rec.category, tags: (Array.isArray(tags) ? tags : []).join(',') });
      if (s) { if (rec.author && rec.author !== 'null') s.author = String(rec.author); out.push(s); }
    }
  }
  return out;
}

/**
 * Where VerseVIEW keeps its songs on this computer: the user's database (in the app's
 * "Local Store") and the one that came with the program. Newest and biggest first.
 */
export function findVerseViewDbs({ home = os.homedir(), env = process.env, platform = process.platform } = {}) {
  const ls = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
  const vv = (n) => /verse\s*view/i.test(n);
  const storeDirs = platform === 'win32'
    ? [env.APPDATA || path.join(home, 'AppData', 'Roaming'), env.LOCALAPPDATA || path.join(home, 'AppData', 'Local')]
    : platform === 'darwin'
      ? [path.join(home, 'Library', 'Application Support'), path.join(home, 'Library', 'Preferences'), path.join(home, 'Library', 'Containers'), path.join(home, 'Documents')]
      : [path.join(home, '.appdata'), path.join(home, '.config'), path.join(home, '.local', 'share')];
  const programDirs = platform === 'win32'
    ? [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs')].filter(Boolean)
    : platform === 'darwin' ? ['/Applications', path.join(home, 'Applications'), path.join(home, 'Downloads'), path.join(home, 'Desktop')] : [];
  // VerseVIEW keeps songs in song/default.db (older) or song/songs.db (newer), inside its own folder
  // ("Local Store" for the user's copy, or inside the program / .app for the starter songs).
  // Look through every VerseVIEW folder a few levels deep rather than guess the exact path.
  const found = new Map();
  let budget = 20000;
  const walk = (dir, depth) => {
    for (const e of ls(dir)) {
      if (--budget < 0) return;
      const p = path.join(dir, e.name);
      if (e.isFile() && /^(default|songs)\.db$/i.test(e.name) && /^song$/i.test(path.basename(dir))) found.set(p, true);
      else if (e.isDirectory() && depth > 0 && !/^(node_modules|\.git|Frameworks|_CodeSignature|locales)$/.test(e.name)) walk(p, depth - 1);
    }
  };
  for (const d of [...storeDirs, ...programDirs]) for (const e of ls(d)) if (vv(e.name)) walk(path.join(d, e.name), 7);
  const files = [...found.keys()].map((p) => { try { const st = fs.statSync(p); return st.isFile() ? { path: p, size: st.size, mtime: st.mtimeMs, user: /Local Store|Application Support|AppData|\.config/i.test(p) } : null; } catch { return null; } }).filter(Boolean);
  // the user's own songs first (they include anything added), then the biggest and newest
  return files.sort((a, b) => b.user - a.user || b.size - a.size || b.mtime - a.mtime).map(({ user, ...f }) => f);
}
