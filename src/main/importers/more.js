// More song formats, mostly for moving a whole church library at once:
//   SongBeamer (.sng), OpenSong (files with no extension / .xml), OpenLP services (.osz/.oszl),
//   Quelea (.qsp song packs, .qsch schedules), VideoPsalm (.json songbooks), spreadsheets (.csv/.tsv/.xlsx)
import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import { parseLyrics } from '../../shared/songs.js';
import { normalizeMl } from '../../shared/malayalam.js';

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', trimValues: false, processEntities: true, htmlEntities: true });
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const str = (x) => (x == null ? '' : typeof x === 'object' ? String(x['#text'] ?? '') : String(x)).trim();

// ---- SongBeamer .sng --------------------------------------------------------
// "#Key=Value" header lines, then parts separated by "---" lines. With #LangCount=2 the lines
// alternate between the languages; the first language becomes the song, the second its translation.
export function importSongBeamer(text, fallbackTitle) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const meta = {};
  let i = 0;
  while (i < lines.length && /^#\w+=/.test(lines[i])) { const m = lines[i].match(/^#(\w+)=(.*)$/); meta[m[1].toLowerCase()] = m[2].trim(); i++; }
  const langs = Math.max(1, parseInt(meta.langcount, 10) || 1);
  const parts = lines.slice(i).join('\n').split(/^-{2,3}\s*$/m).map((p) => p.split('\n').filter((l) => l.trim()));
  const out = [];
  const translation = {};
  const SB_LABEL = /^(verse|vers|strophe|chorus|refrain|pre-?chorus|pre-?refrain|bridge|intro|outro|ending|coda|interlude|misc|part|unbekannt|unknown|unbenannt)\s*\d*[a-z]?$/i;
  for (const p of parts) {
    if (!p.length) continue;
    let label = '';
    if (SB_LABEL.test(p[0].trim()) || /^(പല്ലവി|അനുപല്ലവി|ചരണം)\s*\d*$/.test(p[0].trim())) label = p.shift().trim()
      .replace(/^(strophe|vers)(?!e)/i, 'Verse').replace(/^(pre-?refrain)/i, 'Pre-Chorus').replace(/^(misc|part|unbekannt|unknown|unbenannt)/i, 'Other');
    const primary = p.filter((_, k) => k % langs === 0);
    const second = langs > 1 ? p.filter((_, k) => k % langs === 1) : [];
    out.push({ label, primary, second });
  }
  const text2 = out.map((o) => `${o.label}\n${o.primary.join('\n')}`).join('\n\n');
  const sections = parseLyrics(text2);
  sections.forEach((s, k) => { if (out[k]?.second.length) translation[s.id] = out[k].second; });
  // VerseOrder uses the part names: map them onto our section ids
  const order = [];
  if (meta.verseorder) {
    for (const name of meta.verseorder.split(',').map((x) => x.trim().toLowerCase())) {
      const k = out.findIndex((o) => o.label.toLowerCase() === name.replace(/^(strophe|vers)(?!e)/, 'verse').replace(/^refrain/, 'chorus') || o.label.toLowerCase() === name);
      if (k >= 0 && sections[k]) order.push(sections[k].id);
    }
  }
  return { title: meta.title || fallbackTitle, author: meta.author || meta.melody || '', copyright: meta['(c)'] || meta.copyright || '', ccli: meta.ccli || '', key: meta.key || '', sections, order, translation: Object.keys(translation).length ? translation : null };
}

