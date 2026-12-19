// Verse lists (set lists for the sermon): a named list of Bible references the operator can
// jump through with Previous / Next, or pick from directly, while preaching.
import { uid } from './songs.js';
import { refKey, BOOKS } from './bible.js';

/** Keep only real reference fields, so a saved list stays small and safe. */
export function cleanRef(ref) {
  if (!ref) return null;
  const book = Number(ref.book);
  if (!Number.isInteger(book) || book < 0 || book >= BOOKS.length) return null;
  const chapter = Math.max(1, Math.trunc(Number(ref.chapter) || 1));
  const verse = ref.verse ? Math.max(1, Math.trunc(Number(ref.verse))) : null;
  const verseEnd = ref.verseEnd && (!verse || +ref.verseEnd >= verse) ? Math.max(1, Math.trunc(Number(ref.verseEnd))) : null;
  return { book, chapter, verse, verseEnd: verseEnd && verseEnd !== verse ? verseEnd : null };
}

export function newVerseSet({ name = 'Sermon verses', notes = '', refs = [] } = {}) {
  const now = Date.now();
  const set = { id: uid('vs'), name: String(name || 'Sermon verses').slice(0, 120), notes: String(notes || '').slice(0, 500), items: [], created: now, updated: now };
  for (const ref of refs) set.items.push({ id: uid('vi'), ref });
  return set.items.reduce((s, it) => addVerse(s, it.ref), set);
}

const keyOf = (ref) => {
  const c = cleanRef(ref);
  return c ? refKey(c) : '';
};

/** The references of a set, ready for scriptureItem / scriptureList. */
export function refsOf(set) {
  return (set?.items || []).map((it) => cleanRef(it?.ref)).filter(Boolean);
}

/** Add a reference at the end of the list. A reference already in the list is not added twice. */
export function addVerse(set, ref) {
  const c = cleanRef(ref);
  if (!c) return set;
  const key = keyOf(c);
  if ((set.items || []).some((it) => keyOf(it.ref) === key)) return set;
  return { ...set, items: [...(set.items || []), { id: uid('vi'), ref: c }], updated: Date.now() };
}

export function removeVerse(set, itemId) {
  return { ...set, items: (set.items || []).filter((it) => it.id !== itemId), updated: Date.now() };
}

/** Move an item up (-1) or down (+1). */
export function moveVerse(set, itemId, delta) {
  const items = [...(set.items || [])];
  const i = items.findIndex((it) => it.id === itemId);
  const j = i + (delta < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= items.length) return set;
  [items[i], items[j]] = [items[j], items[i]];
  return { ...set, items, updated: Date.now() };
}

/**
 * Turn a verse set into a list the show engine can run: one item per reference, in list order.
 * Previous / Next then move through the sermon's verses.
 */
export function verseSetItems(set, makeItem) {
  const items = (set?.items || []).map((it) => makeItem(cleanRef(it.ref))).filter(Boolean);
  return { items, index: 0, source: { type: 'verseset', id: set?.id || '', title: set?.name || 'Verse list' } };
}

export function verseSetLabel(set) {
  const n = set?.items?.length || 0;
  return `${set?.name || 'Verse list'} · ${n} verse${n === 1 ? '' : 's'}`;
}
