// Songs: library with Manglish/Malayalam search, editor, import from other worship apps, live follow.
import { searchSongs, parseLyrics, lyricsToText, defaultOrder, newSong, sectionLabel } from '../../../shared/songs.js';
import { attachManglish, thumbGrid, debounce } from './util.js';

export const id = 'songs';
export const icon = '🎵';

let ctx, h, t, offs = [];
let selected = null, query = '', dirty = false;
let keys = new Map();

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t; keys = ctx.songKeys || keys;
  const search = h('input', { type: 'search', class: 'ml', placeholder: `${t('search')}: yeshuve · യേശുവേ · amazing grace · CCLI #`, value: query });
  const count = h('span', { class: 'muted', style: { fontSize: '12px' } });
  const list = h('div', { class: 'list scroll' });
  const editor = h('div', { class: 'scroll' });
  const prog = h('div', { class: 'imp-prog', hidden: true }, h('div', { class: 'bar' }, h('i')), h('span', { class: 'txt' }));
  offs.push(ctx.api.songs.onImportProgress((p) => {
    prog.hidden = p.done >= p.total;
    prog.querySelector('i').style.width = `${p.total ? Math.round((p.done / p.total) * 100) : 0}%`;
    prog.querySelector('.txt').textContent = `${p.done}/${p.total} files · ${p.added} songs`;
    prog.title = p.file;
  }));

  el.append(
    h('div', { class: 'view-head' }, h('h2', {}, t('songs')), h('span', { class: 'sp' }),
      h('button', { onclick: newOne }, '+ ' + t('newSong')),
      prog,
      h('button', { onclick: doImport, title: 'EasyWorship, ProPresenter, OpenLP (songs & services), OpenLyrics, OpenSong, SongBeamer, Quelea, VideoPsalm, FreeShow, SongSelect, ChordPro, Excel/CSV, Word, PowerPoint, RTF, text, or a .zip of any of these' }, '⤓ ' + t('import')),
      h('button', { onclick: async () => report(await ctx.api.songs.importFolder()), title: 'Import every song file in a folder and all its subfolders — for moving a whole library' }, '📁 Import folder'),
      h('button', { onclick: async () => { const p = await ctx.api.songs.export(); if (p) ctx.toast(`Saved ${p}`); } }, t('export'))),
    h('div', { class: 'view-body' },
      h('div', { class: 'pane', style: { width: '320px', flex: 'none' } }, h('div', { class: 'pane-head' }, search), h('div', { class: 'pane-head', style: { minHeight: '28px', padding: '4px 12px' } }, count), list),
      h('div', { class: 'pane', style: { flex: '1' } }, editor)),
  );

  // drag & drop import
  el.addEventListener('dragover', (e) => e.preventDefault());
  el.addEventListener('drop', async (e) => {
    e.preventDefault();
    const paths = [...e.dataTransfer.files].map((f) => ctx.api.pathForFile(f)).filter(Boolean);
    if (paths.length) report(await ctx.api.songs.importPaths(paths));
  });

  const drawList = () => {
    const res = searchSongs(ctx.songs, query, keys, 500);
    count.textContent = `${res.length} of ${ctx.songs.length} songs`;
    list.innerHTML = '';
    if (!ctx.songs.length) list.append(h('div', { class: 'empty' }, 'No songs yet. Import your library or add a new song.'));
    for (const s of res) {
      const first = s.sections?.[0]?.lines?.[0] || '';
      list.append(h('div', { class: 'it' + (selected?.id === s.id ? ' sel' : ''), onclick: () => select(s), ondblclick: () => present(s) },
        h('div', { class: 'grow' }, h('div', { class: 't1 ml' }, s.title), h('div', { class: 't2 ml' }, first)),
        s.language === 'ml' ? h('span', { class: 'badge ml' }, 'മല') : s.language === 'mixed' ? h('span', { class: 'badge ml' }, 'മല+En') : null));
    }
  };
  search.addEventListener('input', debounce(() => { query = search.value; drawList(); }, 120));
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const s = searchSongs(ctx.songs, query, keys, 1)[0]; if (s) { select(s); present(s, e.shiftKey); } } });

  openSong = (sid) => { const x = ctx.songs.find((y) => y.id === sid); if (x) select(x); };
  function select(s) {
    if (dirty && !confirm('Discard unsaved changes?')) return;
    selected = s; dirty = false;
    drawList(); drawEditor();
  }

  function present(s, previewOnly = false) {
    const l = ctx.songItems(s);
    if (!l.items.length) return;
    if (previewOnly) ctx.setPreview(l.items[0], l); else ctx.goLive(l.items[0], l);
  }

  async function newOne() {
    if (dirty && !confirm('Discard unsaved changes?')) return;
    selected = newSong({ title: 'New song', lyrics: 'Verse 1\n\n\nChorus\n' });
    selected._new = true; dirty = false;
    drawEditor();
    editor.querySelector('input')?.select();
  }

  async function doImport() { report(await ctx.api.songs.import()); }
  async function report(r) {
    if (!r) return;
    await ctx.refreshSongs(); drawList();
    ctx.toast(`Imported ${r.added} song${r.added === 1 ? '' : 's'}${r.files > 1 ? ` from ${r.files} files` : ''}${r.skipped ? `, ${r.skipped} duplicates skipped` : ''}`);
    if (r.warnings?.length) setTimeout(() => ctx.toast(r.warnings.slice(0, 3).join(' · '), true), 2700);
  }

  function drawEditor() {
    editor.innerHTML = '';
    if (!selected) { editor.append(h('div', { class: 'empty' }, 'Select a song, or press “New song”. Tip: type Manglish in search (e.g. “ente yeshu”) to find Malayalam songs.')); return; }
    const s = selected;
    const lang = ctx.settings.uiLang;
    const f = {
      title: h('input', { type: 'text', class: 'ml', value: s.title }),
      author: h('input', { type: 'text', class: 'ml', value: s.author }),
      ccli: h('input', { type: 'text', value: s.ccli || '' }),
      key: h('input', { type: 'text', value: s.key || '' }),
      copyright: h('input', { type: 'text', value: s.copyright || '' }),
      lyrics: h('textarea', { class: 'lyrics', rows: 16, value: lyricsToText(s, s.language === 'ml' ? 'ml' : 'en') }),
      order: h('input', { type: 'text', value: (s.order || []).join(' ') }),
      per: h('select', {}, ...[0, 1, 2, 3, 4, 6, 8].map((n) => h('option', { value: n }, n ? `${n} lines per slide` : 'Auto lines per slide'))),
    };
    f.per.value = s.linesPerSlide || 0;
    const mang = h('input', { type: 'checkbox', checked: localStorage.getItem('deepam-manglish') === '1', onchange: () => localStorage.setItem('deepam-manglish', mang.checked ? '1' : '0') });
    attachManglish(f.lyrics, () => mang.checked);
    attachManglish(f.title, () => mang.checked);
    const sectionsInfo = h('div', { class: 'muted', style: { fontSize: '12px' } });
    const thumbs = h('div');

    const collect = () => {
      const sections = parseLyrics(f.lyrics.value);
      let order = f.order.value.trim().toLowerCase().split(/[\s,]+/).filter((id) => sections.some((x) => x.id === id));
      if (!order.length) order = defaultOrder(sections);
      return { ...s, title: f.title.value.trim() || 'Untitled', author: f.author.value, ccli: f.ccli.value.trim(), key: f.key.value, copyright: f.copyright.value, sections, order, linesPerSlide: +f.per.value };
    };
    const refresh = () => {
      const tmp = newSong(collect());
      sectionsInfo.textContent = `Sections: ${tmp.sections.map((x) => `${x.id} = ${sectionLabel(x, lang)}`).join(' · ')}   |   Order: ${tmp.order.join(' ')}`;
      const l = ctx.songItems(tmp);
      thumbs.innerHTML = '';
      thumbs.append(thumbGrid(ctx, l.items, {
        captions: (it) => it.slide.label,
        live: ctx.live.list?.source?.id === s.id ? ctx.live.list.index : -1,
        onClick: (it) => ctx.setPreview(it, l),
        onDbl: (it) => ctx.goLive(it, l),
      }));
    };
    const markDirty = debounce(() => { dirty = true; refresh(); }, 350);
    Object.values(f).forEach((x) => x.addEventListener('input', markDirty));
    f.per.addEventListener('change', markDirty);

    const save = async () => {
      const data = collect();
      delete data._new;
      selected = await ctx.api.songs.save(data);
      dirty = false;
      await ctx.refreshSongs(); drawList();
      ctx.toast('Saved');
    };
    const del = async () => {
      if (s._new) { selected = null; drawEditor(); return; }
      if (!confirm(`Delete “${s.title}”?`)) return;
      const copy = structuredClone(s);
      await ctx.api.songs.delete(s.id);
      selected = null; dirty = false;
      await ctx.refreshSongs(); drawList(); drawEditor();
      ctx.undoable(copy.title, async () => { await ctx.api.songs.save(copy); await ctx.refreshSongs(); drawList(); });
    };
    const translate = async (btn) => {
      const data = collect();
      const to = data.language === 'en' ? 'ml' : 'en';
      btn.disabled = true; btn.textContent = 'Translating…';
      try {
        // one request for the whole song (not one per section): the instructions are sent once
        const all = await ctx.api.ai.translate({ lines: data.sections.flatMap((sec) => sec.lines), to });
        const tr = {};
        let i = 0;
        for (const sec of data.sections) { tr[sec.id] = all.slice(i, i + sec.lines.length); i += sec.lines.length; }
        selected = { ...data, translation: tr };
        dirty = true;
        drawEditor();
        ctx.toast('Translation added under each line. Save to keep it.');
      } catch (e) { ctx.toast(e.message, true); btn.disabled = false; btn.textContent = 'AI translate'; }
    };

    editor.append(h('div', { class: 'pad' },
      h('div', { class: 'row' },
        h('button', { class: 'primary', onclick: () => present(collect()) }, '▶ ' + t('present')),
        h('button', { onclick: () => present(collect(), true) }, t('preview')),
        h('button', { onclick: save }, '💾 ' + t('save')),
        h('span', { class: 'sp' }),
        h('label', { class: 'inline', title: 'Type Malayalam using English letters (Mozhi): “ente yeshu” → എന്റെ യേശു' }, mang, t('manglish')),
        h('button', { onclick: (e) => translate(e.currentTarget), title: 'Adds an English (or Malayalam) line under each lyric line, using the AI service set up in Settings → AI' }, 'AI translate'),
        selected.translation ? h('button', { onclick: () => { selected = { ...collect(), translation: null }; dirty = true; drawEditor(); } }, 'Remove translation') : null,
        h('button', { class: 'danger', onclick: del }, t('delete'))),
      h('div', { class: 'split' }, h('div', {}, h('label', {}, t('title')), f.title), h('div', {}, h('label', {}, t('author')), f.author)),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', {}, 'CCLI #'), f.ccli), h('div', { class: 'grow' }, h('label', {}, 'Key'), f.key), h('div', { style: { flex: '2' } }, h('label', {}, 'Copyright'), f.copyright)),
      h('label', {}, `${t('lyrics')} — label sections with Verse 1 / Chorus / Bridge, or ചരണം 1 / പല്ലവി / അനുപല്ലവി; separate with blank lines`),
      f.lyrics,
      h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', {}, `${t('order')} (e.g. v1 c v2 c b c — leave empty for automatic)`), f.order), h('div', { style: { width: '200px' } }, h('label', {}, 'Slides'), f.per)),
      h('div', { style: { marginTop: '6px' } }, sectionsInfo),
    ), thumbs);
    refresh();
  }

  offs.push(ctx.on('songs', () => { drawList(); }), ctx.on('live', () => { if (selected && ctx.live.list?.source?.id === selected.id) drawEditorThumbsOnly(); }));
  function drawEditorThumbsOnly() { editor.querySelectorAll('.thumb').forEach((th, i) => th.classList.toggle('live', i === ctx.live.list.index)); }
  drawList();
  drawEditor();
}

let openSong = null;
export function unmount() { offs.forEach((f) => f()); offs = []; }
export function onShow(arg) { if (typeof arg === 'string' && openSong) setTimeout(() => openSong(arg), 0); }
