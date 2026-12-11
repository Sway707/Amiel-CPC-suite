// Offline "notes -> slides" generator. Works without internet or AI:
//   # Heading            -> title slide
//   ## Point             -> point slide (following bullets attach to it)
//   - bullet / * bullet  -> bullets (max 4 per slide, overflow continues on a new slide)
//   > quote              -> quote slide
//   any scripture reference (English or Malayalam) on its own line -> verse slide(s)
//   plain paragraphs     -> text slides (long ones are split)
import { findReferences } from './bible.js';
import { uid } from './songs.js';

const MAX_BULLETS = 4;
const MAX_TEXT = 180;

export function generateSlides(notes, { bible } = {}) {
  const slides = [];
  const lines = (notes || '').replace(/\r\n?/g, '\n').split('\n');
  let point = null;
  let para = [];
  const flushPara = () => {
    const text = para.join(' ').trim();
    para = [];
    if (!text) return;
    for (const chunk of splitText(text, MAX_TEXT)) slides.push({ id: uid('sl'), type: 'text', body: chunk });
  };
  const flushPoint = () => {
    if (point) {
      if (!point.items.length) slides.push({ id: uid('sl'), type: 'title', title: point.title, subtitle: '' });
      for (let i = 0; i < point.items.length; i += MAX_BULLETS) {
        slides.push({ id: uid('sl'), type: 'bullets', title: point.title, items: point.items.slice(i, i + MAX_BULLETS) });
      }
    }
    point = null;
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); continue; }
    let m;
    if ((m = line.match(/^#\s+(.*)$/))) {
      flushPara(); flushPoint();
      slides.push({ id: uid('sl'), type: 'title', title: m[1], subtitle: '' });
      continue;
    }
    if ((m = line.match(/^#{2,}\s+(.*)$/)) || (m = line.match(/^(?:\d+[.)]|[IVX]+\.)\s+(.*)$/))) {
      flushPara(); flushPoint();
      point = { title: m[1], items: [] };
      continue;
    }
    if ((m = line.match(/^[-*•]\s+(.*)$/))) {
      flushPara();
      if (!point) point = { title: '', items: [] };
      point.items.push(m[1]);
      continue;
    }
    if ((m = line.match(/^>\s*(.*)$/))) {
      flushPara(); flushPoint();
      const q = m[1].match(/^(.*?)(?:\s+[—–-]\s+(.+))?$/);
      slides.push({ id: uid('sl'), type: 'quote', body: q[1], attribution: q[2] || '' });
      continue;
    }
    const refs = findReferences(line, { bible });
    // a line that is (mostly) just a reference becomes a scripture slide
    if (refs.length && refs.reduce((n, r) => n + (r.end - r.start), 0) >= line.replace(/[\s.,;:()-]/g, '').length * 0.6) {
      flushPara(); flushPoint();
      for (const r of refs) slides.push({ id: uid('sl'), type: 'verse', ref: { book: r.book, chapter: r.chapter, verse: r.verse || 1, verseEnd: r.verseEnd || null } });
      continue;
    }
    para.push(line);
  }
  flushPara();
  flushPoint();
  return slides;
}

export function splitText(text, max) {
  if (text.length <= max) return [text];
  const sentences = text.match(/[^.!?।]+[.!?।]+["”’]?\s*|[^.!?।]+$/g) || [text];
  const out = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + s).length > max && cur) { out.push(cur.trim()); cur = ''; }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
