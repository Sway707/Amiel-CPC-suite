// Malayalam language utilities shared by the desktop app, the web pages and the tests.
// - normalizeMl: Unicode/chillu normalisation so text from any keyboard or font compares equal
// - parseMlNumber: spoken/written Malayalam numbers and ordinals ("ഇരുപത്തിമൂന്നാം" -> 23)
// - mlToLatin: romanisation used for Manglish search ("yeshuve" finds "യേശുവേ")
// - mozhi: Manglish typing -> Malayalam script (Mozhi-style input method)
// - phoneticKey: loose sound-alike key used for search in both scripts

const VIRAMA = '്';
const ZWJ = '‍';
const ZWNJ = '‌';

const OLD_CHILLU = [
  ['ണ്‍', 'ൺ'],
  ['ന്‍', 'ൻ'],
  ['ര്‍', 'ർ'],
  ['ല്‍', 'ൽ'],
  ['ള്‍', 'ൾ'],
  ['ക്‍', 'ൿ'],
];

export function hasMalayalam(s) {
  return /[ഀ-ൿ]/.test(s || '');
}

export function normalizeMl(s) {
  if (!s) return '';
  let t = s.normalize('NFC');
  for (const [a, b] of OLD_CHILLU) t = t.split(a).join(b);
  // ൌ old au-length mark → ൗ (modern); and the two-part o/oo signs written separately
  t = t.replace(/ൊ/g, 'ൊ').replace(/ോ/g, 'ോ').replace(/ൌ/g, 'ൌ');
  return t;
}

const ML_DIGITS = '൦൧൨൩൪൫൬൭൮൯';
export function mlDigitsToAscii(s) {
  return (s || '').replace(/[൦-൯]/g, (d) => String(ML_DIGITS.indexOf(d)));
}

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------
const VOWEL_SIGN = { 'അ': '', 'ആ': 'ാ', 'ഇ': 'ി', 'ഈ': 'ീ', 'ഉ': 'ു', 'ഊ': 'ൂ', 'എ': 'െ', 'ഏ': 'േ', 'ഒ': 'ൊ', 'ഓ': 'ോ' };
const GLIDE = { 'അ': 'യ', 'ആ': 'യാ', 'എ': 'യെ', 'ഏ': 'യേ', 'ഒ': 'യൊ', 'ഓ': 'യോ', 'ഇ': 'യി', 'ഉ': 'യു' };

const UNITS = {
  1: ['ഒന്ന്', 'ഒന്നു', 'ഒരു'],
  2: ['രണ്ട്', 'രണ്ടു'],
  3: ['മൂന്ന്', 'മൂന്നു', 'മുന്ന്'],
  4: ['നാല്', 'നാലു'],
  5: ['അഞ്ച്', 'അഞ്ചു'],
  6: ['ആറ്', 'ആറു'],
  7: ['ഏഴ്', 'ഏഴു'],
  8: ['എട്ട്', 'എട്ടു'],
  9: ['ഒമ്പത്', 'ഒൻപത്', 'ഒമ്പതു', 'ഒൻപതു'],
};
const TEENS = {
  10: ['പത്ത്', 'പത്തു'],
  11: ['പതിനൊന്ന്', 'പതിനൊന്നു'],
  12: ['പന്ത്രണ്ട്', 'പന്ത്രണ്ടു'],
  13: ['പതിമൂന്ന്', 'പതിമൂന്നു', 'പതിമുന്ന്'],
  14: ['പതിനാല്', 'പതിന്നാല്', 'പതിനാലു', 'പതിന്നാലു'],
  15: ['പതിനഞ്ച്', 'പതിനഞ്ചു'],
  16: ['പതിനാറ്', 'പതിനാറു'],
  17: ['പതിനേഴ്', 'പതിനേഴു'],
  18: ['പതിനെട്ട്', 'പതിനെട്ടു'],
  19: ['പത്തൊമ്പത്', 'പത്തൊൻപത്', 'പത്തൊമ്പതു'],
};
// [standalone forms], [geminated combining stems ending in virama]
const TENS = {
  20: [['ഇരുപത്', 'ഇരുപതു'], ['ഇരുപത്ത്']],
  30: [['മുപ്പത്', 'മുപ്പതു'], ['മുപ്പത്ത്']],
  40: [['നാല്പത്', 'നാൽപത്', 'നാൽപ്പത്', 'നാല്പതു'], ['നാല്പത്ത്', 'നാൽപത്ത്', 'നാൽപ്പത്ത്']],
  50: [['അമ്പത്', 'അൻപത്', 'അമ്പതു'], ['അമ്പത്ത്', 'അൻപത്ത്']],
  60: [['അറുപത്', 'അറുപതു'], ['അറുപത്ത്']],
  70: [['എഴുപത്', 'എഴുപതു'], ['എഴുപത്ത്']],
  80: [['എൺപത്', 'എമ്പത്', 'എണ്പത്', 'എൺപതു'], ['എൺപത്ത്', 'എമ്പത്ത്', 'എണ്പത്ത്']],
  90: [['തൊണ്ണൂറ്', 'തൊണ്ണൂറു'], ['തൊണ്ണൂറ്റ്']],
};
const HUNDRED = [['നൂറ്', 'നൂറു'], ['നൂറ്റ്']];

