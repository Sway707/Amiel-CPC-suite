// Scripture detection on a live transcript, shared by the app and the tests.
// Input: the phrases heard so far (most recent last). Output: candidate detections.
import { findReferences } from './bible.js';
import { hasMalayalam } from './malayalam.js';

/** The last `words` words of the most recent phrases. */
export function windowOf(texts, words = 40) {
  return texts.slice(-3).join(' ').split(/\s+/).filter(Boolean).slice(-words).join(' ');
}

/**
 * @param {string[]} texts     phrases heard so far; the last one is new
 * @param {object}   o
 * @param {Bible}    o.bible   the Bible used to validate chapter/verse numbers
 * @param {object}   o.lastRef the passage detected most recently (for "verse 17", "next verse")
 * @param {(lang:'en'|'ml')=>VerseIndex|null} o.verseIndex  word search, for quotations without a reference
 * @param {boolean}  o.paraphrase  look for quoted verses when no reference was said
 * @returns {Array<{ref, kind, confidence}>}
 */
export function detectScripture(texts, { bible, lastRef = null, verseIndex = null, paraphrase = true } = {}) {
  const seg = texts[texts.length - 1] || '';
  // references can be split over two phrases: "John chapter 3" | "verse 16"
  const prevTail = texts.length > 1 ? texts[texts.length - 2].split(/\s+/).slice(-6).join(' ') : '';
  const out = [];
  // The new phrase on its own first; then the join with the previous phrase, which only adds a
  // reference that starts in the previous phrase ("two | John chapter 3" must stay John 3).
  const own = findReferences(seg, { bible, context: { lastRef } });
  const off = prevTail.length + 1;
  const joined = prevTail ? findReferences(`${prevTail} ${seg}`, { bible, context: { lastRef } })
    .filter((r) => r.start < off && r.end > off && !own.some((o) => o.start + off < r.end && o.end + off > r.start)) : [];
  const refs = [...joined, ...own];
  for (const r of refs) out.push({ ref: r, kind: r.kind, confidence: r.confidence });
  if (paraphrase && !refs.length && verseIndex) {
    // the sentence just spoken first, then a wider window (quotations often span two phrases)
    for (const q of [seg, windowOf(texts, 36)]) {
      const idx = verseIndex(hasMalayalam(q) ? 'ml' : 'en');
      if (!idx) break;
      const r = idx.search(q, 3);
      const top = r[0], ratio = top && r[1] ? top.score / r[1].score : 9;
      // a quotation shares most of the verse's own words; ordinary sentences share a few common ones
      const quoted = top && top.matched >= 4 && (top.verseCoverage >= 0.4 || top.matched >= 8);
      if (quoted && ((top.confidence >= 0.6 && ratio >= 1.12) || (top.confidence >= 0.5 && ratio >= 1.3))) { out.push({ ref: top, kind: 'keyword', confidence: top.confidence }); break; }
    }
  }
  return out;
}
