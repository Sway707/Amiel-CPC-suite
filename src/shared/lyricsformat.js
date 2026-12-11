// Turns lyrics copied from the web (or typed in a hurry) into clean song sections.
// Works for English, Malayalam and mixed songs:
//   - recognises labels in many spellings: "Chorus:", "[Ch]", "പല്ലവി", "അനു.പല്ലവി", "ചരണം 2", "1.", "(2)"
//   - a label followed by words on the same line ("Chorus: Glory to God") is split
//   - chord-only lines, page clutter ("Lyrics:", "Song:", share buttons), and "x2" marks are dropped
//   - a block that appears again later is recognised as the chorus, kept once, and the song's order
//     still plays it every time it was written
import { parseLyrics, defaultOrder } from './songs.js';
import { normalizeMl, phoneticKey } from './malayalam.js';

const CHORD_RE = /^\s*(?:[A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b)?)?\s*)+\s*$/;
const LABELS = [
  [/^(?:chorus|refrain|ch|cho|r|പല്ലവി|കോറസ്|കോറസ്സ്|പ\.)$/i, 'Chorus'],
  [/^(?:pre-?chorus|pre|pc|അനുപല്ലവി|അനു\.?\s*പല്ലവി|അനു\.)$/i, 'Pre-Chorus'],
  [/^(?:verse|v|stanza|ചരണം|ചരണങ്ങൾ|ച\.|വെഴ്സ്)$/i, 'Verse'],
  [/^(?:bridge|br|ബ്രിഡ്ജ്)$/i, 'Bridge'],
  [/^(?:tag|coda)$/i, 'Tag'],
  [/^(?:intro|interlude)$/i, 'Intro'],
  [/^(?:outro|ending|end)$/i, 'Ending'],
];
const JUNK = /^\s*(?:lyrics?|song|songs|title|album|movie|film|singer|singers|music|composer|lyricist|written by|composed by|sung by|ഗാനം|ആൽബം|രചന|സംഗീതം|ആലാപനം|പാടിയത്)\s*[:\-–]\s*.{0,80}$|^\s*(?:share|tweet|print|advertisement|scroll to top|copy lyrics|download|more songs.*|related.*)\s*$/i;

const TITLE_LINE = /(?:^|\s)(?:[-–|:]\s*)?(?:song\s+)?lyrics(?:\s+(?:in|with)\s+\w+)?\s*$|വരികൾ\s*$/i;

/** The title written above pasted lyrics ("… - Lyrics"), if there is one. */
export function titleFromText(raw) {
  const first = String(raw || '').split(/\r?\n/).find((l) => l.trim()) || '';
  return TITLE_LINE.test(first) ? first.replace(TITLE_LINE, '').replace(/[\s\-–|:]+$/, '').trim() : '';
}

/** Normalise a label word. Returns {name, num} or null. */
function readLabel(raw) {
  const s = raw.trim().replace(/^[[(\s]+|[\])\s:.-]+$/g, '').trim();
  if (!s) return null;
  const m = s.match(/^(.+?)\s*(\d+)?$/);
  if (!m) return null;
  const word = m[1].replace(/\s+/g, ' ').trim();
  for (const [re, name] of LABELS) if (re.test(word)) return { name, num: m[2] ? +m[2] : null };
  return null;
}

/** Split one raw line into [label?, text?]. */
function splitLine(line) {
  // "[Chorus]" / "Chorus:" / "പല്ലവി" on its own
  const only = readLabel(line);
  if (only && line.trim().length <= 24) return [only, ''];
  // "Chorus: Glory to God…" / "പല്ലവി: …"
  const m = line.match(/^\s*[[(]?\s*([^\]):\-–]{1,20}?)\s*(\d+)?\s*[\])]?\s*[:\-–]\s+(.+)$/);
  if (m) {
    const lab = readLabel(`${m[1]} ${m[2] || ''}`);
    if (lab) return [lab, m[3]];
  }
  // "1. words" / "2) words" / "(3) words" — a numbered verse
  const n = line.match(/^\s*\(?([1-9]\d?)[.)]\s+(.+)$/);
  if (n) return [{ name: 'Verse', num: +n[1] }, n[2]];
  // a bare number line: "1" or "2."
  const b = line.match(/^\s*\(?([1-9]\d?)[.)]?\s*$/);
  if (b) return [{ name: 'Verse', num: +b[1] }, ''];
  return [null, line];
}

