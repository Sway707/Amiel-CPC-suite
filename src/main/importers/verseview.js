// VerseVIEW songs: its song database (older song/default.db, table "sm"; newer song/songs.db, table "songs") and its XML song exports
// (<songDB><type>XMLsong</type><song>…</song></songDB>). In both, a song's slides are joined
// with the marker "<slide>", lines may be separated by <br>, and a second language (often the
// Malayalam song in English letters, or an English translation) is in lyrics2 / <slide2>.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { normalizeMl } from '../../shared/malayalam.js';
import { fixLegacySong } from '../../shared/legacy-tamil.js';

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
  // the song's VerseVIEW number: "serial" in newer VerseVIEW, kept in "subcat" by older versions
  const numOf = (v) => { const m = /^\s*#?\s*(\d{1,6})\s*$/.exec(String(v ?? '')); return m ? String(+m[1]) : ''; };
  const number = numOf(rec.serial) || numOf(rec.subcat);
  const tags = [rec.cat, numOf(rec.subcat) ? '' : rec.subcat, ...String(rec.tags || '').split(/[,\x1F]/)].map((t) => String(t || '').trim()).filter((t) => t && !/^_/.test(t) && t !== 'null');
  const simple = order.length === sections.length && order.every((id, i) => id === sections[i].id);
  // some VerseVIEW songs (Tamil ones, for example) are stored in old Bamini font codes: make them Unicode
  return fixLegacySong({
    title: clean(rec.name).replace(/\s+/g, ' ').trim() || 'Untitled',
    altTitle: clean(rec.name2 || rec.title2 || '').replace(/\s+/g, ' ').trim(),
    copyright: rec.copy && rec.copy !== 'null' ? String(rec.copy) : '',
    key: rec.key && rec.key !== 'null' ? String(rec.key) : '',
    number,
    tags: [...new Set(tags)].slice(0, 6),
    sections,
    order: simple ? [] : order,
    translation: Object.keys(translation).length ? translation : null,
  });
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
    const want = ['name', 'title', 'serial', 'lyrics', 'author', 'copyright', 'key', 'tags', 'category'].filter((c) => sg.includes(c));
    for (const row of db.exec(`SELECT ${want.join(',')} FROM songs`)[0]?.values || []) {
      const rec = Object.fromEntries(want.map((c, i) => [c, row[i]]));
      const parts = json(rec.lyrics, null);
      const slides = (i) => (Array.isArray(parts) ? parts[i]?.slides || [] : []).map((x) => String(x ?? '').replace(/\n/g, '<br>')).join('<slide>');
      const lyrics = Array.isArray(parts) ? slides(0) : String(rec.lyrics || '');
      const tags = json(rec.tags, String(rec.tags || '').split(','));
      const s = verseViewSong({ name: rec.name, name2: rec.title, serial: rec.serial, lyrics, lyrics2: Array.isArray(parts) ? slides(1) : '', copy: rec.copyright, key: rec.key, cat: rec.category, tags: (Array.isArray(tags) ? tags : []).join(',') });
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
  const walk = (dir, depth, user) => {
    for (const e of ls(dir)) {
      if (--budget < 0) return;
      const p = path.join(dir, e.name);
      if (e.isFile() && /^(default|songs)\.db$/i.test(e.name) && /^song$/i.test(path.basename(dir))) { if (!found.has(p)) found.set(p, user); }
      else if (e.isDirectory() && depth > 0 && !/^(node_modules|\.git|Frameworks|_CodeSignature|locales)$/.test(e.name)) walk(p, depth - 1, user);
    }
  };
  // the user's own copy (in the app-data folders) is marked so it comes first
  for (const d of storeDirs) for (const e of ls(d)) if (vv(e.name)) walk(path.join(d, e.name), 7, true);
  for (const d of programDirs) for (const e of ls(d)) if (vv(e.name)) walk(path.join(d, e.name), 7, false);
  const files = [...found].map(([p, user]) => { try { const st = fs.statSync(p); return st.isFile() ? { path: p, size: st.size, mtime: st.mtimeMs, user } : null; } catch { return null; } }).filter(Boolean);
  // the user's own songs first (they include anything added), then the biggest and newest
  return files.sort((a, b) => b.user - a.user || b.size - a.size || b.mtime - a.mtime).map(({ user, ...f }) => f);
}

/**
 * Search the whole of the user's files for VerseVIEW songs when they are not where VerseVIEW
 * normally keeps them: song databases (songs.db / default.db) and songs exported as .xml.
 * Skips system and hidden folders. Returns candidate paths (databases still need checking:
 * other programs also have files called songs.db). Stops after `timeLimitMs` or when `signal.aborted`.
 */
export async function deepFindVerseView({ home = os.homedir(), env = process.env, platform = process.platform, onProgress = () => {}, signal = {}, timeLimitMs = 120000, readHead } = {}) {
  const fsp = fs.promises;
  const t0 = Date.now();
  const roots = [home];
  if (platform === 'darwin') roots.push('/Applications', '/Users/Shared');
  if (platform === 'win32') roots.push(...[env.ProgramFiles, env['ProgramFiles(x86)'], env.PUBLIC].filter(Boolean));
  const SKIP = /^(node_modules|\.git|\.Trash|\$Recycle\.Bin|Caches?|Cache|CachedData|Logs|tmp|temp|Temp|GPUCache|Code Cache|DerivedData|Photos Library\.photoslibrary|Music Library\.musiclibrary|iPhoto Library|Final Cut.*|.*\.(photoslibrary|musiclibrary|fcpbundle|imovielibrary|tvlibrary|lrdata|xcodeproj|framework|bundle|plugin|kext))$/i;
  // inside Library only the places programs keep their data are worth a look
  const LIBRARY_OK = /^(Application Support|Containers|Group Containers|Preferences)$/;
  const isVV = (p) => /verse\s*view/i.test(p);
  const dbs = [], xmls = [];
  let dirs = 0, last = 0;
  const queue = roots.map((d) => ({ dir: d, depth: 0 }));
  const seen = new Set();
  while (queue.length) {
    if (signal.aborted || Date.now() - t0 > timeLimitMs) break;
    const { dir, depth } = queue.shift();
    if (seen.has(dir)) continue;
    seen.add(dir);
    let entries;
    try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { continue; }
    dirs++;
    if (Date.now() - last > 200) { last = Date.now(); onProgress({ dirs, dir, found: dbs.length + xmls.length }); }
    const inLibrary = path.basename(dir) === 'Library' && path.dirname(dir) === home;
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (inLibrary && !LIBRARY_OK.test(e.name)) continue;
        if ((e.name.startsWith('.') && !isVV(e.name)) || SKIP.test(e.name)) continue;
        // programs (.app) other than VerseVIEW have nothing for us
        if (/\.app$/i.test(e.name) && !isVV(e.name)) continue;
        if (platform === 'win32' && depth === 0 && dir !== home && !isVV(e.name)) continue; // in Program Files, only VerseVIEW's own folder
        if (depth < 14) queue.push({ dir: p, depth: depth + 1 });
      } else if (e.isFile()) {
        if (/^(songs|default)\.db$/i.test(e.name) || (/\.(db|sqlite)$/i.test(e.name) && isVV(p))) dbs.push(p);
        else if (/\.xml$/i.test(e.name) && xmls.length < 200) {
          // a VerseVIEW song export says so in its first lines
          try {
            const head = readHead ? await readHead(p) : await (async () => { const fh = await fsp.open(p, 'r'); try { const b = Buffer.alloc(4096); const { bytesRead } = await fh.read(b, 0, 4096, 0); return b.subarray(0, bytesRead).toString('utf8'); } finally { await fh.close(); } })();
            if (isVerseViewXml(head)) xmls.push(p);
          } catch { /* unreadable */ }
        }
      }
    }
  }
  onProgress({ dirs, dir: '', found: dbs.length + xmls.length, done: true });
  return { dbs, xmls, dirs, timedOut: Date.now() - t0 > timeLimitMs, canceled: !!signal.aborted };
}
