// Scripture references: parsing (English + Malayalam, typed or spoken), lookup and keyword search.
import { BOOKS } from './books.js';
import { normalizeMl, mlDigitsToAscii, parseMlNumberTokens, mlSkeleton, hasMalayalam } from './malayalam.js';

export { BOOKS };

// ---------------------------------------------------------------------------
// Bible text container
// ---------------------------------------------------------------------------
export class Bible {
  constructor(json) {
    this.id = json.id;
    this.name = json.name;
    this.lang = json.lang;
    this.books = json.books; // [book][chapter][verse] -> text
  }
  chapterCount(b) { return this.books[b]?.length || 0; }
  verseCount(b, c) { return this.books[b]?.[c - 1]?.length || 0; }
  verse(b, c, v) { return this.books[b]?.[c - 1]?.[v - 1] || ''; }
  passage(ref) {
    const out = [];
    const end = ref.verseEnd || ref.verse || this.verseCount(ref.book, ref.chapter);
    const start = ref.verse || 1;
    for (let v = start; v <= end; v++) out.push({ v, text: this.verse(ref.book, ref.chapter, v) });
    return out;
  }
}

/**
 * Split a chapter or a range of verses into slide-sized groups.
 * A short range such as John 3:16-17 stays together on one slide (up to 5 verses or about 700 letters).
 * @returns {Array<{verse:number,verseEnd:number}>}
 */
export function passageChunks(bible, ref, extra = null) {
  const out = [];
  const start = ref.verse || 1;
  const end = ref.verseEnd || ref.verse || bible.verseCount(ref.book, ref.chapter);
  let cur = null, len = 0;
  for (let v = start; v <= end; v++) {
    const l = (bible.verse(ref.book, ref.chapter, v) || '').length + (extra ? (extra.verse(ref.book, ref.chapter, v) || '').length : 0);
    if (cur && (len + l > 700 || v - cur.verse >= 5)) { out.push(cur); cur = null; }
    if (!cur) { cur = { verse: v, verseEnd: v }; len = 0; }
    cur.verseEnd = v; len += l;
  }
  if (cur) out.push(cur);
  return out;
}

export function formatRef(ref, lang = 'en') {
  if (!ref) return '';
  const b = BOOKS[ref.book];
  const name = lang === 'ml' ? b.ml : b.en;
  let s = `${name} ${ref.chapter}`;
  if (ref.verse) s += `:${ref.verse}`;
  if (ref.verseEnd && ref.verseEnd !== ref.verse) s += `-${ref.verseEnd}`;
  return s;
}

export function refKey(ref) {
  return `${ref.book}.${ref.chapter}.${ref.verse || 0}.${ref.verseEnd || 0}`;
}

const ML_TEXT = /[\u0D00-\u0D7F]/;
/**
 * English reference and verses of a scripture content block ({ ref, refAlt, verses, parallel }).
 * The phone remote shows scripture in English whatever language the main Bible is in;
 * the projected slide itself keeps Malayalam and English together.
 */
export function englishScripture(c) {
  const join = (arr) => (arr || []).map((v) => v.text).join(' ');
  const verses = c?.verses || [], parallel = c?.parallel || [];
  const isEn = (arr) => !!arr.length && !ML_TEXT.test(join(arr));
  const ref = c?.ref && !ML_TEXT.test(c.ref) ? c.ref : (c.refAlt && !ML_TEXT.test(c.refAlt) ? c.refAlt : c?.ref || c?.refAlt || '');
  const list = isEn(verses) ? verses : isEn(parallel) ? parallel : (verses.length ? verses : parallel);
  return { ref, verses: list, text: join(list) };
}

// ---------------------------------------------------------------------------
// English number words
// ---------------------------------------------------------------------------
const EN_SMALL = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19,
};
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  twentieth: 20, thirtieth: 30, fortieth: 40, fiftieth: 50, sixtieth: 60, seventieth: 70, eightieth: 80, ninetieth: 90 };