// ---- OpenSong ---------------------------------------------------------------
// <song><title/><author/><lyrics>[V1]\n.chords\n lyric line</lyrics><presentation>V1 C V2</presentation></song>
export function isOpenSong(text) { return /<song[\s>]/i.test(text.slice(0, 600)) && /<lyrics/i.test(text) && !/openlyrics\.info/i.test(text); }
export function importOpenSong(text, fallbackTitle) {
  const d = xml.parse(text).song || {};
  const raw = str(d.lyrics).replace(/\r\n?/g, '\n');
  const blocks = [];
  let cur = null;
  for (const line of raw.split('\n')) {
    const tag = line.match(/^\s*\[([^\]]+)\]\s*$/);
    if (tag) { cur = { tag: tag[1].trim(), lines: [] }; blocks.push(cur); continue; }
    if (/^[.;]/.test(line)) continue; // chords and comments
    if (!cur) { cur = { tag: 'V', lines: [] }; blocks.push(cur); }
    // "1 line" / "2 line" are per-verse lines inside a combined [V] block
    cur.lines.push(line.replace(/^[ 0-9]/, '').replace(/[|_]/g, ' ').replace(/\s{2,}/g, ' ').trim());
  }
  const name = (t) => { const m = t.match(/^([A-Za-z]+)\s*(\d*)$/); if (!m) return t; const k = m[1].toUpperCase(); const w = { V: 'Verse', C: 'Chorus', P: 'Pre-Chorus', B: 'Bridge', T: 'Tag', I: 'Intro', E: 'Ending' }[k[0]] || 'Other'; return `${w} ${m[2]}`.trim(); };
  const sections = parseLyrics(blocks.map((b) => `${name(b.tag)}\n${b.lines.join('\n')}`).join('\n\n'));
  const idByTag = {};
  blocks.filter((b) => b.lines.some((l) => l)).forEach((b, k) => { if (sections[k]) idByTag[b.tag.toUpperCase().replace(/\s+/g, '')] = sections[k].id; });
  const order = str(d.presentation).toUpperCase().split(/\s+/).map((t) => idByTag[t]).filter(Boolean);
  return { title: str(d.title) || fallbackTitle, author: str(d.author), copyright: str(d.copyright), ccli: str(d.ccli), key: str(d.key), sections, order };
}

// ---- OpenLP service files (.osz zip, .oszl) -------------------------------------
export async function importOpenLPService(buf, importOpenLyrics) {
  let json;
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    const zip = await JSZip.loadAsync(buf);
    const f = Object.values(zip.files).find((x) => /\.osj$/i.test(x.name));
    if (!f) throw new Error('No service data inside the OpenLP service file');
    json = JSON.parse(await f.async('string'));
  } else json = JSON.parse(buf.toString('utf8'));
  const songs = [];
  for (const entry of arr(json)) {
    const it = entry.serviceitem;
    if (!it || it.header?.name !== 'songs') continue;
    const h = it.header;
    if (h.xml_version) { try { songs.push(importOpenLyrics(h.xml_version, h.title || 'Untitled')); continue; } catch { /* fall back to the slides */ } }
    const parts = arr(it.data).map((d) => `${{ V: 'Verse', C: 'Chorus', P: 'Pre-Chorus', B: 'Bridge', E: 'Ending', I: 'Intro', O: 'Other' }[String(d.verseTag || 'V')[0].toUpperCase()] || 'Verse'} ${String(d.verseTag || '').slice(1)}\n${d.raw_slide || d.title || ''}`);
    songs.push({ title: h.title || 'Untitled', author: arr(h.footer).slice(1).join(' ').slice(0, 120), sections: parseLyrics(parts.join('\n\n')) });
  }
  if (!songs.length) throw new Error('No songs in this OpenLP service');
  return songs;
}

// ---- Quelea (.qsp song pack zip of XML songs, .qsch schedule) -----------------
function queleaSong(text) {
  const d = xml.parse(text).song;
  if (!d) return null;
  const secs = arr(d.lyrics?.section).map((s) => `${s['@title'] || ''}\n${str(s.lyrics)}`);
  return { title: str(d.title) || 'Untitled', author: str(d.author), ccli: str(d.ccli), copyright: str(d.copyright), key: str(d.key), sections: parseLyrics(secs.join('\n\n')) };
}
export async function importQuelea(buf) {
  const zip = await JSZip.loadAsync(buf);
  const out = [];
  for (const f of Object.values(zip.files)) {
    if (f.dir || !/\.xml$|^[^.]+$/i.test(f.name)) continue;
    const t = await f.async('string');
    if (/<schedule/i.test(t)) { for (const m of t.matchAll(/<song[\s>][\s\S]*?<\/song>/gi)) { const s = queleaSong(m[0]); if (s) out.push(s); } continue; }
    const s = queleaSong(t);
    if (s) out.push(s);
  }
  if (!out.length) throw new Error('No songs found in the Quelea file');
  return out;
}

