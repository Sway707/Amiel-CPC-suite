// Show: the main workspace for running a service.
//   left    - the Library: a rail of sources (songs, online, scripture, media, audio, overlays, timers, looks, beam)
//   top     - the Run sheet: the service order as a strip of cards, read left to right
//   centre  - the Cue list for the open item: one row per slide with its words, colour-coded by section
//   right   - (shared panel) preview, live output and layer controls
import { uid, searchSongs, SECTION_TYPES } from '../../../shared/songs.js';
import { findReferences, formatRef } from '../../../shared/bible.js';
import { GROUP_COLORS, TRANSITIONS, TRANSITION_PRESETS, cleanTransition, OVERLAY_POSITIONS, fullTheme } from '../../../shared/render.js';
import { LOOK_TEMPLATES, LOOK_CATEGORIES, OVERLAY_TEMPLATES, OVERLAY_CATEGORIES } from '../../../shared/templates.js';
import { SLIDE_PACK } from '../../../shared/slidepack.js';
import { mediaKind, mediaTitle } from '../audio.js';
import { TIMER_TYPES } from '../timers.js';
import { attachManglish, debounce } from './util.js';
import { onlinePanel } from './online.js';
import { newVerseSet, addVerse, removeVerse, moveVerse, cleanRef } from '../../../shared/versesets.js';
import { ico } from '../icons.js';

export const id = 'show';
export const icon = '✦';

const TABS = [
  ['songs', 'songs', 'Songs'], ['online', 'globe', 'Online'], ['scripture', 'bible', 'Bible'], ['versesets', 'verseList', 'Verse list'], ['media', 'image', 'Media'], ['audio', 'volume', 'Audio'],
  ['overlays', 'layers', 'Overlays'], ['timers', 'clock', 'Timers'], ['themes', 'sparkle', 'Looks'], ['beam', 'live', 'Beam'],
];
const ICONS = { song: 'songs', scripture: 'bible', presentation: 'slides', text: 'edit', media: 'image', section: '', verseset: 'verseList' };
const TYPE_TINT = { song: '#e8ae56', scripture: '#8ab4e0', presentation: '#c39af0', text: '#9fd3ae', media: '#f09475', verseset: '#e7c15f' };
const LIB_W = 316;

let ctx, h, offs = [];
let state = { project: null, projects: [], open: null, list: null, tab: 'songs', query: '', libW: LIB_W, mode: 'cues' };
const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });

