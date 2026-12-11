// Online song search panel (used inside the Show library).
// Type a song name (English, Malayalam, or Manglish like "yeshu ente idayan") or paste a link to
// a lyrics page. Pick a result, check the words, and save: the song is split into verses and
// chorus and opens as slides straight away. "Paste lyrics" does the same for copied text.
import { formatLyrics, cleanLyricsText, guessTitle, titleFromText } from '../../../shared/lyricsformat.js';
import { sectionLabel } from '../../../shared/songs.js';
import { debounce } from './util.js';

const PROVIDERS = [['lrclib', 'Song lyrics (LRCLIB)'], ['wsml', 'മലയാളം Wikisource'], ['wsen', 'English Wikisource']];
let offSearch = null;
let last = { query: '', results: [], errors: [] };

export function onlinePanel(ctx, hooks) {
  const { h } = ctx;
  const root = h('div', { class: 'online' });
  const enabled = new Set(JSON.parse(localStorage.getItem('deepam-online') || '["lrclib","wsml","wsen"]'));
  const status = h('div', { class: 'dim on-status' });
  const results = h('div', { class: 'dlist' });

  const chips = h('div', { class: 'on-src' }, ...PROVIDERS.map(([id, label]) => h('label', { class: 'pill' + (enabled.has(id) ? ' on' : '') },
    h('input', { type: 'checkbox', checked: enabled.has(id), onchange: (e) => { e.target.checked ? enabled.add(id) : enabled.delete(id); e.target.parentElement.classList.toggle('on', e.target.checked); localStorage.setItem('deepam-online', JSON.stringify([...enabled])); } }), label)));

  const go = async (q = hooks.query()) => {
    q = (q || '').trim();
    if (!q) { status.textContent = 'Type a song name above and press Enter.'; return; }
    status.textContent = /^https?:/i.test(q) ? 'Reading the page…' : 'Searching…';
    results.innerHTML = '';
    try {
      last = { query: q, ...(await ctx.api.online.search(q, [...enabled])) };
    } catch (e) { last = { query: q, results: [], errors: [e.message] }; }
    drawResults();
  };

  function drawResults() {
    results.innerHTML = '';
    const { results: rs, errors } = last;
    status.textContent = last.query ? `${rs.length} result${rs.length === 1 ? '' : 's'} for “${last.query}”` : '';
    if (errors.length) status.append(h('div', { class: 'on-err' }, '⚠ ', errors.join(' · '), ' — check the internet connection.'));
    rs.forEach((r, i) => results.append(h('div', { class: 'drow on-res', 'data-first': i === 0 ? '' : null, onclick: () => pick(r) },
      h('div', { class: 'grow' },
        h('div', { class: 'row' }, h('b', { class: 'ml tx' }, r.title), h('span', { class: 'badge' }, { lrclib: 'LRCLIB', wsml: 'Wikisource മല', wsen: 'Wikisource', url: 'web page' }[r.provider] || r.provider)),
        h('div', { class: 'dim ml tx' }, [r.artist, r.album].filter(Boolean).join(' · ')),
        r.snippet ? h('div', { class: 'ml tx snip' }, r.snippet) : null))));
    if (last.query && !rs.length && !errors.length) results.append(h('div', { class: 'empty' }, 'Nothing found. Try fewer words, the first line of the song, Malayalam script, or paste a link to a lyrics page.'));
  }

  async function pick(r) {
    status.textContent = 'Getting the words…';
    try {
      const page = await ctx.api.online.fetch(r);
      editor({ title: page.title || r.title, author: page.author || r.artist || '', text: page.text, source: page.source || r.url || r.provider });
    } catch (e) { status.textContent = ''; status.append(h('div', { class: 'on-err' }, `⚠ ${e.message}`)); }
  }

  function editor({ title = '', author = '', text = '', source = '' }) {
    root.innerHTML = '';
    const tIn = h('input', { type: 'text', class: 'ml', value: title, placeholder: 'Song title' });
    const aIn = h('input', { type: 'text', class: 'ml', value: author, placeholder: 'Author / artist (optional)' });
    const ta = h('textarea', { class: 'lyrics ml on-text', rows: 14, placeholder: 'Paste the lyrics here. Labels like Chorus, പല്ലവി, അനുപല്ലവി, ചരണം 2, or 1. 2. 3. are understood. Leave a blank line between verses.' });
    if (!title && text) tIn.value = titleFromText(text);
    ta.value = text ? cleanLyricsText(text) : '';
    const preview = h('div', { class: 'on-prev' });
    const lang = ctx.settings.uiLang === 'ml' ? 'ml' : 'en';
    const refresh = () => {
      const f = formatLyrics(ta.value);
      preview.innerHTML = '';
      if (!f.sections.length) { preview.append(h('span', { class: 'dim' }, 'No words yet.')); return; }
      const byId = Object.fromEntries(f.sections.map((s) => [s.id, s]));
      preview.append(h('span', { class: 'dim' }, `${f.sections.length} parts · plays as: `), ...f.order.map((id) => h('span', { class: 'tag sec-' + (byId[id]?.type || 'o') }, sectionLabel(byId[id] || { type: 'o' }, lang))));
      if (!tIn.value.trim()) { const t = titleFromText(ta.value); if (t) tIn.value = t; else tIn.placeholder = guessTitle(f.sections); }
    };
    ta.addEventListener('input', debounce(refresh, 250));
    ta.addEventListener('paste', () => setTimeout(() => { const t = titleFromText(ta.value); if (t && !tIn.value.trim()) tIn.value = t; ta.value = cleanLyricsText(ta.value); refresh(); }, 0));
    const save = async (addToRun) => {
      const f = formatLyrics(ta.value);
      if (!f.sections.length) { ctx.toast('There are no words to save.', true); return; }
      const t = tIn.value.trim() || guessTitle(f.sections);
      const dupe = ctx.songs.find((s) => s.title.trim().toLowerCase() === t.toLowerCase());
      if (dupe && !confirm(`You already have a song called “${dupe.title}”. Save another copy?`)) return;
      const song = await ctx.api.songs.save({ title: t, author: aIn.value.trim(), sections: f.sections, order: f.order, source: source ? `online:${source}` : 'pasted' });
      await ctx.refreshSongs();
      ctx.toast(`Saved “${song.title}” to your songs`);
      if (addToRun) await hooks.addToProject(song);
      hooks.opened(song);
      back();
    };
    root.append(h('div', { class: 'on-edit' },
      h('div', { class: 'row' }, h('button', { class: 'small ghost', onclick: back }, '← Results'), h('span', { class: 'sp' }), source && /^https?:/.test(source) ? h('a', { class: 'dim small-link', href: source, target: '_blank', title: source }, 'source ↗') : null),
      h('label', {}, 'Title'), tIn, h('label', {}, 'Author'), aIn,
      h('label', {}, 'Words — check them before saving (song lyrics are usually copyrighted; make sure your church has a licence such as CCLI)'), ta,
      preview,
      h('div', { class: 'row wrap', style: { marginTop: '8px' } },
        h('button', { class: 'primary', onclick: () => save(false) }, '✓ Save & open as slides'),
        h('button', { onclick: () => save(true) }, '+ Save & add to run sheet'),
        h('button', { class: 'ghost', title: 'Tidy the text: labels, chord lines and clutter', onclick: () => { ta.value = cleanLyricsText(ta.value); refresh(); } }, '✨ Tidy'))));
    refresh();
    ta.focus();
  }

  function back() { root.innerHTML = ''; build(); drawResults(); }

  function build() {
    root.append(
      h('div', { class: 'dtools' }, h('button', { class: 'small primary', onclick: () => go() }, '🔍 Search online'), h('button', { class: 'small', onclick: () => editor({}) }, '📋 Paste lyrics'), h('span', { class: 'sp' })),
      h('div', { class: 'on-help dim' }, 'Type a song name in the search box — English, മലയാളം or Manglish (e.g. “yeshu ente idayan”) — and press Enter. Or paste a link to any lyrics page.'),
      chips, status, results);
  }
  build();
  if (last.query) drawResults();

  offSearch?.();
  offSearch = ctx.on('online-search', (q) => { if (root.isConnected) go(q); });
  return root;
}