// ---- VideoPsalm (.json songbook; keys are often unquoted) --------------------
export function isVideoPsalm(text) { return /\bSongs\b/.test(text.slice(0, 4000)) && /\bVerses\b/.test(text); }
export function importVideoPsalm(text) {
  let d;
  try { d = JSON.parse(text); } catch {
    // quote bare keys: {Guid:"x",Songs:[{Text:"..."}]}
    d = JSON.parse(text.replace(/([{,]\s*)([A-Za-z_][\w]*)\s*:/g, '$1"$2":').replace(/\t/g, ' '));
  }
  const out = [];
  for (const s of arr(d.Songs)) {
    const verses = arr(s.Verses);
    const parts = verses.map((v) => `${v.Tag ? 'Chorus' : ''}\n${String(v.Text || '').replace(/\r\n?/g, '\n')}`);
    out.push({ title: String(s.Text || s.Title || 'Untitled').trim(), author: [s.Author, s.Composer].filter(Boolean).join(', '), copyright: s.Copyright || '', ccli: s.CCLI ? String(s.CCLI) : '', sections: parseLyrics(parts.join('\n\n')) });
  }
  return out;
}

// ---- Spreadsheets (.csv / .tsv / .xlsx) -----------------------------------------
// One song per row. Columns are found by their heading (Title/Name/ഗാനം, Lyrics/Words/Text/വരികൾ,
// Author, CCLI, Key); with no headings the first column is the title and the second the words.
export function parseCsv(text, sep) {
  if (!sep) { const head = text.slice(0, 2000); sep = (head.match(/\t/g) || []).length > (head.match(/,/g) || []).length ? '\t' : (head.match(/;/g) || []).length > (head.match(/,/g) || []).length ? ';' : ','; }
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c;
    } else if (c === '"' && field === '') q = true;
    else if (c === sep) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export function songsFromTable(rows) {
  if (!rows.length) return [];
  const head = rows[0].map((x) => String(x || '').trim().toLowerCase());
  const find = (re) => head.findIndex((x) => re.test(x));
  let ti = find(/^(title|name|song|song ?name|song ?title|ഗാനം|പാട്ട്|ശീർഷകം|പേര്)$/), li = find(/^(lyrics?|words|text|song ?text|content|body|വരികൾ|ഗാനവരികൾ)$/);
  const hasHead = ti >= 0 || li >= 0;
  if (!hasHead) { ti = 0; li = 1; }
  if (ti < 0) ti = li === 0 ? 1 : 0;
  if (li < 0) li = ti === 0 ? 1 : 0;
  const ai = hasHead ? find(/^(author|writer|artist|composer|lyricist|രചന|രചയിതാവ്)$/) : -1;
  const ci = hasHead ? find(/^(ccli|ccli ?(no|number|#)?)$/) : -1;
  const ki = hasHead ? find(/^(key)$/) : -1;
  const ni = hasHead ? find(/^(no|number|#|song ?no|song ?number|നമ്പർ)$/) : -1;
  const out = [];
  for (const r of rows.slice(hasHead ? 1 : 0)) {
    const lyr = normalizeMl(String(r[li] ?? '')).replace(/\r\n?/g, '\n').replace(/\\n/g, '\n').replace(/<br\s*\/?>/gi, '\n');
    const sections = parseLyrics(lyr);
    if (!sections.length) continue;
    const title = normalizeMl(String(r[ti] ?? '').trim()) || sections[0].lines[0];
    out.push({ title, author: ai >= 0 ? String(r[ai] ?? '').trim() : '', ccli: ci >= 0 ? String(r[ci] ?? '').trim() : '', key: ki >= 0 ? String(r[ki] ?? '').trim() : '', tags: ni >= 0 && r[ni] ? [`#${String(r[ni]).trim()}`] : [], sections });
  }
  return out;
}

const xmlText = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');

/** Read every sheet of an .xlsx workbook into rows of strings (no formulas or styles needed). */
export async function readXlsx(buf) {
  const zip = await JSZip.loadAsync(buf);
  const shared = [];
  const ss = zip.file('xl/sharedStrings.xml');
  if (ss) {
    const x = await ss.async('string');
    for (const m of x.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(xmlText([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')));
  }
  const sheets = Object.keys(zip.files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
  const tables = [];
  const colIdx = (ref) => { const l = ref.match(/^[A-Z]+/)[0]; let n = 0; for (const ch of l) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  for (const f of sheets) {
    const x = await zip.file(f).async('string');
    const rows = [];
    for (const rm of x.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const row = [];
      for (const cm of rm[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = cm[1], inner = cm[2] || '';
        const ref = attrs.match(/r="([A-Z]+)\d+"/)?.[1];
        const t = attrs.match(/t="(\w+)"/)?.[1];
        let v = '';
        if (t === 's') v = shared[+(inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] || 0)] ?? '';
        else if (t === 'inlineStr') v = xmlText([...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
        else v = xmlText(inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] || '');
        row[ref ? colIdx(ref) : row.length] = v;
      }
      rows.push(Array.from(row, (c) => c ?? ''));
    }
    tables.push(rows.filter((r) => r.some((c) => String(c).trim())));
  }
  return tables;
}
