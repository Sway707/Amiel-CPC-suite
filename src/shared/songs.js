// Song model helpers: lyric parsing, slide building, search (incl. Manglish), live song-following.
import { phoneticKey, normalizeMl, hasMalayalam } from './malayalam.js';

export const SECTION_TYPES = {
  v: { en: 'Verse', ml: 'ചരണം' },
  c: { en: 'Chorus', ml: 'പല്ലവി' },
  p: { en: 'Pre-Chorus', ml: 'അനുപല്ലവി' },
  b: { en: 'Bridge', ml: 'ബ്രിഡ്ജ്' },
  t: { en: 'Tag', ml: 'ടാഗ്' },
  i: { en: 'Intro', ml: 'ആമുഖം' },
  e: { en: 'Ending', ml: 'സമാപനം' },
  o: { en: 'Other', ml: 'മറ്റുള്ളവ' },
};

const LABEL_RE = new RegExp(
  '^\\s*[\\[(]?\\s*(' +
    [
      'verse', 'v', 'chorus', 'c', 'refrain', 'r', 'pre-?chorus', 'pre', 'pc', 'bridge', 'b', 'tag', 'intro', 'outro', 'ending', 'end', 'coda', 'interlude', 'other',
      'പല്ലവി', 'അനുപല്ലവി', 'ചരണം', 'ചരണങ്ങൾ', 'കോറസ്', 'വെഴ്സ്', 'വാക്യം',
    ].join('|') +
    ')\\s*(\\d+)?\\s*[\\])]?\\s*:?\\s*$',
  'i'
);

function labelType(word) {
  const w = word.toLowerCase();
  if (/^(verse|v|ചരണം|ചരണങ്ങൾ|വെഴ്സ്|വാക്യം)$/.test(w)) return 'v';
  if (/^(chorus|c|refrain|r|പല്ലവി|കോറസ്)$/.test(w)) return 'c';
  if (/^(pre-?chorus|pre|pc|അനുപല്ലവി)$/.test(w)) return 'p';
  if (/^(bridge|b)$/.test(w)) return 'b';
  if (/^(tag|coda)$/.test(w)) return 't';
  if (/^(intro|interlude)$/.test(w)) return 'i';
  if (/^(outro|ending|end)$/.test(w)) return 'e';
  return 'o';
}

export function sectionLabel(sec, lang = 'en') {
  const t = SECTION_TYPES[sec.type] || SECTION_TYPES.o;
  const name = lang === 'ml' ? t.ml : t.en;
  return sec.label || (sec.num ? `${name} ${sec.num}` : name);
}

export function sectionId(type, num) {
  return `${type}${num || ''}`;
}