function parseEnNumber(tokens, i) {
  const t = tokens[i]?.w;
  if (t == null) return [null, 0];
  const d = t.match(/^(\d{1,3})(st|nd|rd|th)?$/);
  if (d) return [parseInt(d[1], 10), 1];
  let n = 0, used = 0, j = i;
  if (tokens[j]?.w === 'a' && tokens[j + 1]?.w === 'hundred') { n = 100; j += 2; used = 2; if (tokens[j]?.w === 'and') { j++; used++; } }
  else if (EN_SMALL[tokens[j]?.w] === 1 && tokens[j + 1]?.w === 'hundred') { n = 100; j += 2; used = 2; if (tokens[j]?.w === 'and') { j++; used++; } }
  const w = tokens[j]?.w;
  if (w in EN_TENS) {
    n += EN_TENS[w]; j++; used++;
    const u = tokens[j]?.w;
    if (u in EN_SMALL && EN_SMALL[u] > 0 && EN_SMALL[u] < 10) { n += EN_SMALL[u]; used++; }
  } else if (w in EN_SMALL) {
    n += EN_SMALL[w]; used++;
  } else if (w && /^\d{1,2}$/.test(w) && n === 100) { n += parseInt(w, 10); used++; }
  return used ? [n, used] : [null, 0];
}

const ORD_SUFFIX = new Set(['ആം', 'ാം', 'ആമത്തെ', 'ാമത്തെ', 'ആമത്', '-ാം', '-ആം']);
function parseNumberAt(tokens, i) {
  if (!tokens[i]) return [null, 0];
  let r = [null, 0];
  const d = tokens[i].w.match(/^(\d{1,3})-?(?:ാം|ആം|ാമത്തെ|ആമത്തെ)$/);
  if (d) r = [parseInt(d[1], 10), 1];
  else if (tokens[i].ml) r = parseMlNumberTokens(tokens.map((t) => t.raw), i);
  if (r[0] == null) r = parseEnNumber(tokens, i);
  // a detached ordinal ending: "9 ആം"
  if (r[0] != null && tokens[i + r[1]] && ORD_SUFFIX.has(tokens[i + r[1]].raw)) r = [r[0], r[1] + 1];
  return r;
}

// ---------------------------------------------------------------------------
// Tokeniser + alias tables
// ---------------------------------------------------------------------------
function tokenize(text) {
  const t = normalizeMl(mlDigitsToAscii(text || ''))
    .replace(/([a-z])-([a-z])/gi, '$1 $2');
  const re = /(\d+(?:-?(?:ാം|ആം|st|nd|rd|th))?)|([A-Za-z]+)|([ഀ-ൿ‌‍]+)|([:\-–—.,;])/g;
  const out = [];
  let m;
  while ((m = re.exec(t))) {
    const raw = m[0];
    out.push({ raw, w: raw.toLowerCase(), start: m.index, end: m.index + raw.length, ml: !!m[3], punct: !!m[4] });
  }
  return out;
}

const SHORT_OK = new Set(['ps', 'jn', 'mt', 'mk', 'lk', 'gen', 'rev', 'rom', 'heb', 'eph', 'gal', 'col', 'phil']);
const EN_WORD_ALIASES = new Set(['is', 'so', 'am', 'he', 'co', 'ex', 'la', 're', 'ac', 'ge', 'le', 'nu', 'ne', 'es', 'da', 'ho', 'na', 'ob', 'ru', 'ti', 'pp', 'pm', 'mr', 'mc', 'pr', 'sam', 'act', 'song', 'mark', 'job', 'acts', 'numbers', 'judges', 'ruth', 'joe', 'mal', 'jam', 'hag', 'tit', 'mic', 'lev', 'dan', 'pro', 'jer', 'jon', 'amo', 'ezr']);

