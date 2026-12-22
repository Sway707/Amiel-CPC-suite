// Online song search panel (used inside the Show library).
// Type a song name (English, Malayalam, or Manglish like "yeshu ente idayan") or paste a link to
// a lyrics page. The web search goes through Google (Bing / DuckDuckGo as backups) and opens the
// best lyrics pages; "Open browser" lets the operator look around and send any page to Deepam. Pick a result, check the words, and save: the song is split into verses and
// chorus and opens as slides straight away. "Paste lyrics" does the same for copied text.
import { formatLyrics, cleanLyricsText, guessTitle, titleFromText } from '../../../shared/lyricsformat.js';
import { sectionLabel } from '../../../shared/songs.js';
import { debounce } from './util.js';
import { ico } from '../icons.js';

const PROVIDERS = [['web', 'Web (Google)'], ['lrclib', 'LRCLIB'], ['wsml', 'മലയാളം Wikisource'], ['wsen', 'English Wikisource']];
const BADGE = { lrclib: 'LRCLIB', wsml: 'Wikisource മല', wsen: 'Wikisource', url: 'web page', web: 'web' };
let offSearch = null, offLyrics = null, pending = null, openEditor = null, current = null, liveRoot = null, busy = '';
let last = { query: '', results: [], errors: [] };