// Join a virama-terminated stem with a following word, merging an initial vowel into a sign.
function joinVowel(stem, word) {
  const first = word[0];
  if (first in VOWEL_SIGN) return stem.slice(0, -1) + VOWEL_SIGN[first] + word.slice(1);
  return null;
}
function compoundForms(stem, word) {
  const out = [];
  const base = stem.slice(0, -1); // drop virama
  const first = word[0];
  if (first in GLIDE) out.push(base + 'ി' + GLIDE[first] + word.slice(1)); // ഇരുപത്തിയൊന്ന്
  else out.push(base + 'ി' + word); // ഇരുപത്തിമൂന്ന്
  const j = joinVowel(stem, word);
  if (j) out.push(j); // ഇരുപത്തൊന്ന്, നൂറ്റമ്പത്
  return out;
}

function ordinalForms(w) {
  const out = [];
  let stem = null;
  if (w.endsWith(VIRAMA)) stem = w.slice(0, -1);
  else if (w.endsWith('ു')) stem = w.slice(0, -1);
  else stem = w;
  out.push(stem + 'ാം', stem + 'ാമത്', stem + 'ാമത്തെ', stem + 'ാമതു');
  return out;
}

const NUMBER_WORDS = new Map();
function add(n, forms) {
  for (const f of forms) {
    if (!NUMBER_WORDS.has(f)) NUMBER_WORDS.set(f, n);
    for (const o of ordinalForms(f)) if (!NUMBER_WORDS.has(o)) NUMBER_WORDS.set(o, n);
  }
}
(function buildNumbers() {
  const formsOf = {};
  for (const [n, f] of Object.entries(UNITS)) formsOf[n] = f.filter((x) => x !== 'ഒരു' || true);
  for (const [n, f] of Object.entries(TEENS)) formsOf[n] = f;
  for (const [t, [solo, stems]] of Object.entries(TENS)) {
    formsOf[t] = solo;
    for (let u = 1; u <= 9; u++) {
      const fs = [];
      for (const s of stems) for (const uw of UNITS[u].filter((x) => x !== 'ഒരു')) fs.push(...compoundForms(s, uw));
      formsOf[+t + u] = fs;
    }
  }
  formsOf[100] = HUNDRED[0];
  for (let r = 1; r <= 99; r++) {
    const fs = [];
    for (const s of HUNDRED[1]) for (const w of formsOf[r]) if (w !== 'ഒരു') fs.push(...compoundForms(s, w));
    formsOf[100 + r] = fs;
  }
  for (const [n, f] of Object.entries(formsOf)) add(+n, f);
})();