let EN_ALIASES = null; // [{toks:[...], book, weak}]
let ML_ALIASES = null; // [{skel:[skeletons...], prefixNum, book}]

function buildAliases() {
  EN_ALIASES = [];
  ML_ALIASES = [];
  BOOKS.forEach((b, idx) => {
    const names = new Set([b.en.toLowerCase(), ...b.a]);
    const num = b.en.match(/^(\d) (.*)$/);
    if (num) {
      const ord = { 1: ['first', '1st', 'i', 'one'], 2: ['second', '2nd', 'ii', 'two'], 3: ['third', '3rd', 'iii', 'three'] }[num[1]];
      for (const o of ord) names.add(`${o} ${num[2].toLowerCase()}`);
    }
    if (b.en === 'Psalms') { names.add('psalm'); names.add('the psalms'); names.add('the psalm'); }
    for (const n of names) {
      if (n === 'sam' && b.id === 'PSA') continue;
      const toks = n.replace(/([a-z])-([a-z])/g, '$1 $2').split(/\s+|(?<=\d)(?=[a-z])/);
      const weak = (toks.length === 1 && (EN_WORD_ALIASES.has(toks[0]) || (toks[0].length <= 2 && !SHORT_OK.has(toks[0]))));
      EN_ALIASES.push({ toks, book: idx, weak });
    }
    for (const n of new Set([b.ml, ...b.mla])) {
      const parts = normalizeMl(n).split(/\s+/);
      let prefixNum = null;
      if (/^\d$/.test(parts[0])) { prefixNum = +parts[0]; parts.shift(); }
      else if (['ഒന്നാം', 'രണ്ടാം', 'മൂന്നാം'].includes(parts[0])) { prefixNum = ['ഒന്നാം', 'രണ്ടാം', 'മൂന്നാം'].indexOf(parts[0]) + 1; parts.shift(); }
      ML_ALIASES.push({ skel: parts.map(mlSkeleton), prefixNum, book: idx, len: parts.join('').length });
    }
  });
  EN_ALIASES.sort((a, b) => b.toks.length - a.toks.length || b.toks.join(' ').length - a.toks.join(' ').length);
  ML_ALIASES.sort((a, b) => b.skel.length - a.skel.length || b.len - a.len);
}

function matchBookAt(tokens, i) {
  if (!EN_ALIASES) buildAliases();
  const tok = tokens[i];
  if (!tok || tok.punct) return null;
  if (!tok.ml) {
    for (const al of EN_ALIASES) {
      let ok = true, j = i;
      for (const t of al.toks) {
        // allow "1st john" written "1st" or split "1 john"
        if (!tokens[j] || tokens[j].w !== t) { ok = false; break; }
        j++;
      }
      if (ok) {
        // "john's gospel" style: skip possessive
        return { book: al.book, next: j, weak: al.weak, tiny: al.toks.length === 1 && al.toks[0].length <= 3, start: tok.start, end: tokens[j - 1].end };
      }
    }
    if (!(/^[123]$/.test(tok.w) && tokens[i + 1]?.ml)) return null;
  }
  // Malayalam: compare consonant skeletons; the spoken word may carry case endings, so prefix-match.
  for (const al of ML_ALIASES) {
    let j = i;
    let prefixOk = true;
    if (al.prefixNum) {
      const [n, used] = parseNumberAt(tokens, j);
      if (n !== al.prefixNum) prefixOk = false; else j += used;
    }
    if (!prefixOk) continue;
    let ok = true;
    for (let k = 0; k < al.skel.length; k++) {
      const t = tokens[j];
      if (!t || !t.ml) { ok = false; break; }
      const sk = mlSkeleton(t.raw);
      const target = al.skel[k];
      const last = k === al.skel.length - 1;
      if (!(sk === target || (last && target.length >= 3 && sk.startsWith(target) && sk.length - target.length <= 4))) { ok = false; break; }
      j++;
    }
    if (ok) return { book: al.book, next: j, weak: false, start: tokens[i].start, end: tokens[j - 1].end };
  }
  return null;
}

