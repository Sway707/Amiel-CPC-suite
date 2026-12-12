// Runs the live-beam corpus through the same detector the app uses and scores it.
import fs from 'node:fs';
import { Bible, VerseIndex, formatRef } from '../src/shared/bible.js';
import { detectScripture } from '../src/shared/detect.js';

const load = (f) => new Bible(JSON.parse(fs.readFileSync(new URL(`../data/bible/${f}`, import.meta.url))));
export const kjv = load('kjv.json');
export const mal = load('mal.json');
const idx = {};
export const verseIndex = (lang) => (idx[lang] ||= new VerseIndex(lang === 'ml' ? mal : kjv));

/** Score one sermon. Returns {rows, tp, fn, fp, partial}. */
export function runSermon(sermon, bible) {
  const texts = [];
  let lastRef = null;
  const rows = [];
  let tp = 0, fn = 0, fp = 0, partial = 0;
  for (const [text, expected] of sermon.segs) {
    texts.push(text);
    const found = detectScripture(texts.slice(-3), { bible, lastRef, verseIndex, paraphrase: true });
    if (found.length) lastRef = found[found.length - 1].ref;
    const got = found.map((d) => formatRef(d.ref) + (d.kind === 'keyword' ? '~' : ''));
    const exp = [...expected];
    const miss = [], extra = [...got];
    for (const e0 of exp) {
      const optional = e0.startsWith('?');
      const e = e0.replace(/^\?/, '');
      const i = extra.indexOf(e);
      if (i >= 0) { extra.splice(i, 1); tp++; continue; }
      // same start verse, different range end, or found by quote instead of reference: partial
      const base = e.replace('~', '').replace(/-\d+$/, '');
      const j = extra.findIndex((g) => g.replace('~', '').replace(/-\d+$/, '') === base);
      if (j >= 0) { extra.splice(j, 1); partial++; continue; }
      if (!optional) { miss.push(e); fn++; }
    }
    fp += extra.length;
    rows.push({ text, exp, got, miss, extra });
  }
  return { rows, tp, fn, fp, partial };
}

export function report(name, sermons, bible, verbose = true) {
  let T = { tp: 0, fn: 0, fp: 0, partial: 0 };
  const lines = [];
  for (const s of sermons) {
    const r = runSermon(s, bible);
    for (const k of Object.keys(T)) T[k] += r[k];
    for (const row of r.rows) if (row.miss.length || row.extra.length) lines.push(`  ✗ [${s.name}] “${row.text.slice(0, 70)}” expected ${JSON.stringify(row.exp)} got ${JSON.stringify(row.got)}`);
  }
  if (verbose) console.log(`${name}: ${T.tp} exact, ${T.partial} partial, ${T.fn} missed, ${T.fp} false alarms\n${lines.join('\n')}`);
  return T;
}
