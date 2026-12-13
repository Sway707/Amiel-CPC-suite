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
const CREDIT_WORDS = 'lyrics?|song|songs|song name|title|album|movie|film|singer|singers|artist|artists|vocals?|lead vocals?|backing vocals?|bgv|choir|music|music director|composer|composed|lyricist|written|writer|writers|written by|composed by|sung by|words|words (?:and|&) music|music (?:and|&) lyrics|lyrics (?:and|&) music|produced|producer|production|programmed|programming|arranged|arrangement|arranger|orchestration|orchestrated|keys|keyboards?|piano|guitars?|acoustic guitar|electric guitar|bass|drums|percussion|flute|violin|strings|sax|mix|mixed|mixing|master|mastered|mastering|mix (?:and|&) master|recorded|recording|studio|engineer|sound|video|dop|cinematography|camera|edit|edited|editor|editing|di|colou?r(?:ist|ing)?|direction|director|directed|concept|label|publisher|published|released|release date|year|genre|category|categories|language|tags|labels|key|original key|tempo|bpm|time|time signature|capo|tuning|ccli|ccli song|copyright|source|translation|meaning|chords|special thanks|thanks|credits|song credits|follow|instagram|facebook|youtube|twitter|spotify|email|contact|ഗാനം|ആൽബം|രചന|ഗാനരചന|വരികൾ|സംഗീതം|സംഗീത സംവിധാനം|ആലാപനം|പാടിയത്|ഗായകർ|ഗായകൻ|ഗായിക|ഓർക്കസ്ട്രേഷൻ|മിക്സിംഗ്|റെക്കോർഡിംഗ്';
const JUNK = new RegExp(`^\\s*(?:${CREDIT_WORDS})(?:\\s*(?:/|&|and|,)\\s*(?:${CREDIT_WORDS}))*\\s*(?:\\(s\\))?\\s*(?:[:\\-–—|]|by\\b)\\s*.{0,100}$|^\\s*(?:share|share this|tweet|print|pin it|advertisement|sponsored|scroll to top|copy lyrics|download|download (?:mp3|pdf|ppt|song)|more songs.*|related.*|you may also like.*|read more.*|click here.*|subscribe.*|follow us.*|leave a (?:comment|reply).*|\\d* ?comments?|posted by.*|previous post.*|next post.*|newer posts?|older posts?|home|menu|search|powered by.*|watch (?:the )?(?:video|now).*|listen (?:on|now).*|submit corrections.*|report (?:a )?(?:problem|error|lyrics).*|lyrics (?:licensed|provided|powered).*|.*(?:lyricfind|musixmatch|azlyrics|genius\\.com).*|thanks to .{0,60} for (?:these|the) lyrics.*|all rights reserved.*|used by permission.*|(?:©|\\(c\\)|copyright)\\s*.{0,100}|ccli\\b.*|song ?#?\\s*\\d{4,}.*|.*https?:\\/\\/\\S+.*|.*www\\.\\S+.*|\\S+@\\S+\\.\\w+|@\\w+.*|(?:#\\w+\\s*)+|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \\d{1,2},? \\d{4}.*|\\d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \\d{4}.*|\\d{4}-\\d{2}-\\d{2}.*)\\s*$`, 'i');
// a heading after which the rest of the page is not the song (comments, related songs, the English meaning)
const STOP = /^\s*(?:comments?|\d+ comments?|leave a (?:comment|reply)|related (?:posts?|songs?)|you may also like|more (?:songs|lyrics) (?:from|by)|popular posts|recent posts|share this|about (?:the|this) song|song meaning|meaning of (?:the|this) song|story behind.*|(?:english )?translation|english meaning|meaning in english|transliteration|lyrics in (?:english|manglish)|manglish lyrics|english lyrics)\s*:?\s*$/i;
// a guitar tab line
const TAB = /^\s*[eBGDAE]\s*\|[-\d|hpbr\/\\~x ]{6,}/;

const TITLE_LINE = /(?:^|\s)(?:[-–|:]\s*)?(?:song\s+)?lyrics(?:\s+(?:in|with|and|&)\s+\w+)?(?:\s+[-–|:]\s+[^\n]{1,50})?\s*$|വരികൾ(?:\s+[-–|:]\s+[^\n]{1,50})?\s*$/i;