const CH_WORDS = new Set(['chapter', 'chapters', 'chap', 'ch', 'അദ്ധ്യായം', 'അധ്യായം', 'അദ്ധ്യായത്തിൽ', 'അധ്യായത്തിൽ', 'അദ്ധ്യായത്തിന്റെ', 'അധ്യായത്തിന്റെ', 'അദ്ധ്യായം,']);
const V_WORDS = new Set(['verse', 'verses', 'v', 'vs', 'vv', 'വാക്യം', 'വാക്യങ്ങൾ', 'വചനം', 'വാക്യത്തിൽ', 'വചനത്തിൽ', 'വാക്യമുതൽ', 'വാക്യം,']);
const RANGE_WORDS = new Set(['-', '–', '—', 'to', 'through', 'thru', 'till', 'until', 'മുതൽ']);
const FILLER = new Set(['the', 'of', 'in', 'at', 'gospel', 'book', 'letter', 'epistle', 'from', ',', 'സുവിശേഷം', 'സുവിശേഷത്തിൽ', 'സുവിശേഷത്തിന്റെ', 'സുവിശേഷത്തിലെ', 'പുസ്തകം', 'പുസ്തകത്തിൽ', 'പുസ്തകത്തിന്റെ', 'പുസ്തകത്തിലെ', 'ലേഖനം', 'ലേഖനത്തിൽ', 'ലേഖനത്തിന്റെ', 'ലേഖനത്തിലെ',
  'എഴുതിയ', 'എഴുതിയിരിക്കുന്ന', 'പ്രവാചകൻ', 'പ്രവാചകന്റെ', 'പ്രവാചകനായ', 'പ്രവചനം', 'നമുക്ക്', 'നോക്കാം', 'നിന്ന്', 'നിന്നും']);