/** Parse one token as a number: ASCII/Malayalam digits (with optional ordinal suffix) or Malayalam number words. */
export function parseMlNumber(token) {
  if (!token) return null;
  let t = normalizeMl(mlDigitsToAscii(token)).replace(/[‌‍]/g, '').replace(/[.,;:!?'"“”‘’()]+$/g, '');
  const m = t.match(/^(\d{1,3})(?:-?\s*(?:ാം|ആം|ാമത്തെ|ആമത്തെ|ാമത്|ാമതു|ആമത്|st|nd|rd|th))?$/i);
  if (m) return parseInt(m[1], 10);
  if (NUMBER_WORDS.has(t)) return NUMBER_WORDS.get(t);
  // spoken compounds double the consonant at the join: നൂറ്റിപ്പത്തൊമ്പതാം = നൂറ്റി + പത്തൊമ്പതാം
  const single = t.replace(/ി([കചതപ])്\1/g, 'ി$1').replace(/ൻപ/g, 'മ്പ');
  if (single !== t && NUMBER_WORDS.has(single)) return NUMBER_WORDS.get(single);
  // strip common case endings: ൽ / ിൽ (locative), ന്റെ, ഉം
  for (const suf of ['ിൽ', 'ൽ', 'ഉം', 'ും']) {
    if (t.endsWith(suf)) {
      const s = t.slice(0, -suf.length);
      if (NUMBER_WORDS.has(s)) return NUMBER_WORDS.get(s);
      if (NUMBER_WORDS.has(s + VIRAMA)) return NUMBER_WORDS.get(s + VIRAMA);
    }
  }
  return null;
}

/** Try to read a number spanning one or two tokens (e.g. "ഇരുപത്തി മൂന്ന്"). Returns [value, tokensUsed]. */
export function parseMlNumberTokens(tokens, i) {
  if (i + 1 < tokens.length) {
    const two = parseMlNumber(tokens[i] + tokens[i + 1]);
    if (two != null && parseMlNumber(tokens[i]) !== two) return [two, 2];
  }
  const one = parseMlNumber(tokens[i]);
  return one == null ? [null, 0] : [one, 1];
}

// ---------------------------------------------------------------------------
// Romanisation (Malayalam -> Latin), tuned to match how people type Manglish
// ---------------------------------------------------------------------------
const V_IND = { 'അ': 'a', 'ആ': 'aa', 'ഇ': 'i', 'ഈ': 'ee', 'ഉ': 'u', 'ഊ': 'oo', 'ഋ': 'ru', 'എ': 'e', 'ഏ': 'e', 'ഐ': 'ai', 'ഒ': 'o', 'ഓ': 'o', 'ഔ': 'au' };
const V_SIGN = { 'ാ': 'aa', 'ി': 'i', 'ീ': 'ee', 'ു': 'u', 'ൂ': 'oo', 'ൃ': 'ru', 'െ': 'e', 'േ': 'e', 'ൈ': 'ai', 'ൊ': 'o', 'ോ': 'o', 'ൌ': 'au', 'ൗ': 'au' };
const CONS = {
  'ക': 'k', 'ഖ': 'kh', 'ഗ': 'g', 'ഘ': 'gh', 'ങ': 'ng',
  'ച': 'ch', 'ഛ': 'chh', 'ജ': 'j', 'ഝ': 'jh', 'ഞ': 'nj',
  'ട': 't', 'ഠ': 'th', 'ഡ': 'd', 'ഢ': 'dh', 'ണ': 'n',
  'ത': 'th', 'ഥ': 'th', 'ദ': 'd', 'ധ': 'dh', 'ന': 'n',
  'പ': 'p', 'ഫ': 'ph', 'ബ': 'b', 'ഭ': 'bh', 'മ': 'm',
  'യ': 'y', 'ര': 'r', 'ല': 'l', 'വ': 'v', 'ശ': 'sh', 'ഷ': 'sh', 'സ': 's', 'ഹ': 'h',
  'ള': 'l', 'ഴ': 'zh', 'റ': 'r',
};
const CHILLU_L = { 'ൺ': 'n', 'ൻ': 'n', 'ർ': 'r', 'ൽ': 'l', 'ൾ': 'l', 'ൿ': 'k', 'ൔ': 'm', 'ൕ': 'y', 'ൖ': 'zh' };

export function mlToLatin(input) {
  const s = normalizeMl(input || '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const next = s[i + 1];
    if (c in CONS) {
      // special clusters
      if (c === 'ന' && next === VIRAMA && s[i + 2] === 'റ') { out += 'nt'; i += 2; if (s[i + 1] === VIRAMA) { out += ''; } else if (!(s[i + 1] in V_SIGN)) out += 'a'; continue; }
      if (c === 'റ' && next === VIRAMA && s[i + 2] === 'റ') { out += 'tt'; i += 2; if (!(s[i + 1] in V_SIGN) && s[i + 1] !== VIRAMA) out += 'a'; continue; }
      out += CONS[c];
      if (next === VIRAMA) {
        const after = s[i + 2];
        // word-final virama is the half-u (samvruthokaram): എന്ന് -> ennu
        if (!after || !/[ഀ-ൿ]/.test(after) || after === ZWNJ) out += 'u';
        i++;
      } else if (next in V_SIGN) {
        out += V_SIGN[next];
        i++;
      } else {
        out += 'a';
      }
    } else if (c in V_IND) out += V_IND[c];
    else if (c in CHILLU_L) out += CHILLU_L[c];
    else if (c === 'ം') out += 'm';
    else if (c === 'ഃ') out += 'h';
    else if (c === ZWJ || c === ZWNJ || c === VIRAMA) continue;
    else if (c in V_SIGN) out += V_SIGN[c];
    else if (c >= '൦' && c <= '൯') out += ML_DIGITS.indexOf(c);
    else out += c;
  }
  return out;
}

/** A forgiving sound-alike key: "Yeshuve", "yesuve", "യേശുവേ" all become "yesuve". */
export function phoneticKey(input) {
  let s = hasMalayalam(input) ? mlToLatin(input) : (input || '');
  s = s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  s = s
    .replace(/aa/g, 'a').replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u')
    .replace(/w/g, 'v').replace(/zh/g, 'l').replace(/ph|f/g, 'p').replace(/q/g, 'k').replace(/x/g, 'ks')
    .replace(/chh?/g, 'c').replace(/sh/g, 's').replace(/([kgtdpbj])h/g, '$1').replace(/z/g, 's')
    .replace(/ng/g, 'n').replace(/nj/g, 'n')
    .replace(/h/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

/** Consonant skeleton used for fuzzy Malayalam word comparison (book names etc.). */
export function mlSkeleton(input) {
  const s = normalizeMl(input || '');
  let out = '';
  const chilluBase = { 'ൺ': 'ണ', 'ൻ': 'ന', 'ർ': 'ര', 'ൽ': 'ല', 'ൾ': 'ള', 'ൿ': 'ക' };
  const fold = { 'ഷ': 'ശ', 'ള': 'ല', 'ണ': 'ന', 'റ': 'ര', 'ഥ': 'ത', 'ഠ': 'ട', 'ഖ': 'ക', 'ഘ': 'ഗ', 'ഛ': 'ച', 'ഫ': 'പ', 'ഭ': 'ബ', 'ധ': 'ദ', 'ഢ': 'ഡ' };
  for (const ch of s) {
    let c = chilluBase[ch] || ch;
    c = fold[c] || c;
    if (/[ക-ഹ]/.test(c)) {
      if (out[out.length - 1] !== c) out += c;
    } else if (/[അ-ഔ]/.test(c) && out.length === 0) {
      out += 'അ'; // any initial vowel
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Mozhi-style Manglish input:  "yeshu ente rakshakan" -> "യേശു എന്റെ രക്ഷകൻ"
// ---------------------------------------------------------------------------
const MZ_VOWELS = [
  ['aa', 'ആ', 'ാ'], ['A', 'ആ', 'ാ'], ['ai', 'ഐ', 'ൈ'], ['au', 'ഔ', 'ൗ'], ['ou', 'ഔ', 'ൗ'],
  ['ii', 'ഈ', 'ീ'], ['ee', 'ഈ', 'ീ'], ['I', 'ഈ', 'ീ'], ['uu', 'ഊ', 'ൂ'], ['oo', 'ഊ', 'ൂ'], ['U', 'ഊ', 'ൂ'],
  ['E', 'ഏ', 'േ'], ['O', 'ഓ', 'ോ'], ['R', 'ഋ', 'ൃ'],
  ['a', 'അ', ''], ['i', 'ഇ', 'ി'], ['u', 'ഉ', 'ു'], ['e', 'എ', 'െ'], ['o', 'ഒ', 'ൊ'],
];
const MZ_CONS = [
  ['ksh', 'ക്ഷ'], ['thth', 'ത്ത'], ['tth', 'ത്ത'], ['nthh', 'ന്ഥ'], ['nth', 'ന്ത'], ['nch', 'ഞ്ച'], ['nk', 'ങ്ക'], ['ng', 'ങ്ങ'], ['nj', 'ഞ്ഞ'], ['nt', 'ന്റ'], ['tt', 'റ്റ'],
  ['chh', 'ഛ'], ['ch', 'ച'], ['C', 'ച'],
  ['kh', 'ഖ'], ['gh', 'ഘ'], ['jh', 'ഝ'], ['Th', 'ഠ'], ['Dh', 'ഢ'], ['thh', 'ഥ'], ['th', 'ത'], ['dh', 'ധ'], ['ph', 'ഫ'], ['bh', 'ഭ'],
  ['sh', 'ശ'], ['S', 'ഷ'], ['zh', 'ഴ'], ['L', 'ള'], ['N', 'ണ'], ['T', 'ട'], ['D', 'ഡ'], ['R', 'റ'],
  ['k', 'ക'], ['g', 'ഗ'], ['c', 'ക'], ['j', 'ജ'], ['t', 'ട'], ['d', 'ദ'], ['n', 'ന'], ['p', 'പ'], ['f', 'ഫ'], ['b', 'ബ'], ['m', 'മ'],
  ['y', 'യ'], ['r', 'ര'], ['l', 'ല'], ['v', 'വ'], ['w', 'വ'], ['s', 'സ'], ['h', 'ഹ'], ['z', 'സ'], ['x', 'ക്സ'], ['q', 'ക്യു'],
];
const MZ_FINAL_CHILLU = { 'ന': 'ൻ', 'ണ': 'ൺ', 'ര': 'ർ', 'ല': 'ൽ', 'ള': 'ൾ', 'മ': 'ം' };

function mozhiWord(w) {
  let out = '';
  let i = 0;
  let prevCons = false; // previous emitted a bare consonant (no vowel yet)
  const matchFrom = (list) => {
    for (const item of list) if (w.startsWith(item[0], i)) return item;
    return null;
  };
  while (i < w.length) {
    if (w[i] === '~') { if (prevCons) out += VIRAMA; prevCons = false; i++; continue; }
    if (w[i] === '_') { prevCons = false; i++; continue; }
    // doubled consonant letters -> geminate (e.g. "kk" -> ക്ക)
    const v = matchFrom(MZ_VOWELS.filter((x) => x[0] !== 'R' || !prevCons ? true : true));
    const c = matchFrom(MZ_CONS);
    // Prefer consonant unless the match is a vowel at this point (R ambiguity resolved to consonant റ)
    if (v && (!c || v[0].length >= c[0].length) && v[0] !== 'R') {
      out += prevCons ? v[2] : v[1];
      prevCons = false;
      i += v[0].length;
      continue;
    }
    if (c) {
      if (prevCons) {
        // modern spelling: ര before another consonant becomes the chillu ർ (karththaav -> കർത്താവ്)
        if (out.endsWith('ര') && out[out.length - 2] !== VIRAMA) out = out.slice(0, -1) + 'ർ';
        else out += VIRAMA;
      }
      out += c[1];
      prevCons = true;
      i += c[0].length;
      continue;
    }
    if (prevCons) prevCons = false;
    out += w[i];
    i++;
  }
  if (prevCons) {
    const last = out[out.length - 1];
    if (MZ_FINAL_CHILLU[last] && out[out.length - 2] !== VIRAMA) out = out.slice(0, -1) + MZ_FINAL_CHILLU[last];
    else out += VIRAMA;
  }
  return out;
}

export function mozhi(text) {
  return (text || '').replace(/[A-Za-z~_]+/g, (w) => mozhiWord(w));
}