/** The title written above pasted lyrics ("… - Lyrics"), if there is one. */
export function titleFromText(raw) {
  const first = String(raw || '').split(/\r?\n/).find((l) => l.trim()) || '';
  return TITLE_LINE.test(first) ? first.replace(TITLE_LINE, '').replace(/[\s\-–|:]+$/, '').trim() : '';
}

const isChords = (line) => CHORD_RE.test(line) && !/[ഀ-ൿ]/.test(line) && line.split(' ').length <= 12 && /^[A-G]/.test(line);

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
  const anyMl = lines.some((l) => /[ഀ-ൿ]/.test(l));
  let started = false;
  for (let line of lines) {
    line = line.replace(/\s+/g, ' ').trim();
    if (!line) { out.push(''); continue; }
    // stop at "Comments", "Related songs", "English translation"… once the song has started
    if (started && STOP.test(line)) break;
    if (!started && STOP.test(line)) continue;
    if (isChords(line)) continue;
    if (TAB.test(line)) continue;
    if (JUNK.test(line)) continue;
    // prose (a paragraph about the song) is not a lyric line
    if (line.length > 150 || line.split(' ').length > 24) continue;
    // chord names written in square brackets inside the words: "[G]Amazing [D]grace"
    if (!anyMl) line = line.replace(/\[(?:[A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b)?)?)\]/g, '').replace(/\s+/g, ' ').trim();
    if (!line) continue;
    started = true;
    if (/^[-=*_~•·.]{2,}$/.test(line)) { out.push(''); continue; }
    line = line.replace(/\s*[([]?\s*[x×]\s*\d\s*[)\]]?\s*$/i, '').replace(/\s*\(\s*\d\s*(?:times|തവണ)\s*\)\s*$/i, '');
    let [lab, text] = splitLine(line);
    if (lab && text && isChords(text)) text = '';
    if (lab && !text && lab.name === 'Intro') continue;
    if (lab) { out.push('', lab.num ? `${lab.name} ${lab.num}` : lab.name); if (text) out.push(text); continue; }
    out.push(text);
  }
  return dropDuplicateScripts(trimEdges(out.join('\n').replace(/\n{3,}/g, '\n\n').trim()));
}