// words after a number that show it is not a chapter ("John 3 days later", "ദാനിയേൽ 2 വർഷം")
const UNIT_WORDS = /^(days?|weeks?|months?|years?|hours?|minutes?|times?|people|persons?|members?|kids|children|o'?clock|am|pm|of|things?|pounds?|dollars?|rupees?|kilometers?|miles?|ദിവസ|ആഴ്ച|മാസ|വർഷ|വർഷം|മണി|മിനിറ്റ|പ്രാവശ്യ|തവണ|പേര|കുട്ടിക|രൂപ|കിലോ)/;
const TITLE_WORDS = new Set(['brother', 'sister', 'pastor', 'uncle', 'aunty', 'mr', 'mrs', 'dr', 'bro', 'sis', 'ബ്രദർ', 'സിസ്റ്റർ', 'പാസ്റ്റർ', 'അച്ചൻ', 'ചേട്ടൻ', 'സാർ', 'അങ്കിൾ']);
const NEXT_WORDS = new Set(['next', 'following', 'അടുത്ത', 'തുടർന്നുള്ള', 'തുടർന്ന്', 'തുടര്ന്നുള്ള']);
const PREV_WORDS = new Set(['previous', 'preceding', 'മുമ്പത്തെ', 'മുൻപത്തെ', 'കഴിഞ്ഞ']);
const ML_V_ENDING = /^(വാക്യ|വചന)/;
const ML_C_ENDING = /^(അദ്ധ്യായ|അധ്യായ)/;

function isChapterWord(t) { return t && (CH_WORDS.has(t.w) || (t.ml && ML_C_ENDING.test(t.raw))); }
function isVerseWord(t) { return t && (V_WORDS.has(t.w) || (t.ml && ML_V_ENDING.test(t.raw))); }

const SINGLE_CHAPTER = new Set([30, 56, 62, 63, 64]); // Obadiah, Philemon, 2 John, 3 John, Jude

/**
 * Find scripture references in free text (typed, or a live transcript).
 * @param {string} text
 * @param {{bible?: Bible, context?: object}} opts  bible is used to validate chapter/verse ranges;
 *   context.lastRef lets a bare "verse 17" refer to the chapter just read.
 * @returns {Array<{book,chapter,verse,verseEnd,start,end,confidence,kind}>}
 */
export function findReferences(text, opts = {}) {
  const tokens = tokenize(text);
  const out = [];
  const bible = opts.bible;
  let lastRef = opts.context?.lastRef || null;
  for (let i = 0; i < tokens.length; i++) {
    const bm = matchBookAt(tokens, i);
    if (!bm) {
      const t = tokens[i];
      const ctxRef = (chapter, verse, end, confidence = 0.8) => {
        const ref = { book: lastRef.book, chapter, verse, verseEnd: null, start: t.start, end, confidence, kind: 'context' };
        out.push(ref); lastRef = ref;
      };
      if (lastRef && t) {
        // "next verse", "അടുത്ത വാക്യം", "previous verse", "next chapter"
        if ((NEXT_WORDS.has(t.w) || PREV_WORDS.has(t.w)) && tokens[i + 1]) {
          const step = NEXT_WORDS.has(t.w) ? 1 : -1;
          const n = tokens[i + 1];
          if (isVerseWord(n) && lastRef.verse && !parseNumberAt(tokens, i + 2)[0]) {
            const v = (step > 0 ? lastRef.verseEnd || lastRef.verse : lastRef.verse) + step;
            if (v >= 1 && (!bible || v <= bible.verseCount(lastRef.book, lastRef.chapter))) { ctxRef(lastRef.chapter, v, n.end, 0.8); i++; continue; }
          }
          if (isChapterWord(n) && !parseNumberAt(tokens, i + 2)[0]) {
            const c = lastRef.chapter + step;
            if (c >= 1 && (!bible || c <= bible.chapterCount(lastRef.book))) { ctxRef(c, null, n.end, 0.7); i++; continue; }
          }
        }
        // "chapter 6 verse 33", "chapter 5" — another chapter of the book just read
        if (isChapterWord(t)) {
          const [c, cu] = parseNumberAt(tokens, i + 1);
          let k = i + 1 + cu;
          const mlVerseNext = isVerseWord(tokens[k]) && !parseNumberAt(tokens, k + 1)[0]; // "അദ്ധ്യായത്തിന്റെ ഒൻപതാം വാക്യം" = verse 9
          if (c && !mlVerseNext && (!bible || c <= bible.chapterCount(lastRef.book))) {
            let v = null;
            if (tokens[k] && (isVerseWord(tokens[k]) || tokens[k].w === ':')) {
              const [vv, vu] = parseNumberAt(tokens, k + 1);
              if (vv && (!bible || vv <= bible.verseCount(lastRef.book, c))) { v = vv; k += 1 + vu; }
            }
            ctxRef(c, v, tokens[k - 1].end, v ? 0.8 : 0.7);
            i = k - 1;
            continue;
          }
        }
        // Malayalam order without a book: "പന്ത്രണ്ടാം അദ്ധ്യായം ഒന്നാം വാക്യം"
        if (t.ml || /\d/.test(t.w)) {
          const [c, cu] = parseNumberAt(tokens, i);
          if (c && isChapterWord(tokens[i + cu]) && (!bible || c <= bible.chapterCount(lastRef.book))) {
            let k = i + cu + 1, v = null;
            const [vv, vu] = parseNumberAt(tokens, k);
            if (vv && isVerseWord(tokens[k + vu]) && (!bible || vv <= bible.verseCount(lastRef.book, c))) { v = vv; k += vu + 1; }
            ctxRef(c, v, tokens[k - 1].end, v ? 0.8 : 0.7);
            i = k - 1;
            continue;
          }
        }
      }
      // bare "verse 17" continuing the last reference
      if (lastRef && isVerseWord(tokens[i])) {
        const [v, used] = parseNumberAt(tokens, i + 1);
        if (v && (!bible || v <= bible.verseCount(lastRef.book, lastRef.chapter))) {
          const ref = { book: lastRef.book, chapter: lastRef.chapter, verse: v, verseEnd: null, start: tokens[i].start, end: tokens[i + used].end, confidence: 0.75, kind: 'context' };
          out.push(ref); lastRef = ref; i += used;
        }
      }
      // Malayalam order: "പതിനാറാം വാക്യം" (number then the word) continuing the last reference
      if (lastRef && tokens[i]?.ml) {
        const [v, used] = parseNumberAt(tokens, i);
        if (v && isVerseWord(tokens[i + used]) && !isChapterWord(tokens[i + used]) && (!bible || v <= bible.verseCount(lastRef.book, lastRef.chapter))) {
          const ref = { book: lastRef.book, chapter: lastRef.chapter, verse: v, verseEnd: null, start: tokens[i].start, end: tokens[i + used].end, confidence: 0.75, kind: 'context' };
          out.push(ref); lastRef = ref; i += used;
        }
      }
      continue;
    }
    let j = bm.next;
    if (tokens[j]?.w === '.' && tokens[j + 1] && !tokens[j + 1].punct) j++; // "Rom. 8:28"
    // skip possessive / filler words between book and numbers ("John's gospel chapter 3", "യോഹന്നാൻ സുവിശേഷം")
    let filler = 0;
    while (tokens[j] && filler < 3 && (FILLER.has(tokens[j].w) || tokens[j].w === 's' || tokens[j].raw === "'")) { j++; filler++; }
    let sawChapterWord = false;
    if (isChapterWord(tokens[j])) { j++; sawChapterWord = true; }
    const [ch, chUsed] = parseNumberAt(tokens, j);
    if (ch == null || ch < 1) continue;
    j += chUsed;
    if (isChapterWord(tokens[j])) { j++; sawChapterWord = true; } // ml order: "മൂന്നാം അദ്ധ്യായം"
    let verse = null, verseEnd = null, sawSep = false;
    let k = j;
    if (tokens[k] && (tokens[k].w === ':' || tokens[k].w === '.' || tokens[k].w === ',')) { k++; sawSep = true; }
    if (isVerseWord(tokens[k])) { k++; sawSep = true; }
    const [v, vUsed] = parseNumberAt(tokens, k);
    const acceptVerse = v != null && (sawSep || isVerseWord(tokens[k + vUsed]) || tokens[k].ml || !sawChapterWord || RANGE_WORDS.has(tokens[k + vUsed]?.w));
    if (acceptVerse) {
      // "John 3:16", "John 3 16", "John three sixteen", "യോഹന്നാൻ മൂന്നാം അദ്ധ്യായം പതിനാറാം വാക്യം"
      verse = v;
      k += vUsed;
      if (isVerseWord(tokens[k])) k++; // "പതിനാറാം വാക്യം"
      j = k;
      // range
      let r = j;
      if (tokens[r] && RANGE_WORDS.has(tokens[r].w)) {
        r++;
        if (isVerseWord(tokens[r])) r++;
        const [ve, veUsed] = parseNumberAt(tokens, r);
        if (ve != null && ve > verse) {
          verseEnd = ve; r += veUsed;
          if (isVerseWord(tokens[r])) r++;
          if (tokens[r] && (tokens[r].w === 'വരെ' || tokens[r].w === 'വരെയുള്ള')) r++;
          j = r;
        }
      } else if (tokens[r] && tokens[r].w === 'and') {
        const [ve, veUsed] = parseNumberAt(tokens, r + 1);
        if (ve === verse + 1) { verseEnd = ve; j = r + 1 + veUsed; }
      }
    }
    let chapter = ch;
    // "1 Samuel thirty three": no chapter 33, so it was chapter 30 verse 3
    if (bible && verse == null && chUsed === 2 && ch > bible.chapterCount(bm.book) && !tokens[j - 1].ml) {
      const tens = EN_TENS[tokens[j - 2]?.w] || 0;
      if (tens && tens <= bible.chapterCount(bm.book) && ch - tens <= bible.verseCount(bm.book, tens)) { chapter = tens; verse = ch - tens; }
    }
    if (SINGLE_CHAPTER.has(bm.book) && verse == null) { verse = chapter; chapter = 1; }
    // validation against the text
    if (bible) {
      if (chapter > bible.chapterCount(bm.book)) continue;
      const vc = bible.verseCount(bm.book, chapter);
      if (verse != null && verse > vc) { verse = null; verseEnd = null; }
      if (verseEnd != null && verseEnd > vc) verseEnd = vc;
    }
    // Ambiguous names ("Mark", "Job", "he", "is") need more than a bare number after them.
    if (bm.weak && !sawChapterWord && !(verse != null && (sawSep || !bm.tiny))) continue;
    // "John 3 days later", "Brother Daniel 2 years ago": a person, not a book
    if (verse == null && !sawChapterWord) {
      if (tokens[j] && UNIT_WORDS.test(tokens[j].w)) continue;
      if (i > 0 && TITLE_WORDS.has(tokens[i - 1].w)) continue;
    }
    const confidence = verse != null ? (sawSep || sawChapterWord ? 0.99 : 0.9) : (sawChapterWord ? 0.9 : 0.8);
    const end = tokens[Math.max(j - 1, bm.next)]?.end ?? bm.end;
    const ref = { book: bm.book, chapter, verse, verseEnd, start: bm.start, end, confidence, kind: 'direct' };
    out.push(ref);
    lastRef = ref;
    i = Math.max(i, j - 1);
  }
  return mergeAdjacent(out, text);
}

/** "Romans 12:1" + "12:2" said together ("ഒന്നും രണ്ടും വാക്യങ്ങൾ") become Romans 12:1-2. */
function mergeAdjacent(refs, text) {
  const out = [];
  for (const r of refs) {
    const p = out[out.length - 1];
    if (p && r.book === p.book && r.chapter === p.chapter && p.verse && r.verse === (p.verseEnd || p.verse) + 1 && r.start - p.end <= 12 && !/[.!?]/.test(text.slice(p.end, r.start))) {
      p.verseEnd = r.verseEnd || r.verse;
      p.end = r.end;
      continue;
    }
    out.push(r);
  }
  return out;
}

/** Parse a single typed reference ("jn 3:16", "യോഹ 3:16", "Psalm 23"). */
export function parseReference(text, bible) {
  const r = findReferences(text, { bible });
  if (r.length) return r[0];
  return null;
}

/** Book-name autocomplete for the scripture search box. */
export function suggestBooks(prefix, limit = 8) {
  const p = (prefix || '').trim().toLowerCase();
  if (!p) return [];
  const isMl = hasMalayalam(p);
  const skel = isMl ? mlSkeleton(p) : '';
  const scored = [];
  BOOKS.forEach((b, i) => {
    const names = isMl ? [b.ml, ...b.mla] : [b.en.toLowerCase(), ...b.a];
    for (const n of [...names].sort((x, y) => (x === p ? -1 : y === p ? 1 : 0))) {
      const hit = isMl ? mlSkeleton(n).startsWith(skel) || n.startsWith(p) : n.startsWith(p);
      if (hit) { scored.push({ book: i, score: n === p ? 0 : n.length }); break; }
    }
  });
  return scored.sort((a, b) => a.score - b.score).slice(0, limit).map((x) => x.book);
}

// ---------------------------------------------------------------------------
// Keyword search (BM25) – finds paraphrased / quoted verses without a reference
// ---------------------------------------------------------------------------
const EN_STOP = new Set('a an and the of to in that is was for it with as his he be on i by at not this are but from or have had they which you were her she him them their there all said will we my me your so unto shall thou thee thy ye upon when what who o into out up do did then than also if no hath came come let us our one any how our its may been more these those even'.split(' '));
const ML_STOP = new Set(['ഒരു', 'എന്ന', 'എന്നു', 'എന്ന്', 'ആകുന്നു', 'അവൻ', 'അവർ', 'ഞാൻ', 'നീ', 'നിങ്ങൾ', 'ഈ', 'ആ', 'അതു', 'അത്', 'ഇതു', 'എന്നാൽ', 'പിന്നെ', 'ഉം', 'അവന്റെ', 'എന്റെ', 'നിന്റെ', 'എന്നും', 'അങ്ങനെ', 'ചെയ്തു', 'തന്നേ', 'ഉള്ള', 'ആയി']);

function enStem(w) {
  if (w.length <= 3) return w;
  return w.replace(/(eth|est|ing|edst|ed|es|s)$/, '') || w;
}
function mlStem(w) {
  const s = normalizeMl(w).replace(/[‌‍]/g, '');
  // agglutinative endings: keep a prefix of up to 5 code points (cheap stemmer that works well for search)
  return [...s].slice(0, 5).join('');
}
export function searchTerms(text) {
  const out = [];
  for (const t of tokenize(text)) {
    if (t.punct || /^\d/.test(t.w)) continue;
    if (t.ml) { if (!ML_STOP.has(t.raw) && t.raw.length > 1) out.push(mlStem(t.raw)); }
    else if (!EN_STOP.has(t.w) && t.w.length > 2) out.push(enStem(t.w));
  }
  return out;
}

export class VerseIndex {
  constructor(bible) {
    this.bible = bible;
    this.docs = []; // [book, chapter, verse]
    this.lens = [];
    this.distinct = [];
    this.post = new Map(); // term -> [[doc, tf], ...]
    let total = 0;
    bible.books.forEach((chs, b) => chs.forEach((vs, c) => vs.forEach((text, v) => {
      if (!text) return;
      const id = this.docs.length;
      this.docs.push([b, c + 1, v + 1]);
      const terms = searchTerms(text);
      this.lens.push(terms.length);
      this.distinct.push(new Set(terms).size);
      total += terms.length;
      const tf = new Map();
      for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1);
      for (const [t, n] of tf) {
        let p = this.post.get(t);
        if (!p) this.post.set(t, (p = []));
        p.push(id, n);
      }
    })));
    this.avg = total / Math.max(1, this.docs.length);
  }
  search(text, limit = 5, minTerms = 2) {
    const terms = [...new Set(searchTerms(text))];
    if (terms.length < minTerms) return [];
    const N = this.docs.length, k1 = 1.2, b = 0.75;
    const scores = new Map();
    const hits = new Map();
    let maxPossible = 0;
    for (const t of terms) {
      const p = this.post.get(t);
      if (!p) continue;
      const df = p.length / 2;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      maxPossible += idf * (k1 + 1) / (1 + k1 * (1 - b + b));
      for (let i = 0; i < p.length; i += 2) {
        const d = p[i], tf = p[i + 1];
        const s = idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * this.lens[d] / this.avg));
        scores.set(d, (scores.get(d) || 0) + s);
        hits.set(d, (hits.get(d) || 0) + 1);
      }
    }
    const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
    return ranked.map(([d, s]) => {
      const [book, chapter, verse] = this.docs[d];
      // confidence: share of the verse's own content matched, tempered by the query coverage
      const coverage = Math.min(1, s / Math.max(1e-6, maxPossible));
      const matched = hits.get(d) || 0;
      return { book, chapter, verse, verseEnd: null, score: s, confidence: Math.round(coverage * 100) / 100, matched, verseCoverage: Math.round((matched / Math.max(1, this.distinct[d])) * 100) / 100, kind: 'keyword' };
    });
  }
}
