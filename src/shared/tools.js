// Small tools that most presentation programs have: song-usage reports (for CCLI copy reports),
// jumping straight to a chorus or bridge, and quick alerts such as nursery calls.

// ---------------------------------------------------------------- song usage
/** Note that a song was shown on `date` (YYYY-MM-DD). One entry per song per day. */
export function addUsage(log, song, date) {
  const list = Array.isArray(log) ? log : [];
  if (!song?.id || !date) return list;
  if (list.some((u) => u.songId === song.id && u.date === date)) return list;
  return [...list, { date, songId: song.id, title: song.title || '', author: song.author || '', ccli: song.ccli || '', copyright: song.copyright || '' }];
}

/** Songs used between two dates (inclusive), most used first. */
export function usageReport(log, from = '', to = '') {
  const rows = new Map();
  for (const u of log || []) {
    if ((from && u.date < from) || (to && u.date > to)) continue;
    const r = rows.get(u.songId) || { songId: u.songId, title: u.title, author: u.author, ccli: u.ccli, copyright: u.copyright, count: 0, dates: [] };
    r.count++; r.dates.push(u.date);
    Object.assign(r, { title: u.title || r.title, author: u.author || r.author, ccli: u.ccli || r.ccli, copyright: u.copyright || r.copyright });
    rows.set(u.songId, r);
  }
  return [...rows.values()].map((r) => ({ ...r, dates: r.dates.sort() }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

const csvCell = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function usageCsv(rows) {
  const head = ['Title', 'Author', 'CCLI song number', 'Copyright', 'Times used', 'Dates'];
  return [head, ...rows.map((r) => [r.title, r.author, r.ccli, r.copyright, r.count, r.dates.join(' ')])]
    .map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- jump to a part of the song
/** Keys that jump to a part of the song on screen, as in most worship programs. */
export const SECTION_KEYS = { c: 'c', v: 'v', p: 'p', B: 'b', t: 't', e: 'e', i: 'i' };
export const SECTION_KEY_HELP = [['C', 'chorus'], ['V', 'next verse'], ['P', 'pre-chorus'], ['Shift B', 'bridge'], ['T', 'tag'], ['E', 'ending'], ['I', 'intro']];

/**
 * Index of the first line of the next part of `type` after `from`, wrapping round to the top.
 * Items carry `slide: { type, orderIndex }` (from songSlides); a part starts where orderIndex changes.
 */
export function findSection(items, from, type) {
  const n = items?.length || 0;
  if (!n) return -1;
  const starts = [];
  for (let i = 0; i < n; i++) {
    const s = items[i]?.slide, before = items[i - 1]?.slide;
    // a part starts where the next section in the song's order begins (a long verse can span several slides)
    const part = (x) => (x?.orderIndex ?? x?.sectionId ?? x?.label);
    if (s?.type === type && (i === 0 || part(before) !== part(s))) starts.push(i);
  }
  if (!starts.length) return -1;
  // the part we are in now does not count, so pressing C in the chorus goes to the next chorus
  return starts.find((i) => i > from) ?? starts[0];
}

// ---------------------------------------------------------------- quick alerts
export const ALERT_PRESETS = [
  { id: 'nursery', label: 'Nursery', needs: 'Child number', en: 'Parent of child no. {n}, please come to the nursery', ml: 'കുട്ടി നമ്പർ {n} ന്റെ മാതാപിതാക്കൾ ദയവായി നഴ്സറിയിലേക്ക് വരിക' },
  { id: 'car', label: 'Vehicle', needs: 'Number plate', en: 'Vehicle {n}, please move your car', ml: 'വാഹനം {n} ദയവായി മാറ്റി ഇടുക' },
  { id: 'call', label: 'Person needed', needs: 'Name', en: '{n}, please come to the front', ml: '{n}, ദയവായി മുന്നിലേക്ക് വരിക' },
  { id: 'silence', label: 'Phones', needs: '', en: 'Please put your phones on silent', ml: 'ദയവായി ഫോണുകൾ സൈലന്റ് ആക്കുക' },
  { id: 'custom', label: 'Your own words', needs: '', en: '', ml: '' },
];

export function alertText(preset, value = '', lang = 'en') {
  const p = ALERT_PRESETS.find((x) => x.id === preset) || ALERT_PRESETS.at(-1);
  if (p.id === 'custom') return String(value || '').trim();
  const t = (lang === 'ml' ? p.ml : p.en) || p.en;
  return t.replace('{n}', String(value || '').trim() || '—');
}

/** The overlay that shows an alert on the audience screens. */
export function alertOverlay(alert) {
  if (!alert?.text) return null;
  const top = alert.position === 'top';
  if (alert.scroll) return { id: '__alert', type: 'ticker', text: alert.text, position: top ? 'top' : 'bottom', bg: alert.bg || '#b3261e', color: '#fff', size: 48, speed: 1.2 };
  return { id: '__alert', type: 'text', style: 'bar', text: alert.text, position: top ? 'top' : 'bottom', w: 100, margin: 0, bg: alert.bg || '#b3261e', color: '#fff', size: 52, align: 'center', anim: 'rise' };
}