// Lines that look like page furniture rather than a sung line: one or two words in Title Case
// ("Home", "Christian Songs", "Malayalam Lyrics"), or lines ending in "Lyrics".
const furniture = (l) => /lyrics|songs?\s*$/i.test(l) || /^[\s\p{P}\p{S}\d]*$/u.test(l) || (l.split(' ').length <= 3 && !/[ഀ-ൿ,.!?;']/.test(l) && /^(?:[A-Z][\w-]*\s?)+$/.test(l) && !/^(?:Hallelujah|Amen|Hosanna|Alleluia|Glory|Jesus|Holy)/i.test(l));

/** Remove leftover headings and credits above and below the song. */
function trimEdges(text) {
  const blocks = text.split(/\n{2,}/);
  const isLabel = (l) => /^(Chorus|Verse|Pre-Chorus|Bridge|Tag|Intro|Ending)( \d+)?$/.test(l);
  const junkBlock = (b) => {
    const ls = b.split('\n').filter((l) => !isLabel(l));
    return ls.length > 0 && ls.length <= 2 && ls.every(furniture);
  };
  while (blocks.length > 1 && junkBlock(blocks[0])) blocks.shift();
  while (blocks.length > 1 && junkBlock(blocks[blocks.length - 1])) blocks.pop();
  return blocks.join('\n\n');
}

/**
 * Malayalam lyric pages often print the song twice: in Malayalam and again in Manglish
 * (and sometimes an English meaning). Keep the Malayalam; drop the Manglish copy.
 */
function dropDuplicateScripts(text) {
  const blocks = text.split(/\n{2,}/);
  const ml = blocks.filter((b) => /[ഀ-ൿ]/.test(b));
  if (!ml.length || ml.length === blocks.length) return text;
  const words = (b) => new Set(phoneticKey(b.replace(/^(Chorus|Verse|Pre-Chorus|Bridge|Tag|Intro|Ending)( \d+)?$/gm, '')).split(' ').filter((w) => w.length > 2));
  const mlWords = ml.map(words);
  const mlAll = new Set(mlWords.flatMap((s) => [...s]));
  const mlShare = ml.join('').replace(/\s/g, '').length / blocks.join('').replace(/\s/g, '').length;
  const keep = blocks.filter((b) => {
    if (/[ഀ-ൿ]/.test(b)) return true;
    const w = [...words(b)];
    if (!w.length) return true;
    const hit = w.filter((x) => mlAll.has(x)).length / w.length;
    // a transliteration of the Malayalam above or below
    if (hit >= 0.45) return false;
    // a mostly-Malayalam page: an English block of 3+ lines is the translation
    return !(mlShare > 0.5 && b.split('\n').filter((l) => !/^(Chorus|Verse|Pre-Chorus|Bridge|Tag|Intro|Ending)( \d+)?$/.test(l)).length >= 3);
  });
  return keep.join('\n\n');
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

/** The inner HTML of every element whose class or id matches (the whole element, nested tags included). */
function elementsByClass(html, re) {
  const out = [];
  const open = /<(div|pre|section|article|td|span|p)\b[^>]*\b(?:class|id)\s*=\s*["']([^"']*)["'][^>]*>/gi;
  let m;
  while ((m = open.exec(html)) && out.length < 40) {
    if (!re.test(m[2])) continue;
    const end = closeOf(html, m[1].toLowerCase(), m.index + m[0].length);
    out.push(html.slice(m.index + m[0].length, end));
  }
  return out;
}
/** Where the element opened just before `from` ends. */
function closeOf(html, tag, from) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = from;
  let depth = 1, m;
  while ((m = re.exec(html))) {
    if (m[0].endsWith('/>')) continue;
    depth += m[1] ? -1 : 1;
    if (!depth) return m.index;
  }
  return html.length;
}
function removeByClass(html, re) {
  let out = '', pos = 0;
  const open = /<(div|section|aside|ul|ol|p|span|nav|footer|header)\b[^>]*\b(?:class|id)\s*=\s*["']([^"']*)["'][^>]*>/gi;
  let m;
  while ((m = open.exec(html))) {
    if (m.index < pos || !re.test(m[2]) || /lyric|entry-content|post-body|post-content|article-body/i.test(m[2])) continue;
    const end = closeOf(html, m[1].toLowerCase(), m.index + m[0].length);
    out += html.slice(pos, m.index);
    pos = Math.min(html.length, html.indexOf('>', end) + 1 || html.length);
    open.lastIndex = pos;
  }
  return out + html.slice(pos);
}

/** A web page to plain text, preferring the part of the page that holds the lyrics. */
export function htmlToLyrics(html) {
  let s = String(html || '');
  const title = decodeEntities((s.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1] || s.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim())
    .replace(/\s*[|–—-]\s*[^|–—-]{2,40}$/, '').replace(/\s+(?:song\s+)?(?:lyrics|വരികൾ)\b.*$/i, '').replace(/\s*lyrics\s*$/i, '').trim();
  s = s.replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|iframe|button|select)[\s\S]*?<\/\1>/gi, '');
  // prefer a container whose class or id mentions lyrics / the post body
  // drop page parts that are never the song (by class or id): sharing, comments, related posts, menus, ads
  s = removeByClass(s, /(?:^|[\s_-])(?:share|sharing|social|comments?|respond|related|sidebar|widget|menu|breadcrumbs?|footer|header|navbar|nav|advert|ads?|adsbygoogle|cookie|newsletter|subscribe|author|byline|post-?meta|entry-?meta|tags|categories|pagination|post-?navigation|nav-links|jp-relatedposts|sharedaddy|yarpp|credits?)(?:$|[\s_-])/i);
  // prefer the part of the page made for the lyrics, else the article, else the whole page
  const parts = elementsByClass(s, /lyric|song-?text|songtext|song-?body|entry-content|post-body|post-content|article-body|article-content|td-post-content|blog-post|post-entry/i);
  const asText = (h) => h.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h[1-6]|li|pre|tr|blockquote)>/gi, '\n').replace(/<[^>]+>/g, '');
  const lineCount = (h) => asText(h).split('\n').filter((l) => l.trim() && l.trim().length < 110).length;
  if (parts.length) s = parts.sort((a, b) => (lineCount(b) - lineCount(a)) || (a.length - b.length))[0];
  else s = s.match(/<article[^>]*>([\s\S]*?)<\/article>/i)?.[1] || s.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || s;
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
