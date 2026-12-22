// "Jump back in": the songs and Bible readings shown most recently, kept on this computer so an
// operator can return to one in a click (after a break, a mistake, or a restart) without searching.
export const RECENT_MAX = 8;

const refText = (ref) => {
  const r = { book: ref.book, chapter: ref.chapter, verse: ref.verse || null, verseEnd: ref.verseEnd || null };
  return JSON.stringify(r);
};

/** Add one entry to the front of the list, move it up if it was already there, and keep the newest few. */
export function addRecent(list, item, max = RECENT_MAX) {
  if (!item || !item.key || !item.it) return list || [];
  return [item, ...(list || []).filter((x) => x && x.key !== item.key)].slice(0, Math.max(1, max));
}

/** Keep only well-formed entries, one per key, newest first (safe against old or broken saved data). */
export function cleanRecent(list, max = RECENT_MAX) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const x of list) {
    if (!x || typeof x.key !== 'string' || !x.it || typeof x.it !== 'object' || seen.has(x.key)) continue;
    if (!['song', 'scripture', 'verseset', 'presentation', 'text'].includes(x.it.type)) continue;
    seen.add(x.key);
    out.push({ key: x.key, title: String(x.title || ''), sub: String(x.sub || ''), kind: String(x.kind || 'item'), it: x.it });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Turn what is on screen into an entry the Show screen can open again.
 * Songs and Bible readings come back; loose text, media and overlays have no stable source, so they are skipped.
 */
export function recentFromItem(item, song = null) {
  if (!item) return null;
  const sc = item.kind === 'scripture' ? item.content : item.kind === 'slide' ? item.content?.resolved : null;
  const ref = item.kind === 'scripture' ? item.ref : item.kind === 'slide' && sc ? item.content.ref : null;
  if (sc && ref && ref.book != null && ref.chapter != null) {
    const clean = { book: ref.book, chapter: ref.chapter, verse: ref.verse || null, verseEnd: ref.verseEnd || null };
    const j = refText(clean);
    return { key: `ref:${j}`, title: sc.ref || item.label || '', sub: sc.refAlt || '', kind: 'scripture', it: { id: `ref:${j}`, type: 'scripture', ref: clean } };
  }
  if (item.kind === 'song' && song && song.id) {
    return { key: `song:${song.id}`, title: song.title || 'Song', sub: song.author || '', kind: 'song', it: { id: `song:${song.id}`, type: 'song', songId: song.id } };
  }
  return null;
}
