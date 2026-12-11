// Strong's Greek & Hebrew lexicon: lookup, search and live detection
// ("the Greek word agape", "ഗ്രീക്കിൽ അഗാപ്പെ എന്ന വാക്ക്").
import { phoneticKey, mlToLatin, hasMalayalam, normalizeMl } from './malayalam.js';

export class Lexicon {
  constructor(entries) {
    this.entries = entries; // { G26: {l,t,p,d,k,r}, ... }
    this.byKey = new Map();
    for (const [id, e] of Object.entries(entries)) {
      const key = phoneticKey(e.t || '').replace(/ /g, '');
      if (key.length < 3) continue;
      if (!this.byKey.has(key)) this.byKey.set(key, []);
      this.byKey.get(key).push(id);
    }
  }
  get(id) {
    const k = (id || '').toUpperCase().replace(/\s+/g, '');
    const e = this.entries[k];
    return e ? { id: k, lang: k[0] === 'G' ? 'greek' : 'hebrew', ...e } : null;
  }
  search(q, limit = 30) {
    const s = (q || '').trim();
    if (!s) return [];
    if (/^[GH]\d+$/i.test(s)) { const e = this.get(s); return e ? [e] : []; }
    const key = phoneticKey(s).replace(/ /g, '');
    const lower = s.toLowerCase();
    const out = [];
    for (const [id, e] of Object.entries(this.entries)) {
      let score = 0;
      const tk = phoneticKey(e.t || '').replace(/ /g, '');
      if (tk === key) score = 100;
      else if (key.length >= 3 && tk.startsWith(key)) score = 60;
      if (e.l === s) score = 100;
      const kjv = (e.k || '').toLowerCase();
      if (new RegExp(`\\b${lower.replace(/[^a-z]/g, '')}\\b`).test(kjv) && lower.length > 2) score = Math.max(score, 40);
      else if ((e.d || '').toLowerCase().includes(lower) && lower.length > 3) score = Math.max(score, 20);
      if (score) out.push([score, id]);
    }
    return out.sort((a, b) => b[0] - a[0] || parseInt(a[1].slice(1)) - parseInt(b[1].slice(1))).slice(0, limit).map(([, id]) => this.get(id));
  }
  /** Look for "Greek/Hebrew word X" in a transcript window; returns entries found. */
  detect(text) {
    const t = normalizeMl(text || '');
    const words = t.split(/[\s,.;:!?"“”'‘’()]+/).filter(Boolean);
    const found = [];
    words.forEach((w, i) => {
      const lw = w.toLowerCase();
      let lang = null;
      if (/^(greek|ഗ്രീക്ക്|ഗ്രീക്കിൽ|ഗ്രീക്ക്ഭാഷയിൽ|യവന|യവനഭാഷയിൽ|യവനായ)/.test(lw)) lang = 'G';
      else if (/^(hebrew|ഹീബ്രു|ഹീബ്രുവിൽ|എബ്രായ|എബ്രായഭാഷയിൽ|aramaic)/.test(lw)) lang = 'H';
      if (!lang) return;
      for (let j = Math.max(0, i - 6); j < Math.min(words.length, i + 7); j++) {
        if (j === i) continue;
        const cand = hasMalayalam(words[j]) ? mlToLatin(words[j]) : words[j];
        const key = phoneticKey(cand).replace(/ /g, '');
        if (key.length < 4) continue;
        const ids = (this.byKey.get(key) || []).filter((id) => id[0] === lang);
        if (ids.length) {
          // prefer the most common (lowest-numbered) entry
          ids.sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)));
          found.push({ ...this.get(ids[0]), heard: words[j] });
        }
      }
    });
    const seen = new Set();
    return found.filter((e) => (seen.has(e.id) ? false : seen.add(e.id)));
  }
}