export function onlinePanel(ctx, hooks) {
  const { h } = ctx;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const root = h('div', { class: 'online' });
  const enabled = new Set(JSON.parse(localStorage.getItem('deepam-online') || '["web","lrclib","wsml","wsen"]'));
  if (!localStorage.getItem('deepam-online-web')) { enabled.add('web'); localStorage.setItem('deepam-online-web', '1'); localStorage.setItem('deepam-online', JSON.stringify([...enabled])); }
  const status = h('div', { class: 'dim on-status' });
  const results = h('div', { class: 'dlist' });

  const chips = h('div', { class: 'on-src' }, ...PROVIDERS.map(([id, label]) => h('label', { class: 'pill' + (enabled.has(id) ? ' on' : '') },
    h('input', { type: 'checkbox', checked: enabled.has(id), onchange: (e) => { e.target.checked ? enabled.add(id) : enabled.delete(id); e.target.parentElement.classList.toggle('on', e.target.checked); localStorage.setItem('deepam-online', JSON.stringify([...enabled])); } }), label)));

  const go = async (q = hooks.query()) => {
    q = (q || '').trim();
    if (!q) { status.textContent = 'Type a song name above and press Enter.'; return; }
    busy = /^https?:/i.test(q) ? 'Reading the page…' : enabled.has('web') ? 'Searching the web and opening the best lyrics pages… (5–15 seconds)' : 'Searching…';
    status.textContent = busy;
    results.innerHTML = '';
    let got;
    try {
      got = { query: q, ...(await ctx.api.online.search(q, [...enabled])) };
    } catch (e) { got = { query: q, results: [], errors: [e.message] }; }
    busy = '';
    last = got;
    // the library may have redrawn this panel while searching: show results in the one on screen
    (current?.isConnected() ? current : { drawResults }).drawResults();
  };

  function drawResults() {
    results.innerHTML = '';
    const { results: rs, errors } = last;
    status.textContent = last.query ? `${rs.length} result${rs.length === 1 ? '' : 's'} for “${last.query}”` : '';
    if (errors.length) status.append(rs.length ? h('div', { class: 'dim' }, 'Some sources did not answer: ', errors.map((e) => e.split(':')[0]).join(', '))
      : h('div', { class: 'on-err' }, I('alert'), ' ', errors.join(' · '), ' — check the internet connection.'));
    rs.forEach((r, i) => results.append(h('div', { class: 'drow on-res', 'data-first': i === 0 ? '' : null, onclick: () => pick(r) },
      h('div', { class: 'grow' },
        h('div', { class: 'row' }, h('b', { class: 'ml tx' }, r.title),
          r.provider === 'web' && r.text ? h('span', { class: 'badge ok', title: 'The words were found on this page' }, I('check'), ' words') : null,
          h('span', { class: 'badge', title: r.engine ? `found with ${r.engine}` : '' }, BADGE[r.provider] || r.provider)),
        h('div', { class: 'dim ml tx' }, [r.artist, r.album].filter(Boolean).join(' · ')),
        r.snippet ? h('div', { class: 'ml tx snip' }, r.snippet) : null))));
    if (last.query && !rs.length && !errors.length) results.append(h('div', { class: 'empty' }, 'Nothing found. Try fewer words, the first line of the song, Malayalam script, or paste a link to a lyrics page.'));
    if (last.query) results.append(h('div', { class: 'drow web', onclick: () => browse(last.query) }, I('globe'), h('span', { class: 'tx' }, `Look for “${last.query}” myself in the browser`)));
  }

  async function pick(r) {
    status.textContent = 'Getting the words…';
    try {
      const page = await ctx.api.online.fetch(r);
      editor({ title: page.title || r.title, author: page.author || r.artist || '', text: page.text, source: page.source || r.url || r.provider });
    } catch (e) { status.textContent = ''; status.append(h('div', { class: 'on-err' }, I('alert'), ` ${e.message}`)); }
  }

  function editor({ title = '', author = '', text = '', source = '' }) {
    root.innerHTML = '';
    const tIn = h('input', { type: 'text', class: 'ml', value: title, placeholder: 'Song title' });
    const aIn = h('input', { type: 'text', class: 'ml', value: author, placeholder: 'Author / artist (optional)' });
    const ta = h('textarea', { class: 'lyrics ml on-text', rows: 14, placeholder: 'Paste the lyrics here. Labels like Chorus, പല്ലവി, അനുപല്ലവി, ചരണം 2, or 1. 2. 3. are understood. Leave a blank line between verses.' });
    const raw = text; // the page as found, for the AI tidy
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
        h('button', { class: 'primary', onclick: () => save(false) }, I('check'), ' Save & open as slides'),
        h('button', { onclick: () => save(true) }, '+ Save & add to run sheet'),
        h('button', { class: 'ghost', title: 'Tidy the text: labels, chord lines and clutter', onclick: () => { ta.value = cleanLyricsText(ta.value); refresh(); } }, I('sparkle'), ' Tidy'),
        h('button', { class: 'ghost', title: 'Still has things that are not the song? Let the AI service from Settings → Speech & AI keep only the sung words (it does not change or translate them)', onclick: (e) => aiTidy(e.currentTarget) }, I('sparkle'), ' Tidy with AI'))));
    async function aiTidy(btn) {
      const before = ta.value;
      btn.disabled = true; btn.textContent = 'Tidying…';
      try {
        const r = await ctx.api.ai.cleanLyrics({ text: raw || before, title: tIn.value });
        if (!r.text) throw new Error('The AI found no song words in this text.');
        ta.value = cleanLyricsText(r.text);
        if (r.title && !tIn.value.trim()) tIn.value = r.title;
        refresh();
        ctx.toast('Tidied. Check the words, then save.', false, { label: 'Undo', run: () => { ta.value = before; refresh(); } });
      } catch (e) { ctx.toast(/key|provider|set up/i.test(e.message) ? 'Add an AI key in Settings → Speech & AI to use this.' : e.message, true); }
      btn.disabled = false; btn.replaceChildren(I('sparkle'), ' Tidy with AI');
    }
    refresh();
    ta.focus();
  }

  function back() { root.innerHTML = ''; build(); drawResults(); }
  async function browse(q = hooks.query()) {
    await ctx.api.online.browser(q || '');
    ctx.toast('Browser opened. Find the lyrics, select them if you like, and press “Use these lyrics in Deepam”.');
  }

  function build() {
    root.append(
      h('div', { class: 'dtools' }, h('button', { class: 'small primary', onclick: () => go() }, I('search'), ' Search online'), h('button', { class: 'small', title: 'Open a browser window to look for lyrics yourself', onclick: () => browse() }, I('globe'), ' Open browser'), h('button', { class: 'small', onclick: () => editor({}) }, I('copy'), ' Paste lyrics'), h('span', { class: 'sp' })),
      h('div', { class: 'on-help dim' }, 'Type a song name in the search box — English, മലയാളം or Manglish (e.g. “yeshu ente idayan”) — and press Enter. The web search uses Google and opens the best lyrics pages for you. Or paste a link to any lyrics page.'),
      chips, status, results);
  }
  build();
  if (last.query) drawResults();
  if (busy) status.textContent = busy;
  current = { drawResults, isConnected: () => root.isConnected && !root.querySelector('.on-edit') };
  openEditor = editor;
  liveRoot = root;
  if (pending) { const p = pending; pending = null; editor(p); }
  offLyrics ||= ctx.api.online.onLyrics((page) => {
    if (!page?.text?.trim()) { ctx.toast('No words were found on that page. Select the lyrics first, then press the button again.', true); return; }
    if (liveRoot?.isConnected && openEditor) openEditor(page);
    else { pending = page; ctx.toast('Lyrics received — open Show › Online to check and save them.'); }
  });

  offSearch?.();
  offSearch = ctx.on('online-search', (q) => { if (root.isConnected) go(q); });
  return root;
}