let _uid = 0;
export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}${(_uid++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Parse plain lyrics into sections. Blank lines separate sections; recognised labels
 * ("Verse 1", "[Chorus]", "പല്ലവി", "C:") name them. Unlabelled blocks become verses.
 */
export function parseLyrics(text) {
  const lines = normalizeMl(text || '').replace(/\r\n?/g, '\n').split('\n');
  const sections = [];
  let cur = null;
  let autoVerse = 0;
  const counts = {};
  const push = () => {
    if (cur && cur.lines.length) sections.push(cur);
    cur = null;
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    const m = line.match(LABEL_RE);
    if (m) {
      push();
      const type = labelType(m[1]);
      let num = m[2] ? parseInt(m[2], 10) : null;
      if (type === 'v' && !num) num = (counts.v || 0) + 1;
      counts[type] = Math.max(counts[type] || 0, num || 0);
      cur = { id: sectionId(type, num), type, num, lines: [] };
      continue;
    }
    if (!line.trim()) {
      if (cur && cur.lines.length) push();
      continue;
    }
    if (!cur) {
      autoVerse = Math.max(autoVerse, counts.v || 0) + 1;
      counts.v = autoVerse;
      cur = { id: sectionId('v', autoVerse), type: 'v', num: autoVerse, lines: [] };
    }
    cur.lines.push(line.trim());
  }
  push();
  // de-duplicate ids
  const seen = new Set();
  for (const s of sections) {
    let id = s.id, n = 2;
    while (seen.has(id)) id = `${s.id}_${n++}`;
    s.id = id;
    seen.add(id);
  }
  return sections;
}

export function lyricsToText(song, lang = 'en') {
  return (song.sections || []).map((s) => `${sectionLabel(s, lang)}\n${s.lines.join('\n')}`).join('\n\n');
}

/** Default order: verses with the chorus after each verse when there is one chorus. */
export function defaultOrder(sections) {
  const ids = sections.map((s) => s.id);
  const choruses = sections.filter((s) => s.type === 'c');
  const verses = sections.filter((s) => s.type === 'v');
  if (choruses.length === 1 && verses.length > 1 && sections.length <= verses.length + 2) {
    const order = [];
    const c = choruses[0].id;
    const firstIsChorus = sections[0].type === 'c';
    if (firstIsChorus) order.push(c);
    for (const s of sections) {
      if (s.type === 'c') continue;
      order.push(s.id);
      if (s.type === 'v') order.push(c);
    }
    return order;
  }
  return ids;
}

export function newSong(fields = {}) {
  const sections = fields.sections || parseLyrics(fields.lyrics || '');
  const song = {
    id: fields.id || uid('song'),
    title: fields.title || 'Untitled',
    altTitle: fields.altTitle || '',
    author: fields.author || '',
    copyright: fields.copyright || '',
    ccli: fields.ccli || '',
    number: fields.number != null && fields.number !== '' ? String(fields.number) : '', // the song's number in a songbook or in VerseVIEW
    key: fields.key || '',
    tempo: fields.tempo || '',
    tags: fields.tags || [],
    language: fields.language || detectLanguage(sections),
    sections,
    order: fields.order && fields.order.length ? fields.order : defaultOrder(sections),
    linesPerSlide: fields.linesPerSlide || 0,
    translation: fields.translation || null, // optional parallel text: {sectionId: [lines]}
    source: fields.source || '',
    created: fields.created || Date.now(),
    updated: Date.now(),
  };
  return song;
}

export function detectLanguage(sections) {
  const all = sections.map((s) => s.lines.join(' ')).join(' ');
  const ml = (all.match(/[ഀ-ൿ]/g) || []).length;
  const la = (all.match(/[A-Za-z]/g) || []).length;
  if (ml && la && Math.min(ml, la) / Math.max(ml, la) > 0.2) return 'mixed';
  return ml > la ? 'ml' : 'en';
}

/** Split lines into `parts` chunks of nearly equal size (earlier chunks may be one line longer). */
function splitEven(lines, parts) {
  const out = [];
  let start = 0;
  for (let p = 0; p < parts; p++) {
    const size = start < lines.length ? Math.ceil((lines.length - start) / (parts - p)) : 0;
    out.push(lines.slice(start, start + size));
    start += size;
  }
  return out;
}

/** A translation may arrive as one string with line breaks (or <br>) inside: keep every line. */
function translationLines(tr) {
  if (!tr || !tr.length) return null;
  const out = [];
  for (const item of tr) {
    for (const line of String(item ?? '').split(/<br\s*\/?>|\r?\n/gi)) {
      const l = line.trim();
      if (l) out.push(l);
    }
  }
  return out.length ? out : null;
}

/** Build display slides from a song following its order. */
export function songSlides(song, { linesPerSlide = 0, lang = 'en' } = {}) {
  const per = song.linesPerSlide || linesPerSlide || 0;
  const limit = per > 0 ? per : 6; // automatic keeps at most 6 lines of each language on a slide
  const byId = Object.fromEntries((song.sections || []).map((s) => [s.id, s]));
  const order = (song.order && song.order.length ? song.order : (song.sections || []).map((s) => s.id)).filter((id) => byId[id]);
  const slides = [];
  order.forEach((id, orderIndex) => {
    const sec = byId[id];
    const main = sec.lines || [];
    const tr = translationLines(song.translation?.[id]);
    // Split the words and the translation separately, into the same number of slides.
    // A long translation then gets its own slides instead of sitting whole on one slide,
    // and no translation line is dropped or moved to the wrong slide.
    const parts = Math.max(1, Math.ceil(main.length / limit), tr ? Math.ceil(tr.length / limit) : 1);
    const mainChunks = splitEven(main, parts);
    const trChunks = tr ? splitEven(tr, parts) : [];
    for (let part = 0; part < parts; part++) {
      const trLines = tr ? (trChunks[part] || []) : null;
      slides.push({
        sectionId: id,
        orderIndex,
        label: sectionLabel(sec, lang) + (parts > 1 ? ` (${part + 1}/${parts})` : ''),
        type: sec.type,
        lines: mainChunks[part] || [],
        translation: trLines && trLines.length ? trLines : null,
      });
    }
  });
  return slides;
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------
export function songSearchKey(song) {
  const text = [song.title, song.altTitle, song.author, ...(song.sections || []).map((s) => s.lines.join(' '))].join(' \n ');
  return { title: phoneticKey(`${song.title} ${song.altTitle || ''}`), body: phoneticKey(text), raw: normalizeMl(text).toLowerCase() };
}

export function searchSongs(songs, query, keys = new Map(), limit = 200) {
  const q = (query || '').trim();
  if (!q) return songs.slice().sort((a, b) => a.title.localeCompare(b.title)).slice(0, limit);
  const qk = phoneticKey(q);
  const qr = normalizeMl(q).toLowerCase();
  const res = [];
  // "123" or "#123": the song's number (VerseVIEW / songbook), shown first
  const num = /^#?\s*(\d{1,6})$/.exec(q)?.[1];
  for (const s of songs) {
    const kid = `${s.id}@${s.updated || 0}`;
    let k = keys.get(kid);
    if (!k) { k = songSearchKey(s); keys.set(kid, k); }
    let score = 0;
    if (num && s.number && String(+s.number) === String(+num)) score = 120;
    if (s.ccli && s.ccli === q) score = Math.max(score, 100);
    if (k.title.startsWith(qk)) score = Math.max(score, 50);
    else if (k.title.includes(qk)) score = Math.max(score, 35);
    if (k.raw.includes(qr)) score = Math.max(score, 30);
    if (qk.length >= 3 && k.body.includes(qk)) score = Math.max(score, 20);
    if (!score && qk.includes(' ')) {
      const words = qk.split(' ').filter((w) => w.length > 1);
      const hit = words.filter((w) => k.body.includes(w)).length;
      if (hit === words.length) score = 10;
    }
    if (score) res.push([score, s]);
  }
  return res.sort((a, b) => b[0] - a[0] || a[1].title.localeCompare(b[1].title)).slice(0, limit).map((x) => x[1]);
}

// ---------------------------------------------------------------------------
// Live song following & recognition (script-independent via phonetic keys)
// ---------------------------------------------------------------------------
function trigrams(s) {
  const t = ` ${s} `;
  const set = new Set();
  for (let i = 0; i < t.length - 2; i++) set.add(t.slice(i, i + 3));
  return set;
}
function containment(qSet, dSet) {
  if (!qSet.size) return 0;
  let hit = 0;
  for (const g of qSet) if (dSet.has(g)) hit++;
  return hit / qSet.size;
}

export class SongFollower {
  constructor() { this.slides = []; this.grams = []; this.lineGrams = []; this.current = 0; this.atEnd = false; }
  load(slides, current = 0) {
    this.slides = slides;
    this.grams = slides.map((s) => trigrams(phoneticKey(s.lines.join(' '))));
    this.lineGrams = slides.map((s) => s.lines.map((l) => trigrams(phoneticKey(l))));
    this.current = current;
    this.atEnd = false;
  }
  /**
   * Given the most recent sung words, decide whether to move. Returns {index, score} or null.
   * Only looks at the current slide and the next two (and the first slide of each section for jumps),
   * and requires a clear margin so it never flickers. `latest` (the phrase just heard) tells where in
   * the current slide the singing is: once its last line has been sung, the next slide needs less.
   */
  update(recentText, latest = '') {
    if (!this.slides.length) return null;
    const q = trigrams(phoneticKey(recentText).split(' ').slice(-14).join(' '));
    if (q.size < 8) return null;
    if (latest) {
      const lq = trigrams(phoneticKey(latest));
      const lines = this.lineGrams[this.current] || [];
      if (lq.size >= 6 && lines.length > 1) {
        const sc = lines.map((g) => containment(lq, g));
        const at = sc.indexOf(Math.max(...sc));
        if (sc[at] > 0.5) this.atEnd = at === lines.length - 1;
      }
    }
    const scores = this.grams.map((g) => containment(q, g));
    const cur = scores[this.current] || 0;
    let best = this.current, bestScore = cur;
    const candidates = new Set([this.current + 1, this.current + 2]);
    this.slides.forEach((s, i) => { if (i !== this.current && (i === 0 || this.slides[i - 1].sectionId !== s.sectionId)) candidates.add(i); });
    for (const i of candidates) {
      if (i < 0 || i >= scores.length) continue;
      const next = i === this.current + 1;
      const margin = next && this.atEnd ? -0.04 : 0.12;
      const bonus = next ? 0.05 : 0;
      if (scores[i] + bonus > bestScore + margin && scores[i] > 0.45) { best = i; bestScore = scores[i]; }
    }
    if (best !== this.current) { this.current = best; this.atEnd = false; return { index: best, score: bestScore }; }
    return null;
  }
}

export function songTrigrams(s) {
  // the lyrics plus any second-language lines (e.g. Manglish under Malayalam), so either can be recognised
  const tr = Object.values(s.translation || {}).flat().join(' ');
  return trigrams(phoneticKey(`${(s.sections || []).map((x) => x.lines.join(' ')).join(' ')} ${tr}`));
}

/** Which song from the library is being sung? Returns [{song, score}] best first. */
export function identifySong(songs, recentText, keys = new Map(), limit = 3) {
  const q = trigrams(phoneticKey(recentText).split(' ').slice(-20).join(' '));
  if (q.size < 12) return [];
  const res = [];
  for (const s of songs) {
    const kid = `g:${s.id}@${s.updated || 0}`;
    let k = keys.get(kid);
    if (!k) { k = songTrigrams(s); keys.set(kid, k); }
    const sc = containment(q, k);
    if (sc > 0.55) res.push({ song: s, score: Math.round(sc * 100) / 100 });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, limit);
}

export { hasMalayalam };

// ---------------------------------------------------------------------------
// Imported songs: which import a song came from, so a whole imported database can be removed
// ---------------------------------------------------------------------------
/** One key for every song that came from the same import (VerseVIEW, another song program, an online search…). */
export function songImportKey(source) {
  const s = String(source || '').trim();
  if (!s) return '';
  if (/^verseview/i.test(s) || /^db:(songs|default)\.db$/i.test(s)) return 'verseview'; // VerseVIEW imports from before the label existed
  return s;
}

/** Readable name for an import source. */
export function importSourceLabel(key) {
  const s = String(key || '');
  if (s === 'verseview') return 'VerseVIEW';
  if (/^online:/i.test(s)) return 'Online search';
  const m = /^([a-z0-9]+):(.*)$/i.exec(s);
  if (m) return `${m[1].toUpperCase()} · ${m[2]}`;
  return s || 'Imported songs';
}

/** Group the imported songs (songs that have a source) by their import. */
export function importedSongGroups(songs) {
  const map = new Map();
  for (const s of songs || []) {
    const key = songImportKey(s?.source);
    if (!key) continue;
    const g = map.get(key) || { key, label: importSourceLabel(key), count: 0 };
    g.count++;
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
