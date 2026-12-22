// Songs: library with Manglish/Malayalam search, editor, import from other worship apps, live follow.
import { searchSongs, parseLyrics, lyricsToText, defaultOrder, newSong, sectionLabel, importedSongGroups } from '../../../shared/songs.js';
import { attachManglish, thumbGrid, debounce } from './util.js';
import { ico } from '../icons.js';

export const id = 'songs';
export const icon = '🎵';

let ctx, h, t, offs = [];
let selected = null, query = '', dirty = false, hymnTotal = 0;
let keys = new Map();

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t; keys = ctx.songKeys || keys;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const search = h('input', { type: 'search', class: 'ml', placeholder: `${t('search')}: yeshuve · യേശുവേ · amazing grace · song no. · CCLI #`, value: query });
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
      h('button', { class: 'primary', onclick: newOne }, I('plus'), t('newSong')),
      prog,
      h('button', { onclick: doImport, title: 'EasyWorship, ProPresenter, OpenLP (songs & services), OpenLyrics, OpenSong, SongBeamer, Quelea, VideoPsalm, FreeShow, SongSelect, ChordPro, Excel/CSV, Word, PowerPoint, RTF, text, or a .zip of any of these' }, I('download'), t('import')),
      h('button', { onclick: async () => report(await ctx.api.songs.importFolder()), title: 'Import every song file in a folder and all its subfolders — for moving a whole library' }, I('folder'), 'Folder'),
      h('button', { onclick: importVerseView, title: 'Finds VerseVIEW’s song database on this computer (old or new VerseVIEW) and brings in every song, with its second-language lines. Shift-click to pick the file yourself: song › songs.db or default.db, or an exported songs .xml.' }, I('download'), 'VerseVIEW'),
      h('button', { onclick: () => ctx.usageDialog(), title: 'Which songs were shown and how often, for your CCLI copy report' }, I('list'), 'Usage'),
      h('button', { onclick: () => addMany(), title: 'Paste a list of song names: each one is found in the hymn library or on the internet and added' }, I('plus'), 'Add many'),
      h('button', { onclick: () => removeImported(), title: 'Remove all songs that came from an import (for example VerseVIEW, another song program, or an online search). Your own songs and the built-in hymns stay.' }, I('trash'), 'Imported…'),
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
    if (!ctx.songs.length) list.append(h('div', { class: 'empty' }, 'No songs of your own yet. Import your library (VerseVIEW too), add a new song, or search the built-in hymns.'));
    for (const s of res) {
      const first = s.sections?.[0]?.lines?.[0] || '';
      list.append(h('div', { class: 'it' + (selected?.id === s.id ? ' sel' : ''), onclick: () => select(s), ondblclick: () => present(s) },
        s.number ? h('span', { class: 'song-no', title: 'Song number (search by typing it)' }, s.number) : null,
        h('div', { class: 'grow' }, h('div', { class: 't1 ml' }, s.title), h('div', { class: 't2 ml' }, first)),
        s.language === 'ml' ? h('span', { class: 'badge ml' }, 'മല') : s.language === 'mixed' ? h('span', { class: 'badge ml' }, 'മല+En') : null));
    }
    drawHymns();
  };
  // the built-in hymn library answers every search too (below your own songs)
  let hymnSeq = 0;
  const hymnBox = h('div');
  const drawHymns = async () => {
    const seq = ++hymnSeq;
    const q = query.trim();
    if (!hymnTotal) hymnTotal = await ctx.api.hymns.count().catch(() => 0);
    if (!hymnTotal) { hymnBox.remove(); return; }
    const res = q.length >= 3 ? await ctx.api.hymns.search(q, 60) : [];
    if (seq !== hymnSeq) return;
    hymnBox.innerHTML = '';
    hymnBox.append(h('div', { class: 'hymn-head' }, q.length >= 3 ? `Hymn library · ${res.length === 60 ? 'best 60' : res.length} of ${hymnTotal.toLocaleString()}` : `Hymn library · ${hymnTotal.toLocaleString()} classic hymns are built in — type 3 letters to search them`));
    for (const x of res) {
      hymnBox.append(h('div', { class: 'it' + (selected?.id === `hymn_${x.i}` ? ' sel' : ''), onclick: () => openHymn(x.i), ondblclick: async () => present(await ctx.api.hymns.get(x.i)) },
        h('div', { class: 'grow' }, h('div', { class: 't1' }, x.title), h('div', { class: 't2' }, x.first.toLowerCase().startsWith(x.title.toLowerCase().slice(0, 12)) ? (x.author || '') : x.first)),
        h('span', { class: 'badge', title: [x.author, x.year].filter(Boolean).join(' · ') }, 'Hymn')));
    }
    list.append(hymnBox);
  };
  async function openHymn(i) {
    const song = await ctx.api.hymns.get(i);
    if (!song) return;
    if (dirty && !confirm('Discard unsaved changes?')) return;
    selected = { ...song, _new: true, _hymn: true }; dirty = false;
    drawList(); drawEditor();
  }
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
  async function importVerseView(e) {
    const btn = e?.currentTarget;
    if (btn) { btn.disabled = true; btn.replaceChildren(I('search'), document.createTextNode('Looking…')); }
    // while it searches the whole computer, show how far it has got, with a way to stop
    let close = null, info = null;
    const off = ctx.api.songs.onVerseViewSearch?.((p) => {
      if (p.done) { close?.(); close = null; return; }
      if (!close) {
        info = h('div', { class: 'muted', style: { fontSize: '12px', wordBreak: 'break-all', minHeight: '3em' } });
        close = ctx.modal({ title: 'Looking for VerseVIEW songs', cls: 'vv-search', onClose: () => ctx.api.songs.importVerseViewCancel(),
          body: h('div', {}, h('p', {}, 'VerseVIEW’s songs are not in the usual place, so Deepam is looking through the files on this computer. This can take a minute.'),
            h('p', { class: 'muted' }, 'If the computer asks whether Deepam Suite may open your Documents, Desktop or Downloads folders, click Allow (or OK).'),
            h('div', { class: 'imp-prog' }, h('div', { class: 'bar indeterminate' }, h('i')), h('span', { class: 'txt' })), info),
          buttons: [h('span', { class: 'sp' }), h('button', { onclick: () => ctx.api.songs.importVerseViewCancel() }, 'Stop looking')] });
      }
      info.textContent = `${(p.dirs || 0).toLocaleString()} folders checked${p.found ? ` · ${p.found} possible` : ''}\n${p.dir || ''}`;
    });
    try {
      const r = await ctx.api.songs.importVerseView(e?.shiftKey);
      close?.();
      if (r?.notFound) {
        ctx.modal({ title: 'VerseVIEW songs not found', body: h('div', {},
          h('p', {}, r.canceled ? 'You stopped the search before VerseVIEW’s songs turned up.' : `Deepam looked through ${(r.dirs || 0).toLocaleString()} folders on this computer and found no VerseVIEW songs.`),
          h('p', {}, 'If VerseVIEW was installed only recently, open it once and let it load fully, so it makes its song library, then press ⤓ VerseVIEW again.'),
          h('p', { class: 'muted' }, 'If VerseVIEW is on a different computer, copy its song file (song › songs.db or default.db) to this one; Deepam will find it wherever you put it.')),
          buttons: [h('button', { onclick: () => { document.querySelector('.modal')?.remove(); importVerseView({ shiftKey: true }); } }, 'Choose the file myself'), h('span', { class: 'sp' }), h('button', { class: 'primary', onclick: () => document.querySelector('.modal')?.remove() }, 'OK')] });
        return;
      }
      if (r?.canceled) return;
      if (r.sources?.length) setTimeout(() => ctx.toast(`VerseVIEW songs read from ${r.sources.join(', ')}`), 2800);
      if (!r.added && !r.skipped && !r.warnings?.length) ctx.toast('No songs were found in that VerseVIEW file. If you have just installed VerseVIEW, open it once so it makes its song library, then try again.', true);
      else report(r);
    } finally { off?.(); close?.(); if (btn) { btn.disabled = false; btn.replaceChildren(I('download'), document.createTextNode('VerseVIEW')); } }
  }
  async function addMany() {
    const ta = h('textarea', { rows: 14, class: 'ml', placeholder: 'One song per line, for example:\nAmazing grace how sweet the sound\nBlessed assurance\n10,000 Reasons – Matt Redman\nWay Maker\nGoodness of God – Bethel' });
    const online = h('input', { type: 'checkbox', checked: true });
    const bar = h('div', { class: 'imp-prog', hidden: true }, h('div', { class: 'bar' }, h('i')), h('span', { class: 'txt' }));
    const out = h('div', { class: 'muted', style: { fontSize: '12px', whiteSpace: 'pre-wrap', maxHeight: '160px', overflow: 'auto' } });
    const go = h('button', { class: 'primary' }, 'Find and add');
    const stop = h('button', { hidden: true, onclick: () => ctx.api.songs.addManyCancel() }, 'Stop');
    const off = ctx.api.songs.onAddManyProgress((p) => {
      bar.hidden = false;
      bar.querySelector('i').style.width = `${p.total ? Math.round((p.done / p.total) * 100) : 0}%`;
      bar.querySelector('.txt').textContent = `${p.done}/${p.total} · ${p.added} added${p.missing ? ` · ${p.missing} not found` : ''}${p.current ? ` · ${p.current}` : ''}`;
    });
    const close = ctx.modal({
      title: 'Add many songs at once',
      body: h('div', { class: 'addmany' },
        h('p', { class: 'muted', style: { margin: '0 0 8px' } }, 'Paste song names, one per line (adding the singer helps: “Way Maker – Sinach”). Each one is looked up in the built-in hymn library first, then on the internet, and added to your songs. A few hundred at a time is fine; it takes a few seconds a song.'),
        ta, h('label', { class: 'inline', style: { margin: '8px 0' } }, online, 'Look on the internet for songs that are not in the hymn library'), bar, out),
      buttons: [stop, go],
      onClose: () => { off(); ctx.api.songs.addManyCancel(); },
    });
    go.onclick = async () => {
      if (!ta.value.trim()) return;
      go.disabled = true; stop.hidden = false; ta.disabled = true; out.textContent = '';
      try {
        const r = await ctx.api.songs.addMany(ta.value, { online: online.checked });
        await ctx.refreshSongs(); drawList();
        out.textContent = `Added ${r.added} of ${r.total}${r.skipped ? ` (${r.skipped} you already had)` : ''}${r.canceled ? ' — stopped' : ''}.` +
          (r.missing.length ? `\n\nNot found (try the Online tab in Show, or paste the words with + New song):\n${r.missing.join('\n')}` : '');
        ctx.toast(`Added ${r.added} song${r.added === 1 ? '' : 's'}`);
      } catch (e) { out.textContent = e.message; }
      go.disabled = false; stop.hidden = true; ta.disabled = false;
    };
    void close;
  }
  function removeImported() {
    const body = h('div');
    const close = ctx.modal({ title: 'Remove imported songs', body, buttons: [h('span', { class: 'sp' }), h('button', { onclick: () => close() }, 'Close')] });
    const draw = () => {
      body.innerHTML = '';
      body.append(h('p', { class: 'muted', style: { margin: '0 0 10px' } }, 'Choose an imported song database to remove from your songs. Songs you made yourself and the built-in hymns stay. The other program’s own database on this computer is not touched.'));
      const groups = importedSongGroups(ctx.songs);
      if (!groups.length) { body.append(h('div', { class: 'empty' }, 'No imported songs in your library.')); return; }
      for (const g of groups) {
        body.append(h('div', { class: 'row', style: { margin: '6px 0', gap: '10px' } },
          h('span', { class: 'grow' }, h('b', {}, g.label), h('span', { class: 'muted' }, ` · ${g.count} song${g.count === 1 ? '' : 's'}`)),
          h('button', { class: 'small danger', onclick: async () => {
            if (!confirm(`Remove ${g.count} song${g.count === 1 ? '' : 's'} imported from ${g.label}? Your own songs are kept.`)) return;
            try {
              const r = await ctx.api.songs.removeBySource([g.key]);
              await ctx.refreshSongs();
              if (selected && !ctx.songs.some((x) => x.id === selected.id)) selected = null;
              drawList(); drawEditor(); draw();
              ctx.toast(`Removed ${r.removed} song${r.removed === 1 ? '' : 's'}`);
            } catch (e) { ctx.toast(String(e.message || e), true); }
          } }, 'Remove')));
      }
      if (groups.length > 1) {
        body.append(h('div', { class: 'row', style: { marginTop: '10px' } },
          h('button', { class: 'small danger', onclick: async () => {
            const total = importedSongGroups(ctx.songs).reduce((n, g) => n + g.count, 0);
            if (!confirm(`Remove all ${total} imported songs? Your own songs are kept.`)) return;
            try {
              const r = await ctx.api.songs.removeBySource(importedSongGroups(ctx.songs).map((g) => g.key));
              await ctx.refreshSongs();
              if (selected && !ctx.songs.some((x) => x.id === selected.id)) selected = null;
              drawList(); drawEditor(); draw();
              ctx.toast(`Removed ${r.removed} imported songs`);
            } catch (e) { ctx.toast(String(e.message || e), true); }
          } }, 'Remove all imported songs')));
      }
    };
    draw();
  }
  async function report(r) {
    if (!r) return;
    await ctx.refreshSongs(); drawList();
    ctx.toast(`Imported ${r.added} song${r.added === 1 ? '' : 's'}${r.files > 1 ? ` from ${r.files} files` : ''}${r.skipped ? `, ${r.skipped} duplicates skipped` : ''}${r.numbered ? `, song numbers added to ${r.numbered}` : ''}`);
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
      number: h('input', { type: 'text', value: s.number || '', placeholder: 'e.g. 245', title: 'The song’s number in VerseVIEW or your songbook. Type it in the search box to find the song.' }),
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
      return { ...s, title: f.title.value.trim() || 'Untitled', author: f.author.value, ccli: f.ccli.value.trim(), number: f.number.value.trim().replace(/^#/, ''), key: f.key.value, copyright: f.copyright.value, sections, order, linesPerSlide: +f.per.value };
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
      if (data._new) delete data.id;
      delete data._new; delete data._hymn;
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
    const translate = async (btn, manglish = false) => {
      const data = collect();
      const to = manglish ? 'manglish' : data.language === 'en' ? 'ml' : 'en';
      const label = manglish ? 'AI Manglish' : 'AI translate';
      btn.disabled = true; btn.textContent = manglish ? 'Writing Manglish…' : 'Translating…';
      try {
        // one request for the whole song (not one per section): the instructions are sent once
        const all = await ctx.api.ai.translate({ lines: data.sections.flatMap((sec) => sec.lines), to });
        const tr = {};
        let i = 0;
        for (const sec of data.sections) { tr[sec.id] = all.slice(i, i + sec.lines.length); i += sec.lines.length; }
        selected = { ...data, translation: tr };
        dirty = true;
        drawEditor();
        ctx.toast(manglish ? 'Manglish added under each line as second lyrics. Save to keep it.' : 'Translation added under each line. Save to keep it.');
      } catch (e) { ctx.toast(e.message, true); btn.disabled = false; btn.textContent = label; }
    };

    editor.append(h('div', { class: 'pad' },
      h('div', { class: 'row wrap' },
        h('button', { class: 'primary', onclick: () => present(collect()) }, I('play'), t('present')),
        h('button', { onclick: () => present(collect(), true) }, t('preview')),
        h('button', { onclick: save, class: selected._hymn ? 'primary' : '' }, I(selected._hymn ? 'plus' : 'save'), selected._hymn ? 'Add to my songs' : t('save')),
        h('span', { class: 'sp' }),
        h('label', { class: 'inline', title: 'Type Malayalam using English letters (Mozhi): “ente yeshu” → എന്റെ യേശു' }, mang, t('manglish')),
        h('button', { onclick: (e) => translate(e.currentTarget), title: 'Adds an English (or Malayalam) line under each lyric line, using the AI service set up in Settings → Speech & AI' }, 'AI translate'),
        h('button', { onclick: (e) => translate(e.currentTarget, true), title: 'Writes each Malayalam line in Manglish (Malayalam in English letters) under it as second lyrics, using the AI service set up in Settings → Speech & AI. It does not translate the meaning.' }, 'AI Manglish'),
        selected.translation ? h('button', { onclick: () => { selected = { ...collect(), translation: null }; dirty = true; drawEditor(); } }, 'Remove translation') : null,
        selected._hymn ? null : h('button', { class: 'danger', onclick: del }, t('delete'))),
      selected._hymn ? h('div', { class: 'muted', style: { fontSize: '12px', margin: '4px 0 8px' } }, 'From the built-in hymn library (public domain, courtesy of ', h('a', { href: 'https://hymnary.org', target: '_blank' }, 'Hymnary.org'), '). Present it straight away, or add it to your songs to edit and keep it.') : null,
      h('div', { class: 'split' }, h('div', {}, h('label', {}, t('title')), f.title), h('div', {}, h('label', {}, t('author')), f.author)),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', {}, 'Song no.'), f.number), h('div', { class: 'grow' }, h('label', {}, 'CCLI #'), f.ccli), h('div', { class: 'grow' }, h('label', {}, 'Key'), f.key), h('div', { style: { flex: '2' } }, h('label', {}, 'Copyright'), f.copyright)),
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
