// Generated live-beam stress: every book, random chapters/verses, many spoken forms in Malayalam and
// English, numbers spelled out independently of the app's own number tables.
import { BOOKS } from '../src/shared/books.js';
import { formatRef } from '../src/shared/bible.js';
import { detectScripture } from '../src/shared/detect.js';

// ---- independent number speakers
const ML_UNITS = ['', 'ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്', 'ആറ്', 'ഏഴ്', 'എട്ട്', 'ഒമ്പത്'];
const ML_TEENS = ['പത്ത്', 'പതിനൊന്ന്', 'പന്ത്രണ്ട്', 'പതിമൂന്ന്', 'പതിനാല്', 'പതിനഞ്ച്', 'പതിനാറ്', 'പതിനേഴ്', 'പതിനെട്ട്', 'പത്തൊമ്പത്'];
const ML_TENS = { 2: ['ഇരുപത്', 'ഇരുപത്ത'], 3: ['മുപ്പത്', 'മുപ്പത്ത'], 4: ['നാല്പത്', 'നാല്പത്ത'], 5: ['അമ്പത്', 'അമ്പത്ത'], 6: ['അറുപത്', 'അറുപത്ത'], 7: ['എഴുപത്', 'എഴുപത്ത'], 8: ['എൺപത്', 'എൺപത്ത'], 9: ['തൊണ്ണൂറ്', 'തൊണ്ണൂറ്റ'] };
const SIGN = { 'ഒ': 'ൊ', 'അ': '', 'ആ': 'ാ', 'ഏ': 'േ', 'എ': 'െ' };
function joinMl(stem, word, short) {
  // stem ends in a consonant cluster (…ത്ത / …റ്റ); "short" drops the linking -ി- (ഇരുപത്തൊന്ന്)
  const v = word[0];
  if (v in SIGN) return short ? stem + SIGN[v] + word.slice(1) : `${stem}ിയ${SIGN[v]}${word.slice(1)}`;
  const dbl = /^[കചതപ]/.test(word) ? `${word[0]}്` : '';
  return `${stem}ി${dbl}${word}`;
}
export function mlCardinal(n, variant = 0) {
  if (n < 10) return ML_UNITS[n];
  if (n < 20) return ML_TEENS[n - 10];
  if (n < 100) {
    const t = Math.floor(n / 10), u = n % 10;
    return u ? joinMl(ML_TENS[t][1], ML_UNITS[u], variant % 2 === 1) : ML_TENS[t][0];
  }
  if (n === 100) return 'നൂറ്';
  return joinMl('നൂറ്റ', mlCardinal(n - 100, variant), false);
}
export function mlOrdinal(n, variant = 0) {
  const c = mlCardinal(n, variant);
  const base = c.endsWith('്') ? c.slice(0, -1) : c;
  return variant >= 2 ? `${base}ാമത്തെ` : `${base}ാം`;
}
const EN_U = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_T = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function enWords(n) {
  if (n < 20) return EN_U[n];
  if (n < 100) return EN_T[Math.floor(n / 10)] + (n % 10 ? `-${EN_U[n % 10]}` : '');
  return `one hundred${n % 100 ? ` and ${enWords(n % 100)}` : ''}`;
}

// ---- seeded random
let seed = 7;
const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const pick = (a) => a[rnd(a.length)];

const ENGLISH_NAME = (b) => {
  const m = b.en.match(/^(\d) (.*)$/);
  if (!m) return [b.en === 'Psalms' ? 'Psalm' : b.en];
  return [b.en, `${['', 'First', 'Second', 'Third'][+m[1]]} ${m[2]}`];
};

export const ML_TEMPLATES = {
  'spelled ordinals': (b, c, v, k) => [`${b} ${mlOrdinal(c, k)} അദ്ധ്യായം ${mlOrdinal(v, k)} വാക്യം`],
  'short compounds': (b, c, v) => [`${b} ${mlOrdinal(c, 1)} അധ്യായം ${mlOrdinal(v, 1)} വാക്യം നമുക്ക് വായിക്കാം.`],
  '-ാമത്തെ forms': (b, c, v) => [`${b} ${mlOrdinal(c, 2)} അദ്ധ്യായം ${mlOrdinal(v, 2)} വാക്യം`],
  'digits c:v': (b, c, v) => [`${b} ${c}:${v} ൽ ഇങ്ങനെ പറയുന്നു.`],
  'digits -ാം': (b, c, v) => [`${b} ${c}-ാം അദ്ധ്യായം ${v}-ാം വാക്യം.`],
  'comma after book': (b, c, v) => [`${b}, ${c}:${v}.`],
  'split over phrases': (b, c, v, k) => [`ഇനി നമുക്ക് ${b} ${mlOrdinal(c, k)} അദ്ധ്യായം`, `${mlOrdinal(v, k)} വാക്യം വായിക്കാം`],
};
export const EN_TEMPLATES = {
  'digits c:v': (b, c, v) => [`Turn with me to ${b} ${c}:${v}.`],
  'chapter/verse words': (b, c, v) => [`${b} chapter ${enWords(c)} verse ${enWords(v)}`],
  'bare spoken numbers': (b, c, v) => [`${b} ${enWords(c)} ${enWords(v)}`],
  'digits with words': (b, c, v) => [`${b} chapter ${c}, verse ${v}`],
  'c verse v': (b, c, v) => [`${b} ${c} verse ${v}`],
  'split over phrases': (b, c, v) => [`Let's open ${b} chapter ${c}`, `verse ${v}`],
};

/** Run every template over `perBook` random passages of every book. */
export function generatedRun(bible, lang, perBook = 4) {
  seed = lang === 'ml' ? 11 : 7;
  const templates = lang === 'ml' ? ML_TEMPLATES : EN_TEMPLATES;
  const stats = {};
  const fails = [];
  BOOKS.forEach((book, bi) => {
    for (let n = 0; n < perBook; n++) {
      const c = 1 + rnd(bible.chapterCount(bi));
      const v = 1 + rnd(bible.verseCount(bi, c));
      const want = formatRef({ book: bi, chapter: c, verse: v });
      const single = [30, 56, 62, 63, 64].includes(bi); // one-chapter books are cited by verse
      for (const [tname, tpl] of Object.entries(templates)) {
        const names = lang === 'ml' ? [book.ml, ...book.mla.filter((a) => !/\s/.test(a) || /^\d/.test(a))] : ENGLISH_NAME(book);
        const segs = tpl(pick(names), c, v, rnd(2));
        const texts = [];
        let got = [];
        for (const s of segs) { texts.push(s); got = got.concat(detectScripture(texts, { bible, paraphrase: false, lastRef: got.length ? got[got.length - 1].ref : null })); }
        const labels = got.map((d) => formatRef(d.ref));
        const ok = labels[labels.length - 1] === want || (single && labels.includes(want));
        stats[tname] ||= { ok: 0, n: 0 };
        stats[tname].n++;
        if (ok) stats[tname].ok++; else fails.push(`${tname}: “${segs.join(' | ')}” want ${want} got ${JSON.stringify(labels)}`);
      }
    }
  });
  return { stats, fails };
}