export function mount(el, c) {
  ctx = c; h = c.h;
  const saved = JSON.parse(localStorage.getItem('deepam-show') || '{}');
  Object.assign(state, { tab: saved.tab || 'songs', libW: saved.libW || LIB_W, mode: saved.mode || 'cues' });

  const lib = h('aside', { class: 'lib' });
  const split = h('div', { class: 'lib-split', title: 'Drag to resize the library' });
  const runsheet = h('div', { class: 'runsheet' });
  const stage = h('div', { class: 'cue-area' });
  const main = h('section', { class: 'ws-main' }, runsheet, stage);
  const root = h('div', { class: 'show-ws' }, lib, split, main);
  el.append(root);
  const layout = () => { root.style.gridTemplateColumns = `${state.libW}px 5px minmax(0,1fr)`; };
  const persist = () => localStorage.setItem('deepam-show', JSON.stringify({ tab: state.tab, libW: state.libW, mode: state.mode }));
  layout();

  split.title = 'Drag to resize the library · double-click to reset';
  split.addEventListener('dblclick', () => { state.libW = LIB_W; layout(); persist(); });
  split.addEventListener('pointerdown', (e) => {
    const x0 = e.clientX, w0 = state.libW;
    split.setPointerCapture(e.pointerId);
    const move = (ev) => { state.libW = Math.max(280, Math.min(root.clientWidth - 360, w0 + (ev.clientX - x0))); layout(); };
    split.addEventListener('pointermove', move);
    split.addEventListener('pointerup', () => { split.removeEventListener('pointermove', move); persist(); }, { once: true });
  });

  // ------------------------------------------------------------------ run sheet (service order)
  async function loadProjects(selectId) {
    state.projects = (await ctx.api.services.list()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const want = selectId || state.project?.id || localStorage.getItem('deepam-project');
    state.project = state.projects.find((p) => p.id === want) || state.projects[0] || null;
    drawRunSheet();
  }
  async function saveProject() {
    if (!state.project) return;
    state.project = await ctx.api.services.save(state.project);
    const i = state.projects.findIndex((p) => p.id === state.project.id);
    if (i >= 0) state.projects[i] = state.project; else state.projects.unshift(state.project);
    drawRunSheet();
  }
  async function newProject() {
    state.project = { id: uid('svc'), title: 'Sunday service', date: new Date().toISOString().slice(0, 10), items: [] };
    await saveProject();
    localStorage.setItem('deepam-project', state.project.id);
  }
  async function addToProject(item) {
    if (!state.project) await newProject();
    state.project.items.push({ id: uid('i'), ...item });
    await saveProject();
    ctx.toast(`Added to “${state.project.title}”`);
  }
  ctx.addToProject = addToProject;

  // A ready-made first service for someone opening the app for the first time: a song, a verse and a welcome line.
  async function startSample() {
    const sid = uid('svc');
    const p = { id: sid, title: 'Sample service', date: new Date().toISOString().slice(0, 10), items: [{ id: uid('i'), type: 'section', text: 'Welcome' }] };
    const song = ctx.songs.find((s) => /amazing grace/i.test(s.title || '')) || ctx.songs[0] || null;
    if (song) p.items.push({ id: uid('i'), type: 'song', songId: song.id });
    p.items.push({ id: uid('i'), type: 'scripture', ref: { book: 42, chapter: 3, verse: 16 } });
    p.items.push({ id: uid('i'), type: 'text', text: 'Good morning — welcome to church' });
    state.project = p;
    await saveProject();
    localStorage.setItem('deepam-project', sid);
    drawRunSheet();
    await openItem(p.items.find((x) => x.type === 'song') || p.items[1]);
    ctx.toast('Sample service is ready — click a line to show it');
  }

  function findSet(id) { return (ctx.verseSets || []).find((s) => s.id === id) || null; }
  async function refreshVerseSets() { if (ctx.refreshVerseSets) await ctx.refreshVerseSets(); else ctx.verseSets = await ctx.api.verseSets.list().catch(() => []); return ctx.verseSets || []; }

  function itemLabel(it) {
    if (it.type === 'song') return ctx.songs.find((s) => s.id === it.songId)?.title || '(missing song)';
    if (it.type === 'scripture') return formatRef(it.ref, ctx.primaryBible().lang);
    if (it.type === 'verseset') return findSet(it.setId)?.name || it.name || 'Verse list';
    if (it.type === 'presentation') return it.title || 'Slides';
    if (it.type === 'media') return mediaTitle(it.name);
    return it.text || '';
  }

  function drawRunSheet() {
    runsheet.innerHTML = '';
    const sel = h('select', { class: 'rs-pick', title: 'Choose a service', onchange: () => { state.project = state.projects.find((p) => p.id === sel.value); localStorage.setItem('deepam-project', sel.value); drawRunSheet(); } },
      ...state.projects.map((p) => h('option', { value: p.id, selected: p.id === state.project?.id }, `${p.date || ''} · ${p.title}`)));
    const head = h('div', { class: 'rs-head' }, h('span', { class: 'rs-kicker' }, 'Run sheet'));
    if (state.project) {
      const title = h('input', { type: 'text', class: 'ml rs-title', value: state.project.title, title: 'Service name', oninput: debounce(() => { state.project.title = title.value; saveProject(); }, 400) });
      const date = h('input', { type: 'date', class: 'rs-date', value: state.project.date || '', onchange: () => { state.project.date = date.value; saveProject(); } });
      head.append(title, date);
    }
    head.append(...[h('span', { class: 'sp' }), state.projects.length > 1 ? sel : null,
      h('button', { class: 'small', title: 'Start a new service', onclick: newProject }, I('plus'), 'New service'),
      state.project ? h('button', { class: 'small ghost', title: 'Delete this service', 'aria-label': 'Delete this service', onclick: async () => { if (confirm(`Delete the service “${state.project.title}”?`)) { await ctx.api.services.delete(state.project.id); state.project = null; loadProjects(); } } }, I('trash')) : null].filter(Boolean)); // plain append() would print "null"
    runsheet.append(head);

    const track = h('div', { class: 'rs-track' });
    if (!state.project) track.append(h('div', { class: 'rs-empty' }, 'No service yet. Click “+ New service”, or press + on anything in the library.'));
    let n = 0;
    (state.project?.items || []).forEach((it, i) => {
      const isSection = it.type === 'section';
      const isOpen = state.open?.itemId === it.id;
      const card = isSection
        ? h('div', { class: 'rs-sec', draggable: 'true', title: 'Section marker — drag to move' }, h('span', { class: 'ml' }, it.text),
          h('button', { class: 'x', title: 'Remove', 'aria-label': 'Remove', html: ico('x'), onclick: (e) => { e.stopPropagation(); state.project.items.splice(i, 1); saveProject(); } }))
        : h('div', { class: 'rs-card' + (isOpen ? ' open' : ''), draggable: 'true', style: { '--t': TYPE_TINT[it.type] || '#8a96a8' },
          title: 'Click to open · double-click to show it', onclick: () => openItem(it), ondblclick: () => openItem(it, true) },
          h('div', { class: 'rs-n' }, String(++n).padStart(2, '0'), h('span', { class: 'rs-ic', html: ico(ICONS[it.type] || 'dot') })),
          h('div', { class: 'rs-tx ml' }, itemLabel(it)),
          h('button', { class: 'x', title: 'Remove from service', 'aria-label': 'Remove from service', html: ico('x'), onclick: (e) => { e.stopPropagation(); state.project.items.splice(i, 1); saveProject(); } }));
      card.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/x-deepam-index', String(i)); e.dataTransfer.effectAllowed = 'move'; });
      card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('drop'); });
      card.addEventListener('dragleave', () => card.classList.remove('drop'));
      card.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); card.classList.remove('drop'); dropOnto(e, i); });
      track.append(card);
    });
    // the add tile: a section marker or an announcement
    const add = h('input', { type: 'text', class: 'ml', placeholder: '+ Section or note ⏎' , title: 'Type a section name (e.g. Worship) and press Enter. Start with “!” for an announcement slide.' });
    add.onkeydown = (e) => {
      if (e.key !== 'Enter' || !add.value.trim()) return;
      e.stopPropagation();
      const v = add.value.trim();
      addToProject(v.startsWith('!') ? { type: 'text', text: v.slice(1).trim() } : { type: 'section', text: v });
      add.value = '';
    };
    track.append(h('div', { class: 'rs-add' }, add));
    track.addEventListener('dragover', (e) => e.preventDefault());
    track.addEventListener('drop', (e) => { e.preventDefault(); dropOnto(e, state.project?.items.length || 0); });
    runsheet.append(track);
    track.querySelector('.rs-card.open')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }

  async function dropOnto(e, index) {
    const from = e.dataTransfer.getData('text/x-deepam-index');
    if (from !== '') {
      const items = state.project.items;
      const [moved] = items.splice(+from, 1);
      items.splice(index > +from ? index - 1 : index, 0, moved);
      return saveProject();
    }
    const add = e.dataTransfer.getData('text/x-deepam-item');
    if (add) {
      if (!state.project) await newProject();
      state.project.items.splice(index, 0, { id: uid('i'), ...JSON.parse(add) });
      saveProject();
    }
  }

  // ------------------------------------------------------------------ centre: the open item as a cue list
  async function buildList(it) {
    if (it.type === 'song') { const s = ctx.songs.find((x) => x.id === it.songId); return s ? { ...ctx.songItems(s), song: s } : null; }
    if (it.type === 'scripture') return ctx.scriptureList(it.ref);
    if (it.type === 'verseset') { const set = findSet(it.setId); return set ? ctx.verseSetItems(set) : null; }
    if (it.type === 'presentation') { const p = (await ctx.api.presentations.list()).find((x) => x.id === it.presId); return p ? ctx.presentationItems(p) : null; }
    if (it.type === 'text') return { items: [{ kind: 'text', content: { body: it.text }, label: it.text.slice(0, 40), short: it.text }], index: 0, source: { type: 'text' } };
    if (it.type === 'media') return { items: [], index: 0, source: { type: 'media', name: it.name } };
    return null;
  }

  async function openItem(it, goLive = false) {
    const list = await buildList(it);
    if (!list) { ctx.toast('That item could not be found (was it deleted?)', true); return; }
    state.open = { ...it, itemId: it.id };
    state.list = list;
    drawRunSheet();
    drawStage();
    if (goLive) {
      if (it.type === 'media') showMedia(it.name);
      else if (list.items.length) ctx.goLive(list.items[list.index || 0], list);
    }
  }
  ctx.openInShow = openItem;

  function isLiveList() { return ctx.live.list && state.list && ctx.live.list.source && JSON.stringify(ctx.live.list.source) === JSON.stringify(state.list.source); }

  function drawStage() {
    stage.innerHTML = '';
    const it = state.open, list = state.list;
    if (!it || !list) {
      const rec = ctx.recentItems?.() || [];
      const hasPlan = (state.project?.items || []).length > 0;
      stage.append(h('div', { class: 'ws-welcome' },
        h('div', { class: 'lamp', html: ico('flame') }),
        h('div', { class: 'big' }, 'What are we showing?'),
        h('div', {}, 'Pick something from the library on the left. It opens here as a list of slides, ready when you are.'),
        h('div', { class: 'steps' },
          h('div', { class: 'step' }, h('span', { class: 'n' }, '1'), h('span', {}, h('b', {}, 'Pick'), ' a song, a verse or a slide deck from the library.')),
          h('div', { class: 'step' }, h('span', { class: 'n' }, '2'), h('span', {}, 'Click a line to put it on ', h('b', {}, 'Live'), ', or press ', h('kbd', {}, 'Enter'), ' for the one in Preview.')),
          h('div', { class: 'step' }, h('span', { class: 'n' }, '3'), h('span', {}, 'Use ', h('b', {}, 'New service'), ' to plan the order, then just press ', h('kbd', {}, 'Space'), ' to move on.')),
        ),
        h('div', { class: 'welcome-acts' },
          !hasPlan ? h('button', { class: 'primary', onclick: () => startSample() }, I('sparkle'), 'Try a sample service') : null,
          h('button', { class: !hasPlan ? '' : 'primary', onclick: () => ctx.openPalette?.() }, I('search'), 'Find something')),
        rec.length ? h('div', { class: 'ws-sub' }, 'Jump back in') : null,
        rec.length ? h('div', { class: 'ws-recent' }, ...rec.map((r) => h('button', { title: 'Open it in Show', onclick: () => openItem(r.it) }, I(r.kind === 'song' ? 'songs' : 'bible'), h('span', { class: 'ml' }, r.title)))) : null,
        h('div', { class: 'keys' }, ...[['←', 'back'], ['→', 'next'], ['B', 'black'], ['Esc', 'clear'], ['Ctrl K', 'find anything']].map(([k, l]) => h('span', {}, h('kbd', {}, k), ' ', l)))));
      return;
    }
    const head = h('div', { class: 'cue-head' }, h('span', { class: 'cue-ic', style: { '--t': TYPE_TINT[it.type] || '#8a96a8' }, html: ico(ICONS[it.type] || 'dot') }), h('b', { class: 'ml' }, itemLabel(it)));
    if (it.type === 'song' && list.song) {
      const song = list.song;
      if (song.author) head.append(h('span', { class: 'dim' }, song.author));
      const arr = h('select', { title: 'Order the sections are shown in', onchange: () => { state.arrangement = arr.value; refreshSongList(); } },
        h('option', { value: 'song' }, 'Order: as arranged'), h('option', { value: 'written' }, 'Order: as written'));
      arr.value = state.arrangement || 'song';
      head.append(h('span', { class: 'sp' }), arr, h('button', { class: 'small', onclick: () => ctx.show('songs', song.id) }, I('edit'), 'Edit'));
    } else head.append(h('span', { class: 'sp' }));
    if (it.type !== 'media' && it.type !== 'scripture' && it.type !== 'verseset') {
      head.append(h('div', { class: 'seg', title: 'How to show the slides' },
        ...[['cues', 'list', 'Lines'], ['grid', 'grid', 'Pictures']].map(([m, ic, l]) => h('button', { class: state.mode === m ? 'on' : '', onclick: () => { state.mode = m; persist(); drawStage(); } }, I(ic), l))));
    }
    if (it.type !== 'media' && it.type !== 'verseset' && list.items?.length > 1) head.append(autoControl(list));
    if (!state.project?.items.some((x) => x.id === it.itemId)) head.append(h('button', { class: 'small primary', onclick: () => addToProject(projectItemFor(it)) }, I('plus'), 'Run sheet'));
    stage.append(head);

    const body = h('div', { class: 'scroll' });
    stage.append(body);
    if (it.type === 'media') { body.append(mediaPanel(it.name)); return; }
    if (it.type === 'scripture') body.append(verseCards(list));
    else if (it.type === 'verseset') body.append(verseSetStage(it, list));
    else body.append(state.mode === 'grid' ? slideGrid(list) : cueList(list));
    body.querySelector('.live')?.scrollIntoView({ block: 'nearest' });
  }

  // Move on to the next slide by itself every few seconds (announcement loops before the service).
  function autoControl(list) {
    const A = ctx.auto;
    const on = A.on && isLiveList();
    const secs = h('select', { title: 'Seconds on each slide', onchange: () => { if (on) ctx.startAuto(+secs.value, loop.checked); else A.sec = +secs.value; } },
      ...[4, 6, 8, 10, 15, 20, 30, 45, 60].map((n) => h('option', { value: n, selected: n === A.sec }, `${n} s`)));
    const loop = h('input', { type: 'checkbox', checked: A.loop, onchange: () => { A.loop = loop.checked; if (on) ctx.startAuto(+secs.value, loop.checked); } });
    const btn = h('button', { class: 'small' + (on ? ' on primary' : ''), title: 'Go to the next slide by itself every few seconds', onclick: () => {
      if (on) { ctx.stopAuto(); return; }
      if (!isLiveList()) ctx.goLive(list.items[0], list);
      ctx.startAuto(+secs.value, loop.checked);
    } }, I(on ? 'pause' : 'play'), 'Auto');
    return h('div', { class: 'auto-ctl' + (on ? ' running' : '') }, btn, secs, h('label', { class: 'inline', title: 'Start again from the first slide at the end' }, loop, 'Loop'));
  }

  function refreshSongList() {
    const song = state.list?.song;
    if (!song) return;
    const s2 = state.arrangement === 'written' ? { ...song, order: (song.sections || []).map((x) => x.id) } : song;
    state.list = { ...ctx.songItems(s2), song };
    drawStage();
  }

  const sectionName = (type) => SECTION_TYPES[type]?.[ctx.settings.uiLang === 'ml' ? 'ml' : 'en'] || type;

  // One row per slide: number, section tag, the words themselves and a small picture of the slide.
  function cueList(list) {
    const wrap = h('div', { class: 'cues' });
    const liveIdx = isLiveList() && ctx.live.program ? ctx.live.list.index : -1;
    let lastLabel = null;
    list.items.forEach((item, i) => {
      const sl = item.slide;
      const color = sl?.type ? GROUP_COLORS[sl.type] || GROUP_COLORS.o : '#6e7b8f';
      const label = sl?.label || '';
      const lines = item.content?.lines || (item.content?.body ? [item.content.body] : [item.short || item.label || '']);
      const mon = h('div', { class: 'monitor' });
      const row = h('div', { class: 'cue' + (i === liveIdx ? ' live' : '') + (label && label !== lastLabel ? ' first' : ''), style: { '--g': color },
        title: 'Click to show · right-click to preview', onclick: () => ctx.goLive(item, list), oncontextmenu: (e) => { e.preventDefault(); ctx.setPreview(item, list); } },
      h('div', { class: 'cue-no' }, String(i + 1)),
      h('div', { class: 'cue-tag' }, label && label !== lastLabel ? h('span', { class: 'tag' }, label) : null),
      h('div', { class: 'cue-words ml' }, ...lines.map((l) => h('div', {}, l)), item.content?.translation?.length ? h('div', { class: 'tr' }, item.content.translation.join(' / ')) : null),
      mon);
      lastLabel = label;
      wrap.append(row);
      ctx.lazyMonitor(mon, () => (ctx.itemState(item)));
    });
    if (!list.items.length) wrap.append(h('div', { class: 'empty' }, 'No slides.'));
    return wrap;
  }

  function slideGrid(list) {
    const grid = h('div', { class: 'thumbs ws-thumbs' });
    const liveIdx = isLiveList() && ctx.live.program ? ctx.live.list.index : -1;
    list.items.forEach((item, i) => {
      const mon = h('div', { class: 'monitor' });
      const type = item.slide?.type;
      const color = type ? GROUP_COLORS[type] || GROUP_COLORS.o : '#6e7b8f';
      const th = h('div', { class: 'thumb cue' + (i === liveIdx ? ' live' : ''), style: { '--g': color }, title: 'Click to show · right-click to preview',
        onclick: () => ctx.goLive(item, list),
        oncontextmenu: (e) => { e.preventDefault(); ctx.setPreview(item, list); } },
      mon, h('div', { class: 'gcap' }, h('span', { class: 'dot' }), h('span', { class: 'ml' }, item.slide?.label || `${i + 1}`), h('span', { class: 'n' }, i + 1)));
      grid.append(th);
      ctx.lazyMonitor(mon, () => (ctx.itemState(item)));
    });
    if (!list.items.length) grid.append(h('div', { class: 'empty' }, 'No slides.'));
    return grid;
  }

  // Verse list (sermon set list): edit the order, add a reference, and click a verse to show it.
  // Previous / Next then walk through the whole list.
  function verseSetStage(it, list) {
    const set = findSet(it.setId);
    const wrap = h('div', { class: 'vs-stage' });
    if (!set) { wrap.append(h('div', { class: 'empty' }, 'This verse list was deleted.')); return wrap; }
    const commit = async (next) => {
      await ctx.saveVerseSet?.(next);
      await refreshVerseSets();
      state.list = await buildList({ ...state.open, type: 'verseset', setId: next.id });
      drawRunSheet(); drawStage();
    };
    const name = h('input', { type: 'text', class: 'ml', value: set.name, title: 'Name of this verse list', oninput: debounce(async () => { set.name = name.value.trim() || 'Sermon verses'; await ctx.saveVerseSet?.(set); }, 450) });
    const refIn = h('input', { type: 'search', class: 'ml', placeholder: 'Add a verse: John 3:16 · യോഹന്നാൻ 3:16 · Ps 23:1-4 · type words too ⏎', autocomplete: 'off' });
    const add = async (ref) => {
      await commit(addVerse(findSet(it.setId) || set, ref));
    };
    refIn.addEventListener('keydown', async (e) => {
      e.stopPropagation();
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const q = refIn.value.trim();
      if (!q) return;
      const bible = ctx.primaryBible();
      const r = findReferences(q, { bible })[0];
      if (r) { refIn.value = ''; await add({ book: r.book, chapter: r.chapter, verse: r.verse || null, verseEnd: r.verseEnd || null }); return; }
      const idx = ctx.verseIndex(/[ഀ-ൿ]/.test(q) ? 'ml' : 'en');
      const b = ctx.bibleForLang(/[ഀ-ൿ]/.test(q) ? 'ml' : 'en') || bible;
      const hits = idx ? idx.search(q, 1, 1) : [];
      if (hits.length) { refIn.value = ''; await add({ book: hits[0].book, chapter: hits[0].chapter, verse: hits[0].verse }); }
      else ctx.toast('Reference not recognised. Try John 3:16 or യോഹന്നാൻ 3:16.', true);
    });
    const preview = ctx.live.preview?.kind === 'scripture' && ctx.live.preview.ref ? ctx.live.preview.ref : null;
    wrap.append(h('div', { class: 'vs-edit' },
      h('label', { class: 'inline', style: { margin: 0 } }, 'Name'), name, refIn,
      preview ? h('button', { class: 'small', title: 'Add the verse in Preview to this list', onclick: () => add(preview) }, I('plus'), 'Add Preview verse') : null,
      h('span', { class: 'sp' }),
      h('button', { class: 'small primary', onclick: () => { const l = ctx.verseSetItems(set); if (l.items.length) { ctx.goLive(l.items[0], l); } else ctx.toast('Add a verse to this list first', true); } }, I('play'), 'Show from first')));
    wrap.append(h('div', { class: 'dsub' }, `${set.items.length} verse${set.items.length === 1 ? '' : 's'} · click a verse to show it · Prev / Next move through the list`));
    if (!set.items.length) wrap.append(h('div', { class: 'empty' }, 'This list is empty. Type a reference above and press Enter.'));
    set.items.forEach((row, i) => {
      const c = cleanRef(row.ref);
      const liveIdx = isLiveList() && ctx.live.program && ctx.live.list?.index === i ? ' live' : '';
      const label = c ? formatRef(c, ctx.primaryBible().lang) : '?';
      const text = c ? (ctx.primaryBible().verse(c.book, c.chapter, c.verse || 1) || '').slice(0, 130) : '';
      wrap.append(h('div', { class: 'vs-row-main' + liveIdx },
        h('span', { class: 'dim', style: { width: '22px', textAlign: 'right' } }, i + 1),
        h('div', { class: 'grow vs-pick', onclick: () => ctx.goLive(list.items[i], list) },
          h('b', { class: 'ml' }, label), h('div', { class: 'muted small ml' }, text)),
        h('button', { class: 'small primary', onclick: () => ctx.goLive(list.items[i], list) }, I('play'), 'Show'),
        h('button', { class: 'small ghost', title: 'Move up', 'aria-label': 'Move up', onclick: () => commit(moveVerse(set, row.id, -1)) }, I('up')),
        h('button', { class: 'small ghost', title: 'Move down', 'aria-label': 'Move down', onclick: () => commit(moveVerse(set, row.id, 1)) }, I('down')),
        h('button', { class: 'small ghost', title: 'Remove from list', 'aria-label': 'Remove from list', onclick: () => commit(removeVerse(set, row.id)) }, I('x'))));
    });
    return wrap;
  }

  function verseCards(list) {
    const wrap = h('div', { class: 'verse-cards' });
    const liveIdx = isLiveList() && ctx.live.program ? ctx.live.list.index : -1;
    list.items.forEach((item, i) => {
      const c = item.content;
      wrap.append(h('div', { class: 'vcard cue' + (i === liveIdx ? ' live' : '') + (i === list.index ? ' start' : ''), onclick: () => ctx.goLive(item, list), oncontextmenu: (e) => { e.preventDefault(); ctx.setPreview(item, list); } },
        h('div', { class: 'vref' }, c.ref),
        h('div', { class: 'vtx ml' }, c.verses.map((v) => v.text).join(' ')),
        c.parallel ? h('div', { class: 'vpar' }, c.parallel.map((v) => v.text).join(' ')) : null));
    });
    return wrap;
  }

  function projectItemFor(it) {
    const { itemId, id: _id, ...rest } = it;
    return rest;
  }

  // ------------------------------------------------------------------ media helpers
  const mediaUrl = (name) => ctx.mediaBase + encodeURIComponent(name);
  function showMedia(name) {
    const k = mediaKind(name);
    if (k === 'audio') return ctx.audio.play(name, { playlist: state.audioFiles });
    const cur = ctx.live.background;
    if (cur?.src === name) { ctx.clearBackground(); return; }
    ctx.setBackground({ type: k === 'video' ? 'video' : 'image', src: name, dim: state.dim ?? 0.25 });
  }
  function mediaPanel(name) {
    const k = mediaKind(name);
    const prev = k === 'video' ? h('video', { src: mediaUrl(name), muted: true, autoplay: true, loop: true, class: 'media-big' })
      : k === 'audio' ? h('div', { class: 'media-big audio', html: ico('volume') }) : h('img', { src: mediaUrl(name), class: 'media-big' });
    return h('div', { class: 'pad' }, prev, h('div', { class: 'row', style: { marginTop: '10px' } },
      h('button', { class: 'primary', onclick: () => showMedia(name) }, k === 'audio' ? [I('play'), 'Play'] : 'Show as background'),
      k !== 'audio' ? h('span', { class: 'dim' }, 'The background stays under every slide until you clear it (F1).') : null));
  }

  // ------------------------------------------------------------------ library (left)
  const rail = h('nav', { class: 'lib-rail' });
  const libTitle = h('b', {});
  const search = h('input', { type: 'search', class: 'ml lib-search', placeholder: 'Search… (Ctrl+F)' });
  attachManglish(search, () => !!state.manglish);
  const content = h('div', { class: 'lib-body' });
  const panel = h('div', { class: 'lib-panel' }, h('div', { class: 'lib-head' }, libTitle, h('span', { class: 'sp' })), h('div', { class: 'lib-sbox' }, search), content);
  lib.append(rail, panel);
  search.addEventListener('input', debounce(() => { state.query = search.value; drawTab(); }, 150));
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.stopPropagation(); if (state.tab === 'online') ctx.emit('online-search', search.value); else content.querySelector('[data-first]')?.click(); }
  });

  function drawTabs() {
    rail.innerHTML = '';
    for (const [id, ic, label] of TABS) rail.append(h('button', { class: state.tab === id ? 'on' : '', 'data-tab': id, title: label, 'aria-label': label, onclick: () => { state.tab = id; persist(); drawTabs(); drawTab(); } }, h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(ic) }), h('span', { class: 'lb' }, label)));
    libTitle.textContent = TABS.find((x) => x[0] === state.tab)?.[2] || '';
    search.placeholder = { online: 'Song name or link, then Enter', scripture: 'John 3:16, യോഹന്നാൻ 3:16, or words…', versesets: 'Search your verse lists…' }[state.tab] || 'Search… (Ctrl+F)';
  }

  // dropping files onto the library imports them into the media library
  lib.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); lib.classList.add('dropping'); } });
  lib.addEventListener('dragleave', () => lib.classList.remove('dropping'));
  lib.addEventListener('drop', async (e) => {
    lib.classList.remove('dropping');
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    const paths = [...e.dataTransfer.files].map((f) => ctx.api.pathForFile(f)).filter(Boolean);
    const added = await ctx.api.media.addPaths(paths);
    ctx.toast(added.length ? `Added ${added.length} file(s) to the media library` : 'No supported image, video or audio files', !added.length);
    if (added.length && !['media', 'audio'].includes(state.tab)) state.tab = added.some((n) => mediaKind(n) !== 'audio') ? 'media' : 'audio';
    drawTabs(); drawTab();
  });

  const dragItem = (el, item) => { el.draggable = true; el.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/x-deepam-item', JSON.stringify(item)); e.dataTransfer.effectAllowed = 'copy'; }); return el; };
  const q = () => state.query.trim();

  async function drawTab() {
    const tab = state.tab;
    content.innerHTML = '';
    content.dataset.tab = tab;
    const fn = { songs: tabSongs, online: tabOnline, scripture: tabScripture, versesets: tabVerseSets, media: tabMedia, audio: tabAudio, overlays: tabOverlays, timers: tabTimers, themes: tabThemes, beam: tabBeam }[tab];
    await fn?.();
  }

  function tabOnline() {
    content.append(onlinePanel(ctx, {
      query: () => search.value,
      setQuery: (v) => { search.value = v; state.query = v; },
      opened: (song) => openItem({ id: `song:${song.id}`, type: 'song', songId: song.id }),
      addToProject: (song) => addToProject({ type: 'song', songId: song.id }),
    }));
  }


  function tabSongs() {
    const songs = searchSongs(ctx.songs, q(), ctx.songKeys, 300);
    const list = h('div', { class: 'dlist' });
    songs.forEach((s, i) => list.append(dragItem(h('div', { class: 'drow', 'data-first': i === 0 ? '' : null, onclick: () => openItem({ id: `song:${s.id}`, type: 'song', songId: s.id }), ondblclick: () => openItem({ id: `song:${s.id}`, type: 'song', songId: s.id }, true) },
      s.number ? h('span', { class: 'song-no' }, s.number) : null, h('span', { class: 'tx ml' }, s.title), s.language === 'ml' ? h('span', { class: 'badge ml' }, 'മല') : null, h('span', { class: 'dim small' }, s.author || ''),
      h('button', { class: 'small ghost', title: 'Add to project', 'aria-label': 'Add to project', onclick: (e) => { e.stopPropagation(); addToProject({ type: 'song', songId: s.id }); } }, I('plus'))), { type: 'song', songId: s.id })));
    if (!songs.length) list.append(h('div', { class: 'empty' }, q() ? 'None of your own songs match. Built-in hymns are listed below; for Malayalam try Manglish, e.g. “yahova idayan”.' : 'No songs yet. Import them in the Songs tab.'));
    // built-in hymns: picking one adds it to your songs, then opens it like any other song
    const hymnRows = h('div');
    if (q().length >= 3) {
      const asked = q();
      ctx.api.hymns.search(asked, 25).then((hs) => {
        if (asked !== q() || !hymnRows.isConnected || !hs.length) return;
        const useHymn = async (x, live, toProject) => {
          const r = await ctx.api.hymns.add(x.i);
          await ctx.refreshSongs();
          const song = r.songs[0] || ctx.songs.find((s) => s.title === x.title && (s.sections[0]?.lines[0] || '').startsWith(x.first.slice(0, 20)));
          if (!song) return;
          if (r.added) ctx.toast(`Added “${song.title}” to your songs`);
          if (toProject) addToProject({ type: 'song', songId: song.id }); else openItem({ id: `song:${song.id}`, type: 'song', songId: song.id }, live);
        };
        hymnRows.append(h('div', { class: 'dim small', style: { padding: '8px 8px 2px' } }, 'Hymn library'),
          ...hs.map((x) => h('div', { class: 'drow', title: [x.first, x.author, x.year].filter(Boolean).join(' · '), onclick: () => useHymn(x), ondblclick: () => useHymn(x, true) },
            h('span', { class: 'tx' }, x.title), h('span', { class: 'badge' }, 'Hymn'), h('span', { class: 'dim small' }, x.author || ''),
            h('button', { class: 'small ghost', title: 'Add to project', 'aria-label': 'Add to project', onclick: (e) => { e.stopPropagation(); useHymn(x, false, true); } }, I('plus')))));
      }).catch(() => {});
    }
    list.append(hymnRows);
    if (q()) list.append(h('div', { class: 'drow web', onclick: () => { state.tab = 'online'; persist(); drawTabs(); drawTab(); ctx.emit('online-search', search.value); } }, I('globe'), h('span', { class: 'tx' }, `Search the internet for “${q()}”`)));
    content.append(h('div', { class: 'dtools' }, h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: !!state.manglish, onchange: (e) => (state.manglish = e.target.checked) }), 'Type Manglish → മലയാളം'), h('span', { class: 'sp' }), h('button', { class: 'small', onclick: () => ctx.show('songs') }, I('songs'), 'Library')), list);
  }

  function tabScripture() {
    const out = h('div', { class: 'dlist' });
    const text = q();
    const bible = ctx.primaryBible();
    if (!text) out.append(h('div', { class: 'empty' }, 'Type a reference in the search box — John 3:16, യോഹന്നാൻ 3:16, Ps 23 — or words from a verse.'));
    else {
      const refs = findReferences(text, { bible });
      refs.slice(0, 5).forEach((r, i) => {
        const ref = { book: r.book, chapter: r.chapter, verse: r.verse, verseEnd: r.verseEnd };
        out.append(dragItem(h('div', { class: 'drow ref', 'data-first': i === 0 ? '' : null, onclick: () => openItem({ id: `ref:${JSON.stringify(ref)}`, type: 'scripture', ref }), ondblclick: () => openItem({ id: `ref:${JSON.stringify(ref)}`, type: 'scripture', ref }, true) },
          h('b', {}, formatRef(ref, bible.lang)), h('span', { class: 'tx ml dim' }, (bible.verse(ref.book, ref.chapter, ref.verse || 1) || '').slice(0, 120)),
          h('button', { class: 'small ghost', title: 'Add to project', 'aria-label': 'Add to project', onclick: (e) => { e.stopPropagation(); addToProject({ type: 'scripture', ref }); } }, I('plus'))), { type: 'scripture', ref }));
      });
      const idx = ctx.verseIndex(/[ഀ-ൿ]/.test(text) ? 'ml' : 'en');
      const hits = idx ? idx.search(text, 12, 1) : [];
      if (hits.length) out.append(h('div', { class: 'dsub' }, 'Verses containing these words'));
      hits.forEach((r, i) => {
        const ref = { book: r.book, chapter: r.chapter, verse: r.verse };
        const b = ctx.bibleForLang(/[ഀ-ൿ]/.test(text) ? 'ml' : 'en') || bible;
        out.append(dragItem(h('div', { class: 'drow ref', 'data-first': !refs.length && i === 0 ? '' : null, onclick: () => openItem({ id: `ref:${JSON.stringify(ref)}`, type: 'scripture', ref }) },
          h('b', {}, formatRef(ref, b.lang)), h('span', { class: 'tx ml dim' }, (b.verse(ref.book, ref.chapter, ref.verse) || '').slice(0, 140)),
          h('button', { class: 'small ghost', title: 'Add to project', 'aria-label': 'Add to project', onclick: (e) => { e.stopPropagation(); addToProject({ type: 'scripture', ref }); } }, I('plus'))), { type: 'scripture', ref }));
      });
      if (!refs.length && !hits.length) out.append(h('div', { class: 'empty' }, 'Nothing found.'));
    }
    content.append(out);
  }

  // ---- verse lists: sermon set lists of Bible references
  async function tabVerseSets() {
    const sets = (await refreshVerseSets()).filter((s) => !q() || `${s.name} ${s.notes || ''}`.toLowerCase().includes(q().toLowerCase()));
    const nameIn = h('input', { type: 'text', class: 'ml', placeholder: 'New verse list name, e.g. Sunday sermon ⏎' });
    const make = async () => {
      const nm = nameIn.value.trim();
      if (!nm) { nameIn.focus(); return; }
      const set = await ctx.saveVerseSet?.(newVerseSet({ name: nm }));
      nameIn.value = '';
      await refreshVerseSets();
      openItem({ id: `vset:${set.id}`, type: 'verseset', setId: set.id });
    };
    nameIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); make(); } });
    const list = h('div', { class: 'dlist' });
    sets.forEach((s, i) => {
      const it = { id: `vset:${s.id}`, type: 'verseset', setId: s.id };
      list.append(h('div', { class: 'drow' + (state.open?.type === 'verseset' && state.open.setId === s.id ? ' on' : ''), 'data-first': i === 0 ? '' : null, onclick: () => openItem(it), ondblclick: () => openItem(it, true) },
        I('verseList'), h('span', { class: 'tx ml' }, s.name), h('span', { class: 'badge' }, `${s.items?.length || 0} verses`),
        h('button', { class: 'small primary', title: 'Show the first verse, then Next moves through the list', 'aria-label': 'Show', onclick: (e) => { e.stopPropagation(); openItem(it, true); } }, I('play')),
        h('button', { class: 'small ghost', title: 'Delete this verse list', 'aria-label': 'Delete this verse list', onclick: async (e) => { e.stopPropagation(); if (!confirm(`Delete the verse list “${s.name}”?`)) return; await ctx.deleteVerseSet?.(s.id); if (state.open?.setId === s.id) { state.open = null; state.list = null; drawStage(); } await refreshVerseSets(); drawTab(); } }, I('trash'))));
    });
    if (!sets.length) list.append(h('div', { class: 'empty' }, q() ? 'No verse list matches.' : 'No verse lists yet. Make one above, give it a name (e.g. “Sunday sermon”), then add the verses you will read. Click a verse to show it and use Next to move through the list.'));
    content.append(h('div', { class: 'dtools' }, nameIn, h('button', { class: 'small primary', onclick: make }, I('plus'), 'New verse list')), list);
  }

  async function mediaFiles() { return (await ctx.api.media.list()).sort().reverse(); }

  async function tabMedia() {
    const files = (await mediaFiles()).filter((n) => ['image', 'video'].includes(mediaKind(n)) && (!q() || mediaTitle(n).toLowerCase().includes(q().toLowerCase())));
    const cur = ctx.live.background;
    const dim = h('input', { type: 'range', min: 0, max: 0.85, step: 0.05, value: state.dim ?? 0.25, style: { width: '120px' }, oninput: () => { state.dim = +dim.value; if (cur && cur.type !== 'color') ctx.setBackground({ ...ctx.live.background, dim: state.dim }); } });
    const colors = ['#000000', '#0b1020', '#1d2b55', '#3a1c32', '#0f3b2e', '#ffffff', '#00b140'];
    content.append(h('div', { class: 'dtools' },
      h('button', { class: 'small primary', onclick: async () => { const n = await ctx.api.media.add('image'); if (n.length) drawTab(); } }, '+ Add images / videos'),
      h('span', { class: 'dim' }, 'or drop files here'), h('span', { class: 'sp' }),
      h('span', { class: 'dim' }, 'Colour:'), ...colors.map((c) => h('button', { class: 'swatch small-sw' + (cur?.type === 'color' && cur.color === c ? ' on' : ''), style: { background: c }, title: `Colour background ${c}`, onclick: () => ctx.setBackground({ type: 'color', color: c }) })),
      h('span', { class: 'dim' }, 'Dim'), dim));
    const grid = h('div', { class: 'media-grid' });
    files.forEach((n, i) => {
      const k = mediaKind(n);
      const thumb = k === 'video' ? h('video', { src: mediaUrl(n) + '#t=1', muted: true, preload: 'metadata' }) : h('img', { src: mediaUrl(n), loading: 'lazy' });
      const card = dragItem(h('div', { class: 'mcard' + (cur?.src === n ? ' live' : ''), 'data-first': i === 0 ? '' : null, title: `${mediaTitle(n)} — click to use as background`, onclick: () => showMedia(n) },
        thumb, k === 'video' ? h('span', { class: 'mbadge' }, 'Video') : null,
        h('div', { class: 'mcap' }, h('span', { class: 'tx' }, mediaTitle(n)),
          h('button', { class: 'small ghost', title: 'Add to project', 'aria-label': 'Add to project', onclick: (e) => { e.stopPropagation(); addToProject({ type: 'media', name: n }); } }, I('plus')),
          h('button', { class: 'small ghost', title: 'Delete from library', 'aria-label': 'Delete from library', onclick: async (e) => { e.stopPropagation(); if (confirm(`Delete ${mediaTitle(n)}?`)) { await ctx.api.media.delete(n); drawTab(); } } }, I('trash')))), { type: 'media', name: n });
      if (k === 'video') { card.onmouseenter = () => thumb.play().catch(() => {}); card.onmouseleave = () => thumb.pause(); }
      grid.append(card);
    });
    if (!files.length) grid.append(h('div', { class: 'empty' }, 'No images or videos yet. Add some, or drop files onto this panel. Click one to put it behind your slides.'));
    content.append(grid);
  }

  async function tabAudio() {
    const files = (await mediaFiles()).filter((n) => mediaKind(n) === 'audio');
    state.audioFiles = files;
    const shown = files.filter((n) => !q() || mediaTitle(n).toLowerCase().includes(q().toLowerCase()));
    const A = ctx.audio;
    const np = A.nowPlaying;
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const seek = h('input', { type: 'range', min: 0, max: np?.duration || 1, step: 0.5, value: np?.time || 0, class: 'grow', oninput: () => A.seek(+seek.value) });
    const timeEl = h('span', { class: 'mono' }, np ? `${fmt(np.time)} / ${fmt(np.duration)}` : '0:00');
    const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: A.volume, style: { width: '110px' }, oninput: () => A.setVolume(+vol.value) });
    const sink = h('select', { title: 'Sound output', onchange: () => A.setSink(sink.value) }, h('option', { value: '' }, 'Default speakers'));
    navigator.mediaDevices?.enumerateDevices?.().then((ds) => ds.filter((d) => d.kind === 'audiooutput' && d.deviceId !== 'default').forEach((d) => sink.append(h('option', { value: d.deviceId, selected: d.deviceId === A.sinkId }, d.label || 'Output device'))));
    const player = h('div', { class: 'player' },
      h('button', { onclick: () => A.prevTrack(), title: 'Previous', 'aria-label': 'Previous track' }, I('prev')),
      h('button', { class: 'primary', onclick: () => (np ? A.pause() : shown[0] && A.play(shown[0], { playlist: files })), title: 'Play / pause', 'aria-label': 'Play or pause' }, I(np?.playing ? 'pause' : 'play')),
      h('button', { onclick: () => A.nextTrack(), title: 'Next', 'aria-label': 'Next track' }, I('next')),
      h('button', { onclick: () => A.stopAll(), title: 'Fade out and stop (F4)', 'aria-label': 'Stop' }, I('stop')),
      h('div', { class: 'grow' }, h('div', { class: 'tx ml' }, np ? mediaTitle(np.name) : 'Nothing playing'), h('div', { class: 'row' }, seek, timeEl)),
      h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: A.loop, onchange: (e) => A.setLoop(e.target.checked) }), 'Loop'),
      I('volume'), vol, sink);
    content.append(h('div', { class: 'audio-wrap' }, h('div', { class: 'audio-main' }, player,
      h('div', { class: 'dtools' }, h('button', { class: 'small primary', onclick: async () => { const n = await ctx.api.media.add('audio'); if (n.length) drawTab(); } }, I('plus'), 'Add audio'),
        h('span', { class: 'dim' }, 'Clips under 30 seconds play as sound effects on top of the music.')),
      (() => {
        const l = h('div', { class: 'dlist' });
        shown.forEach((n, i) => l.append(h('div', { class: 'drow' + (np?.name === n ? ' playing' : ''), 'data-first': i === 0 ? '' : null, onclick: () => A.play(n, { playlist: files }) },
          I(np?.name === n && np.playing ? 'volume' : 'songs'), h('span', { class: 'tx ml' }, mediaTitle(n)),
          h('button', { class: 'small ghost', title: 'Add to project', 'aria-label': 'Add to project', onclick: (e) => { e.stopPropagation(); addToProject({ type: 'media', name: n }); } }, I('plus')),
          h('button', { class: 'small ghost', title: 'Delete', 'aria-label': 'Delete', onclick: async (e) => { e.stopPropagation(); if (confirm(`Delete ${mediaTitle(n)}?`)) { await ctx.api.media.delete(n); drawTab(); } } }, I('trash')))));
        if (!shown.length) l.append(h('div', { class: 'empty' }, 'No audio yet. Add songs, backing tracks or sound effects (MP3, WAV, M4A, OGG, FLAC).'));
        return l;
      })()), metronomePanel()));
    state.audioUi = { seek, timeEl };
  }

  function metronomePanel() {
    const M = ctx.audio.metro;
    const bpm = h('input', { type: 'number', min: 20, max: 300, value: M.bpm, style: { width: '74px' }, onchange: () => ctx.audio.metronome(M.on, { bpm: +bpm.value, restart: M.on }) });
    const beats = h('select', { onchange: () => ctx.audio.metronome(M.on, { beats: +beats.value, restart: M.on }) }, ...[2, 3, 4, 6, 8].map((n) => h('option', { value: n, selected: n === M.beats }, `${n}/4`)));
    return h('div', { class: 'metro card' }, h('h3', { style: { marginTop: 0 } }, 'Metronome'),
      h('div', { class: 'row' }, bpm, h('span', { class: 'dim' }, 'BPM'), beats),
      h('div', { class: 'row', style: { marginTop: '8px' } },
        h('button', { class: M.on ? 'toggle on' : 'primary', onclick: () => ctx.audio.metronome(!M.on, { bpm: +bpm.value, beats: +beats.value }) }, I(M.on ? 'stop' : 'play'), M.on ? 'Stop' : 'Start'),
        h('button', { onclick: () => { const b = ctx.audio.tap(); if (b) { bpm.value = b; ctx.audio.metronome(M.on, { bpm: b, restart: M.on }); } } }, 'Tap tempo')),
      h('div', { class: 'dim', style: { marginTop: '6px', fontSize: '12px' } }, 'Plays on this computer only (for the band’s in-ear mix, route this output to them).'));
  }

  // ---- overlays
  function tabOverlays() {
    const list = h('div', { class: 'dlist' });
    const shown = ctx.overlays.filter((o) => !q() || `${o.name} ${o.text || ''}`.toLowerCase().includes(q().toLowerCase()));
    shown.forEach((o, i) => {
      const on = ctx.live.overlayIds.includes(o.id);
      list.append(h('div', { class: 'drow' + (on ? ' on' : ''), 'data-first': i === 0 ? '' : null, onclick: () => ctx.toggleOverlay(o.id) },
        h('span', { class: 'switch' + (on ? ' on' : '') }), h('b', { class: 'ml' }, o.name || o.text || o.type),
        h('span', { class: 'badge' }, o.type), h('span', { class: 'dim' }, OVERLAY_POSITIONS[o.position] || ''), h('span', { class: 'tx ml dim' }, o.type === 'text' ? `${o.text || ''}${o.sub ? ' · ' + o.sub : ''}` : o.type === 'ticker' ? o.text : ''),
        h('button', { class: 'small ghost', title: 'Change it and place it on the screen', 'aria-label': 'Edit overlay', onclick: (e) => { e.stopPropagation(); ctx.show('design', { ov: o.id }); } }, I('edit')),
        h('button', { class: 'small ghost', onclick: async (e) => { e.stopPropagation(); if (confirm(`Delete overlay “${o.name}”?`)) { const copy = structuredClone(o); await ctx.api.overlays.delete(o.id); await ctx.refreshOverlays(); ctx.sendLive(); drawTab(); ctx.undoable(copy.name || 'overlay', async () => { await ctx.api.overlays.save(copy); await ctx.refreshOverlays(); if (state.tab === 'overlays') drawTab(); }); } } }, I('trash'))));
    });
    if (!shown.length) list.append(h('div', { class: 'empty' }, 'Overlays sit on top of everything: a speaker’s name, your logo in the corner, a scrolling announcement, a clock or a countdown. Create one with the buttons above.'));
    const tplSel = h('select', { class: 'small', onchange: async () => { const tpl = OVERLAY_TEMPLATES[+tplSel.value]; tplSel.value = ''; if (!tpl) return; const { label, category, ...o } = tpl; if (o.type === 'image' && !o.src) { overlayForm(o); return; } o.id = uid('ov'); if (o.type === 'qr') o.svg = await ctx.api.qr(o.qrText || 'https://example.org'); await ctx.api.overlays.save(o); await ctx.refreshOverlays(); drawTab(); ctx.toast(`Added “${o.name}” — click it to show, ✎ to change it`); } },
      h('option', { value: '' }, '+ Add from a template…'), ...OVERLAY_CATEGORIES.map((cat) => h('optgroup', { label: cat }, ...OVERLAY_TEMPLATES.map((x, i) => [x, i]).filter(([x]) => x.category === cat).map(([x, i]) => h('option', { value: i }, x.label)))));
    tplSel.value = '';
    content.append(h('div', { class: 'dtools' }, tplSel, h('button', { class: 'small', onclick: () => overlayForm({ type: 'text', name: '', text: '', position: 'lower' }) }, '+ Blank'), h('button', { class: 'small', title: 'Drag overlays to any place on the screen', onclick: () => ctx.show('design') }, I('sparkle'), 'Arrange on screen'), h('span', { class: 'sp' }), h('button', { class: 'small', onclick: () => ctx.clearOverlays() }, 'Turn all off (F3)')), list);
  }

  async function overlayForm(o) {
    const isNew = !o.id;
    const f = { position: 'br', color: '#ffffff', bg: 'rgba(8,12,28,0.85)', ...o };
    const images = (await mediaFiles()).filter((n) => mediaKind(n) === 'image');
    const el = (tag, key, attrs = {}) => h(tag, { ...attrs, value: f[key] ?? '', oninput: (e) => { f[key] = attrs.type === 'number' ? +e.target.value : e.target.value; } });
    const typeSel = h('select', { onchange: () => { f.type = typeSel.value; redraw(); } }, ...[['text', 'Text / name'], ['image', 'Image / logo'], ['ticker', 'Scrolling ticker'], ['clock', 'Clock'], ['timer', 'Timer']].map(([v, l]) => h('option', { value: v, selected: f.type === v }, l)));
    const posSel = h('select', { onchange: () => (f.position = posSel.value) }, ...Object.entries(OVERLAY_POSITIONS).map(([v, l]) => h('option', { value: v, selected: f.position === v }, l)));
    const box = h('div', { class: 'card ov-form' });
    function redraw() {
      box.innerHTML = '';
      const fields = [h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', {}, 'Name'), el('input', 'name', { type: 'text', class: 'ml' })), h('div', {}, h('label', {}, 'Type'), typeSel), h('div', {}, h('label', {}, 'Position'), posSel))];
      if (f.type === 'text') fields.push(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', {}, 'Main line'), el('input', 'text', { type: 'text', class: 'ml' })), h('div', { class: 'grow' }, h('label', {}, 'Second line'), el('input', 'sub', { type: 'text', class: 'ml' }))));
      if (f.type === 'ticker') fields.push(h('label', {}, 'Scrolling text'), el('input', 'text', { type: 'text', class: 'ml' }));
      if (f.type === 'timer') {
        const tsel = h('select', { onchange: () => (f.timerId = tsel.value) }, h('option', { value: '' }, '— choose a timer —'), ...ctx.timers.list.map((t) => h('option', { value: t.id, selected: f.timerId === t.id }, t.name)));
        fields.push(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', {}, 'Label above the time'), el('input', 'text', { type: 'text', class: 'ml' })), h('div', {}, h('label', {}, 'Timer (make one in the Timers tab)'), tsel)));
      }
      if (f.type === 'image') {
        const isel = h('select', { onchange: () => (f.src = isel.value) }, h('option', { value: '' }, images.length ? '— choose an image —' : 'Add images in the Media tab first'), ...images.map((n) => h('option', { value: n, selected: f.src === n }, mediaTitle(n))));
        fields.push(h('label', {}, 'Image'), isel);
      }
      fields.push(h('div', { class: 'row' },
        f.type !== 'image' ? h('div', {}, h('label', {}, 'Text colour'), el('input', 'color', { type: 'color' })) : null,
        f.type !== 'image' ? h('div', { class: 'grow' }, h('label', {}, 'Box colour (CSS, e.g. rgba(0,0,0,.6) or transparent)'), el('input', 'bg', { type: 'text' })) : null,
        h('div', {}, h('label', {}, 'Size (px)'), el('input', 'size', { type: 'number', min: 16, max: 600, style: { width: '90px' } }))));
      fields.push(h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { class: 'primary', onclick: async () => {
          if (!f.name) f.name = f.text || f.type;
          if (!f.id) f.id = uid('ov');
          await ctx.api.overlays.save(f); await ctx.refreshOverlays(); ctx.sendLive(); drawTab();
          if (isNew) ctx.toast('Overlay saved. Click it to switch it on.');
        } }, 'Save overlay'),
        h('button', { onclick: () => drawTab() }, 'Cancel')));
      box.append(...fields.filter(Boolean));
    }
    redraw();
    content.innerHTML = '';
    content.append(h('div', { class: 'pad' }, h('h3', { style: { marginTop: 0 } }, isNew ? 'New overlay' : 'Edit overlay'), box));
  }

  // ---- timers
  function tabTimers() {
    const T = ctx.timers;
    const list = h('div', { class: 'dlist' });
    T.list.forEach((t) => {
      const ov = ctx.overlays.find((o) => o.type === 'timer' && o.timerId === t.id);
      const onScreen = ov && ctx.live.overlayIds.includes(ov.id);
      list.append(h('div', { class: 'drow timer-row' },
        h('span', { class: 'tval mono', 'data-timer-id': t.id }, T.display(t.id)),
        h('b', { class: 'ml' }, t.name), h('span', { class: 'dim' }, t.type === 'until' ? `until ${t.until}` : t.type === 'up' ? 'stopwatch' : `${t.minutes} min`),
        h('span', { class: 'sp' }),
        t.type !== 'until' ? h('button', { class: 'small ' + (T.isRunning(t.id) ? '' : 'primary'), onclick: () => { T.toggle(t.id); drawTab(); } }, I(T.isRunning(t.id) ? 'pause' : 'play'), T.isRunning(t.id) ? 'Pause' : 'Start') : null,
        t.type !== 'until' ? h('button', { class: 'small', onclick: () => { T.reset(t.id); drawTab(); } }, I('refresh'), 'Reset') : null,
        h('button', { class: 'small' + (onScreen ? ' toggle on' : ''), title: 'Show this timer on the projector', onclick: async () => {
          let o = ov;
          if (!o) { o = { id: uid('ov'), type: 'timer', name: t.name, text: t.label || '', timerId: t.id, position: 'center', size: 160, color: '#ffffff', bg: 'transparent' }; await ctx.api.overlays.save(o); await ctx.refreshOverlays(); }
          ctx.toggleOverlay(o.id); drawTab();
        } }, onScreen ? 'On screen' : 'Show on screen'),
        h('label', { class: 'inline', title: 'Show on the stage display' }, h('input', { type: 'checkbox', checked: !!t.stage, onchange: async (e) => { await T.save({ ...t, stage: e.target.checked }); } }), 'Stage'),
        h('button', { class: 'small ghost', 'aria-label': 'Delete timer', onclick: async () => { if (confirm(`Delete timer “${t.name}”?`)) { await T.remove(t.id); drawTab(); } } }, I('trash'))));
    });
    if (!T.list.length) list.append(h('div', { class: 'empty' }, 'Make a countdown for the start of the service, a timer for the sermon, or a stopwatch.'));
    const name = h('input', { type: 'text', class: 'ml', placeholder: 'Name (e.g. Service starts)', style: { width: '200px' } });
    const type = h('select', {}, ...Object.entries(TIMER_TYPES).map(([v, l]) => h('option', { value: v }, l)));
    const mins = h('input', { type: 'number', value: 5, min: 0, step: 0.5, style: { width: '70px' }, title: 'Minutes' });
    const until = h('input', { type: 'time', value: '10:00', style: { width: '110px' } });
    const label = h('input', { type: 'text', class: 'ml', placeholder: 'Text shown above (optional)', style: { width: '200px' } });
    const sync = () => { mins.style.display = type.value === 'countdown' ? '' : 'none'; until.style.display = type.value === 'until' ? '' : 'none'; };
    type.onchange = sync; sync();
    content.append(h('div', { class: 'dtools' }, name, type, mins, until, label,
      h('button', { class: 'small primary', onclick: async () => { await T.save({ id: uid('tm'), name: name.value.trim() || TIMER_TYPES[type.value], type: type.value, minutes: +mins.value || 5, until: until.value, label: label.value.trim() }); drawTab(); } }, '+ Add timer')), list);
  }

  // ---- themes & transitions
  function tabThemes() {
    const cur = ctx.settings.theme?.name;
    const PACK_STILL = 'Slide pack · Still', PACK_MOVING = 'Slide pack · Moving';
    const cats = ['Mine', ...LOOK_CATEGORIES, PACK_STILL, PACK_MOVING];
    state.lookCat ||= 'Worship';
    const grid = h('div', { class: 'thumbs theme-grid' });
    const render = (list) => list.forEach((p) => {
      const mon = h('div', { class: 'monitor' });
      grid.append(h('div', { class: 'thumb' + (cur === p.name ? ' sel' : ''), title: 'Click to use this look · double-click to change it in the designer', onclick: async () => {
        await ctx.api.settings.set({ theme: { ...p } }); await ctx.reloadSettings(); ctx.sendLive(); drawTab();
      }, ondblclick: () => ctx.show('design') } , mon, h('div', { class: 'cap' }, h('span', {}, p.name), h('span', {}, cur === p.name ? 'In use' : ''))));
      ctx.lazyMonitor(mon, () => ({ kind: 'song', theme: fullTheme(p), content: { lines: ['യേശു എന്റെ ഇടയൻ', 'The Lord is my shepherd'] } }));
    });
    if (state.lookCat === 'Mine') ctx.api.looks.list().then((l) => { if (!l.length) grid.append(h('div', { class: 'empty' }, 'Save looks from the designer to see them here.')); render(l); });
    else if (state.lookCat === PACK_STILL) render(SLIDE_PACK.filter((x) => x.kind === 'static').map((x) => x.theme));
    else if (state.lookCat === PACK_MOVING) render(SLIDE_PACK.filter((x) => x.kind === 'motion').map((x) => x.theme));
    else render(LOOK_TEMPLATES.filter((x) => x.category === state.lookCat));
    const tr = cleanTransition(ctx.settings.transition);
    const trSel = h('select', { title: 'How the next slide comes in' }, ...Object.entries(TRANSITIONS).map(([v, l]) => h('option', { value: v, selected: tr.type === v }, l)));
    const trMs = h('input', { type: 'range', min: 0, max: 2000, step: 50, value: tr.ms, class: 'tr-range', title: 'Transition length' });
    const trVal = h('span', { class: 'tr-val mono' }, `${tr.ms} ms`);
    trMs.oninput = () => { trVal.textContent = `${trMs.value} ms`; };
    const saveTr = async () => { await ctx.api.settings.set({ transition: { type: trSel.value, ms: +trMs.value || 0 } }); await ctx.reloadSettings(); ctx.sendLive(); };
    trSel.onchange = saveTr; trMs.onchange = saveTr;
    const trQuick = h('div', { class: 'tr-presets' }, ...Object.entries(TRANSITION_PRESETS).map(([name, ms]) => h('button', { class: 'small', title: `${ms} ms`, onclick: () => { trMs.value = ms; trVal.textContent = `${ms} ms`; saveTr(); } }, name[0].toUpperCase() + name.slice(1))));
    const trCtl = h('div', { class: 'tr-ctl' }, h('b', {}, 'Transition'), trSel, trMs, trVal, trQuick);
    const catSel = h('select', { onchange: () => { state.lookCat = catSel.value; persist(); drawTab(); } }, ...cats.map((c) => h('option', { value: c }, c === 'Mine' ? 'My looks' : c)));
    catSel.value = state.lookCat;
    content.append(h('div', { class: 'dtools' }, catSel, trCtl, h('span', { class: 'sp' }), h('button', { class: 'small primary', onclick: () => ctx.show('design') }, I('sparkle'), 'Open designer')), grid);
  }

  // ---- live beam (detections)
  function tabBeam() {
    const L = ctx.listening;
    content.append(h('div', { class: 'dtools' },
      h('button', { class: L.running ? 'toggle on' : 'primary', onclick: async () => { if (L.running) await L.stop(); else await L.start(localStorage.getItem('deepam-mic') || undefined); drawTab(); } }, I(L.running ? 'stop' : 'mic'), L.running ? 'Stop listening' : 'Start listening'),
      h('span', { class: 'dim' }, L.running ? `Listening · ${L.device === 'webgpu' ? 'GPU' : 'CPU'}` : 'Detected verses appear here while you listen.'),
      h('span', { class: 'sp' }), h('button', { class: 'small', onclick: () => ctx.show('live') }, 'Open Live Beam')));
    const list = h('div', { class: 'dlist' });
    ctx.detections.slice(0, 30).forEach((d, i) => list.append(h('div', { class: 'drow', 'data-first': i === 0 ? '' : null, onclick: () => ctx.goLive(d.item, d.list || null) },
      h('b', {}, d.label), h('span', { class: `conf ${d.confidence >= 0.85 ? 'hi' : d.confidence >= 0.6 ? 'mid' : 'lo'}` }, `${Math.round(d.confidence * 100)}%`), h('span', { class: 'badge' }, d.kind),
      h('span', { class: 'tx ml dim' }, d.item?.short || ''),
      d.ref ? h('button', { class: 'small ghost', onclick: (e) => { e.stopPropagation(); openItem({ id: `ref:${JSON.stringify(d.ref)}`, type: 'scripture', ref: d.ref }); } }, 'Open') : null)));
    const tail = ctx.transcript.slice(-2).map((s) => s.text).join(' ');
    if (tail) content.append(h('div', { class: 'beam-tail ml' }, '“', tail, '”'));
    if (!ctx.detections.length) list.append(h('div', { class: 'empty' }, 'No verses detected yet.'));
    content.append(list);
  }

  // ------------------------------------------------------------------ live updates
  offs.push(ctx.on('live', () => { if (state.list) { stage.querySelectorAll('.cue.live').forEach((x) => x.classList.remove('live')); if (isLiveList() && ctx.live.program) { const el = stage.querySelectorAll('.cue')[ctx.live.list.index]; el?.classList.add('live'); el?.scrollIntoView({ block: 'nearest' }); } } if (state.open?.type === 'verseset' && isLiveList()) stage.querySelectorAll('.vs-row-main').forEach((x, i) => x.classList.toggle('live', i === ctx.live.list.index && !!ctx.live.program)); }));
  offs.push(ctx.on('songs', () => { if (state.tab === 'songs') drawTab(); if (state.open?.type === 'song') openItem(state.open); else drawRunSheet(); }));
  offs.push(ctx.on('overlays', () => { if (state.tab === 'overlays') drawTab(); }));
  offs.push(ctx.on('recent', () => { if (!state.open) drawStage(); }));
  offs.push(ctx.on('auto', () => { const old = document.querySelector('.cue-head .auto-ctl'); if (old && state.list) old.replaceWith(autoControl(state.list)); }));
  offs.push(ctx.on('output', () => {
    const sig = `${JSON.stringify(ctx.live.background)}|${ctx.live.overlayIds.join(',')}`;
    if (sig === state.layerSig) return;
    state.layerSig = sig;
    if ((state.tab === 'overlays' || state.tab === 'media' || state.tab === 'timers') && !content.querySelector('.ov-form')) drawTab();
  }));
  offs.push(ctx.on('detection', () => { if (state.tab === 'beam') drawTab(); }));
  offs.push(ctx.on('audio', () => {
    if (state.tab !== 'audio') return;
    const np = ctx.audio.nowPlaying, ui = state.audioUi;
    // cheap update for the progress bar; full redraw when the track or play state changes
    const sig = `${np?.name}|${np?.playing}|${ctx.audio.metro.on}|${ctx.audio.loop}`;
    if (sig !== state.audioSig) { state.audioSig = sig; drawTab(); return; }
    if (ui && np) { ui.seek.max = np.duration || 1; if (document.activeElement !== ui.seek) ui.seek.value = np.time; ui.timeEl.textContent = `${Math.floor(np.time / 60)}:${String(Math.floor(np.time % 60)).padStart(2, '0')} / ${Math.floor(np.duration / 60)}:${String(Math.floor(np.duration % 60)).padStart(2, '0')}`; }
  }));
  offs.push(ctx.on('tick', () => { content.querySelectorAll('[data-timer-id]').forEach((el) => (el.textContent = ctx.timers.display(el.dataset.timerId))); }));
  offs.push(ctx.on('focus-search', () => { search.focus(); search.select(); }));
  offs.push(ctx.on('verseSets', () => { if (state.tab === 'versesets') drawTab(); }));
  // quick search (Ctrl/⌘ K) opens songs and verses here, like clicking them in the library
  offs.push(ctx.on('open-item', ({ it, live }) => openItem(it, live)));
  offs.push(ctx.on('open-online', (q) => { state.tab = 'online'; persist(); drawTabs(); search.value = q; state.query = q; drawTab(); setTimeout(() => ctx.emit('online-search', q), 0); }));
  offs.push(ctx.on('timers', () => { if (state.tab === 'timers') drawTab(); }));

  drawTabs();
  drawTab();
  drawStage();
  loadProjects();
  refreshVerseSets();
}

export function unmount() { offs.forEach((f) => f()); offs = []; }
export function onShow() {}