/** Clean raw lyrics and return text in the app's own labelled format. */
export function cleanLyricsText(raw) {
  const lines = normalizeMl(String(raw || ''))
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .replace(/[​﻿]/g, '')
    .split('\n');
  const out = [];
  // a heading such as "Yeshu ente idayan - Lyrics" is the title, not a verse
  const firstIdx = lines.findIndex((l) => l.trim());
  if (firstIdx >= 0 && TITLE_LINE.test(lines[firstIdx])) lines.splice(firstIdx, 1);
  for (let line of lines) {
    line = line.replace(/\s+/g, ' ').trim();
    if (!line) { out.push(''); continue; }
    if (CHORD_RE.test(line) && !/[ഀ-ൿ]/.test(line) && line.split(' ').length <= 12 && /^[A-G]/.test(line)) continue;
    if (JUNK.test(line)) continue;
    if (/^[-=*_~•·.]{2,}$/.test(line)) { out.push(''); continue; }
    line = line.replace(/\s*[([]?\s*[x×]\s*\d\s*[)\]]?\s*$/i, '').replace(/\s*\(\s*\d\s*(?:times|തവണ)\s*\)\s*$/i, '');
    const [lab, text] = splitLine(line);
    if (lab) { out.push('', lab.num ? `${lab.name} ${lab.num}` : lab.name); if (text) out.push(text); continue; }
    out.push(text);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Full formatter: returns {sections, order} ready for newSong().
 * Repeated blocks become one chorus that the order plays every time.
 */
export function formatLyrics(raw) {
  const text = cleanLyricsText(raw);
  const sections = splitEmbeddedChorus(parseLyrics(text));
  const seen = new Map(); // phonetic key -> section id
  const order = [];
  const kept = [];
  let repeats = 0;
  for (const s of sections) {
    const key = phoneticKey(s.lines.join(' '));
    if (key && seen.has(key)) { order.push(seen.get(key)); repeats++; continue; }
    seen.set(key, s.id);
    kept.push(s);
    order.push(s.id);
  }
  // a repeated, unlabelled verse is really the chorus
  if (repeats) {
    const counts = {};
    for (const id of order) counts[id] = (counts[id] || 0) + 1;
    const hasChorus = kept.some((s) => s.type === 'c');
    if (!hasChorus) {
      const rep = kept.find((s) => counts[s.id] > 1);
      if (rep) {
        const oldId = rep.id;
        rep.type = 'c'; rep.num = null; rep.id = 'c';
        for (let i = 0; i < order.length; i++) if (order[i] === oldId) order[i] = 'c';
        // renumber the remaining verses
        let v = 0;
        for (const s of kept) if (s.type === 'v') { const old = s.id; s.num = ++v; s.id = `v${v}`; for (let i = 0; i < order.length; i++) if (order[i] === old) order[i] = s.id; }
      }
    }
    return { sections: kept, order };
  }
  return { sections: kept, order: defaultOrder(kept) };
}

/** When a chorus was pasted inside a verse with no blank line, cut it out into its own part. */
function splitEmbeddedChorus(sections) {
  const choruses = sections.filter((s) => s.type === 'c' && s.lines.length >= 2);
  if (!choruses.length) return sections;
  const out = [];
  for (const s of sections) {
    if (s.type === 'c') { out.push(s); continue; }
    let rest = s, cut = false;
    for (const c of choruses) {
      const ck = c.lines.map(phoneticKey), lk = rest.lines.map(phoneticKey);
      for (let i = 1; i + ck.length <= lk.length; i++) {
        if (ck.every((k, j) => k === lk[i + j])) {
          out.push({ ...rest, lines: rest.lines.slice(0, i) }, { ...c, lines: c.lines.slice() });
          const after = rest.lines.slice(i + ck.length);
          rest = after.length ? { ...rest, id: `${rest.id}b`, lines: after } : null;
          cut = true;
          break;
        }
      }
      if (!rest || cut) break;
    }
    if (rest) out.push(rest);
  }
  return out;
}

/** Make a first-line title when the source has none. */
export function guessTitle(sections) {
  const first = sections[0]?.lines[0] || 'Untitled';
  return first.replace(/[,.;:!?]+$/, '').slice(0, 60);
}

// ---------------------------------------------------------------------------
// Text extraction helpers for web sources (used in the main process)
// ---------------------------------------------------------------------------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}

/** MediaWiki (Wikisource) wikitext to plain lyric lines. */
export function wikitextToText(wt) {
  let s = String(wt || '');
  s = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '');
  // remove templates (nested) except keep the text of simple formatting templates
  for (let i = 0; i < 6 && /\{\{/.test(s); i++) s = s.replace(/\{\{[^{}]*\}\}/g, '');
  s = s.replace(/\{\|[\s\S]*?\|\}/g, ''); // tables
  s = s.replace(/\[\[(?:Category|വർഗ്ഗം|File|Image|പ്രമാണം|ചിത്രം)\s*:[^\]]*\]\]/gi, '');
  s = s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1').replace(/\[https?:\/\/\S+\]/g, '');
  s = s.replace(/'{2,}/g, '').replace(/^=+\s*(.*?)\s*=+\s*$/gm, '\n$1\n');
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(poem|div|span|p|center|small|big|font|u|i|b|s|sup|sub)[^>]*>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '').replace(/^[:;*#]+\s*/gm, '').replace(/__[A-Z]+__/g, '');
  return decodeEntities(s).replace(/[ \t]+/g, ' ').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** A web page to plain text, preferring the part of the page that holds the lyrics. */
export function htmlToLyrics(html) {
  let s = String(html || '');
  const title = decodeEntities((s.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1] || s.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim())
    .replace(/\s*[|–—-]\s*[^|–—-]{2,40}$/, '').replace(/\s*lyrics\s*$/i, '').trim();
  s = s.replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|iframe|button|select)[\s\S]*?<\/\1>/gi, '');
  // prefer a container whose class or id mentions lyrics / the post body
  const pick = s.match(/<(div|pre|section|article|td)[^>]+(?:class|id)=["'][^"']*(?:lyric|song-?text|entry-content|post-body|post-content|article-body)[^"']*["'][^>]*>([\s\S]*)/i);
  if (pick) s = pick[2];
  else s = s.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || s;
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h[1-6]|li|pre|tr|blockquote|section|article)>/gi, '\n\n').replace(/<[^>]+>/g, '');
  let text = decodeEntities(s).replace(/[ \t]+/g, ' ').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  // keep the longest run of short lines (lyrics are many short lines; prose and menus are not)
  const blocks = text.split(/\n{2,}/);
  const lyricish = (b) => { const ls = b.split('\n').filter((l) => l.trim()); return ls.length && ls.every((l) => l.length < 110); };
  let best = [0, 0, 0], i = 0;
  while (i < blocks.length) {
    if (!lyricish(blocks[i])) { i++; continue; }
    let j = i, n = 0;
    while (j < blocks.length && lyricish(blocks[j])) { n += blocks[j].split('\n').length; j++; }
    if (n > best[2]) best = [i, j, n];
    i = j;
  }
  if (best[2] >= 4) text = blocks.slice(best[0], best[1]).join('\n\n');
  return { title, text: text.slice(0, 20000) };
}
