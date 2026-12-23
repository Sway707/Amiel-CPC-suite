// Slides: turn sermon notes into slides (offline rules or AI), edit them, present them.
import { generateSlides } from '../../../shared/slidegen.js';
import { LOOK_TEMPLATES } from '../../../shared/templates.js';
import { SLIDE_PACK } from '../../../shared/slidepack.js';
import { uid } from '../../../shared/songs.js';
import { findReferences, formatRef } from '../../../shared/bible.js';
import { THEME_PRESETS } from '../../../shared/render.js';
import { attachManglish, thumbGrid, debounce } from './util.js';
import { ico } from '../icons.js';

export const id = 'slides';
export const icon = '🖼';

let ctx, h, t, offs = [];
let pres = null, sel = 0, all = [];

const SAMPLE = `# The Armour of God
## Stand firm
- Be strong in the Lord
- Put on the whole armour
- Stand against the schemes of the devil
Ephesians 6:10-11
> Our strength is not our own — it is His.
## The belt of truth
- Truth holds everything together
എഫെസ്യർ 6:14
`;

let openById = () => {};
let myLooks = [];

export function mount(el, c) {
  c.api.looks.list().then((l) => { myLooks = l; });
  ctx = c; h = c.h; t = c.t;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const list = h('div', { class: 'list scroll' });
  const body = h('div', { class: 'scroll' });
  el.append(
    h('div', { class: 'view-head' }, h('h2', {}, t('slides')), h('span', { class: 'sp' }),
      h('button', { onclick: () => ctx.show('design', 'templates'), title: 'Welcome, offering, communion, Christmas, Easter, Malayalam slides…' }, I('sparkle'), 'From a template'),
      h('button', { onclick: () => open({ id: uid('pres'), title: 'New sermon', notes: SAMPLE, slides: [], created: Date.now() }) }, '+ New presentation')),
    h('div', { class: 'view-body' },
      h('div', { class: 'pane', style: { width: '240px', flex: 'none' } }, list),
      h('div', { class: 'pane', style: { flex: '1' } }, body)),
  );

  async function loadList() {
    all = (await ctx.api.presentations.list()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    list.innerHTML = '';
    if (!all.length) list.append(h('div', { class: 'empty' }, 'No presentations yet.'));
    for (const p of all) list.append(h('div', { class: 'it' + (pres?.id === p.id ? ' sel' : ''), onclick: () => open(p) }, h('div', { class: 'grow' }, h('div', { class: 't1 ml' }, p.title), h('div', { class: 't2' }, `${(p.slides || []).length} slides · ${new Date(p.updated || p.created).toLocaleDateString()}`))));
  }

  async function save() {
    pres = await ctx.api.presentations.save(pres);
    await loadList();
  }
  const autosave = debounce(save, 800);

  function open(p) { pres = JSON.parse(JSON.stringify(p)); sel = 0; draw(); loadList(); }
  openById = async (id) => { const p = (await ctx.api.presentations.list()).find((x) => x.id === id); if (p) open(p); };

  function draw() {
    body.innerHTML = '';
    if (!pres) { body.append(h('div', { class: 'empty' }, 'Create a presentation, paste the sermon notes, and generate slides. Scripture references (English or Malayalam) become verse slides automatically.')); return; }
    const title = h('input', { type: 'text', class: 'ml', value: pres.title, oninput: () => { pres.title = title.value; autosave(); } });
    const notes = h('textarea', { class: 'ml', rows: 10, value: pres.notes || '', oninput: () => { pres.notes = notes.value; autosave(); } });
    const mang = h('input', { type: 'checkbox', checked: localStorage.getItem('deepam-manglish') === '1' });
    attachManglish(notes, () => mang.checked);
    const aiLang = h('select', { style: { width: '150px' } }, h('option', { value: 'en' }, 'English'), h('option', { value: 'ml' }, 'മലയാളം'), h('option', { value: 'both' }, 'English + മലയാളം'));
    aiLang.value = ctx.settings.aiLanguage || 'en';
    const packLooks = SLIDE_PACK.map((x) => x.theme);
    const looks = [...LOOK_TEMPLATES, ...packLooks, ...myLooks];
    const packGroup = (kind, label) => h('optgroup', { label }, ...SLIDE_PACK.filter((x) => x.kind === kind).map((x) => h('option', { value: looks.indexOf(x.theme) }, `${String(x.no).padStart(2, '0')} · ${x.name}`)));
    const themeSel = h('select', { style: { width: '220px' }, title: 'Look for this presentation', onchange: () => { if (themeSel.value === 'keep') return; pres.theme = themeSel.value === '' ? null : looks[+themeSel.value]; autosave(); draw(); } },
      h('option', { value: '' }, 'Look: same as the main look'),
      myLooks.length ? h('optgroup', { label: 'My looks' }, ...myLooks.map((th) => h('option', { value: looks.indexOf(th) }, th.name))) : null,
      ...[...new Set(LOOK_TEMPLATES.map((x) => x.category))].map((cat) => h('optgroup', { label: cat }, ...LOOK_TEMPLATES.filter((x) => x.category === cat).map((th) => h('option', { value: looks.indexOf(th) }, th.name)))),
      packGroup('static', `Slide pack · Still (${SLIDE_PACK.filter((x) => x.kind === 'static').length})`),
      packGroup('motion', `Slide pack · Moving (${SLIDE_PACK.filter((x) => x.kind === 'motion').length})`));
    themeSel.value = pres.theme ? String(looks.findIndex((x) => x.name === pres.theme.name)) : '';
    if (pres.theme && themeSel.value === '-1') { themeSel.append(h('option', { value: 'keep' }, pres.theme.name)); themeSel.value = 'keep'; }

    const genOffline = () => {
      if ((pres.slides || []).length && !confirm('Replace the current slides?')) return;
      pres.slides = generateSlides(pres.notes, { bible: ctx.primaryBible() });
      sel = 0; save(); draw();
    };
    const genAI = async (btn) => {
      if ((pres.slides || []).length && !confirm('Replace the current slides?')) return;
      btn.disabled = true; btn.textContent = 'Designing slides…';
      try {
        const out = await ctx.api.ai.slides({ notes: pres.notes, language: aiLang.value });
        pres.slides = out.map((s) => {
          const base = { id: uid('sl'), type: s.type, title: s.title, subtitle: s.subtitle, body: s.body, items: s.items, attribution: s.attribution };
          if (s.type === 'verse') {
            const r = findReferences(s.reference, { bible: ctx.primaryBible() })[0];
            if (r) return { ...base, ref: { book: r.book, chapter: r.chapter, verse: r.verse || 1, verseEnd: r.verseEnd || null } };
            return { ...base, type: 'text', body: s.reference };
          }
          return base;
        });
        sel = 0; await save(); draw();
      } catch (e) { ctx.toast(e.message, true); btn.disabled = false; btn.replaceChildren(I('sparkle'), document.createTextNode(t('generateAI'))); }
    };
    const presentAll = (fromSel = false) => { const l = ctx.presentationItems(pres); if (!l.items.length) return; ctx.goLive(l.items[fromSel ? sel : 0], l); };

    body.append(h('div', { class: 'pad' },
      h('div', { class: 'row' }, h('div', { class: 'grow' }, title), themeSel,
        h('button', { class: 'primary', onclick: () => presentAll(false) }, I('play'), t('present')),
        h('button', { class: 'danger', onclick: async () => { if (!confirm('Delete this presentation?')) return; const copy = structuredClone(pres); await ctx.api.presentations.delete(pres.id); pres = null; draw(); loadList(); ctx.undoable(copy.title || 'presentation', async () => { await ctx.api.presentations.save(copy); loadList(); }); } }, t('delete'))),
      h('label', {}, 'Sermon notes —  # title  ·  ## point  ·  - bullet  ·  > quote  ·  a reference on its own line (John 3:16 / യോഹന്നാൻ 3:16) becomes a verse slide'),
      notes,
      h('div', { class: 'row wrap', style: { marginTop: '8px' } },
        h('button', { onclick: genOffline }, I('slides'), t('generate')),
        h('button', { onclick: (e) => genAI(e.currentTarget), title: 'Uses the AI service set up in Settings → Speech & AI' }, I('sparkle'), t('generateAI')), aiLang,
        h('span', { class: 'sp' }), h('label', { class: 'inline' }, mang, t('manglish')),
        h('button', { onclick: () => addSlide('title') }, '+ Title'), h('button', { onclick: () => addSlide('bullets') }, '+ Points'),
        h('button', { onclick: () => addSlide('verse') }, '+ Verse'), h('button', { onclick: () => addSlide('quote') }, '+ Quote'), h('button', { onclick: () => addSlide('text') }, '+ Text'),
        h('button', { onclick: addImage }, '+ Image')),
    ));

    const l = ctx.presentationItems(pres);
    const liveIdx = ctx.live.list?.source?.id === pres.id ? ctx.live.list.index : -1;
    body.append(thumbGrid(ctx, l.items, {
      selected: sel, live: liveIdx,
      captions: (it, i) => `${i + 1} · ${pres.slides[i].type}`,
      onClick: (it, i) => { sel = i; ctx.setPreview(it, l); draw(); },
      onDbl: (it) => ctx.goLive(it, l),
    }));
    if (pres.slides[sel]) body.append(slideEditor(pres.slides[sel]));
  }

  function addSlide(type) {
    const s = { id: uid('sl'), type, title: type === 'title' ? 'Title' : type === 'bullets' ? 'Point' : '', items: type === 'bullets' ? ['First point'] : [], body: type === 'quote' || type === 'text' ? 'Text' : '', attribution: '' };
    if (type === 'verse') s.ref = { book: 42, chapter: 3, verse: 16, verseEnd: null };
    pres.slides.splice(sel + 1, 0, s);
    sel = Math.min(sel + 1, pres.slides.length - 1);
    save(); draw();
  }
  async function addImage() {
    const names = await ctx.api.media.add('image');
    for (const n of names) pres.slides.splice(++sel, 0, { id: uid('sl'), type: 'image', src: n });
    sel = Math.min(sel, pres.slides.length - 1);
    save(); draw();
  }

  function slideEditor(s) {
    const box = h('div', { class: 'pad slide-form' }, h('h3', {}, `Slide ${sel + 1}`));
    const upd = debounce(() => { save(); const l = ctx.presentationItems(pres); ctx.setPreview(l.items[sel], l); redrawThumb(); }, 300);
    const field = (label, key, multiline = false) => {
      const inp = multiline ? h('textarea', { class: 'ml', rows: 3, value: s[key] || '' }) : h('input', { type: 'text', class: 'ml', value: s[key] || '' });
      inp.addEventListener('input', () => { s[key] = inp.value; upd(); });
      return h('div', {}, h('label', {}, label), inp);
    };
    const type = h('select', { onchange: () => { s.type = type.value; if (s.type === 'verse' && !s.ref) s.ref = { book: 42, chapter: 3, verse: 16 }; save(); draw(); } }, ...['title', 'bullets', 'verse', 'quote', 'text', 'image'].map((x) => h('option', { value: x }, x)));
    type.value = s.type;
    box.append(h('div', { class: 'row' }, h('div', { style: { width: '160px' } }, h('label', {}, 'Type'), type), h('span', { class: 'sp' }),
      h('button', { title: 'Move up', 'aria-label': 'Move up', onclick: () => move(-1) }, I('up')), h('button', { title: 'Move down', 'aria-label': 'Move down', onclick: () => move(1) }, I('down')),
      h('button', { onclick: () => { pres.slides.splice(sel + 1, 0, { ...JSON.parse(JSON.stringify(s)), id: uid('sl') }); sel++; save(); draw(); } }, 'Duplicate'),
      h('button', { class: 'danger', onclick: () => { pres.slides.splice(sel, 1); sel = Math.max(0, sel - 1); save(); draw(); } }, t('delete'))));
    if (s.type === 'title') {
      box.append(field('Title', 'title'), field('Subtitle', 'subtitle'), field('Small line above the title (church name)', 'eyebrow'), field('Small line below the title (vision, year)', 'footer'));
      const sz = h('input', { type: 'number', min: 24, max: 260, step: 2, value: s.titleSize || '', placeholder: 'The look’s size', style: { width: '130px' } });
      sz.addEventListener('input', () => { const v = +sz.value; if (v > 0) s.titleSize = Math.max(24, Math.min(260, Math.round(v))); else delete s.titleSize; upd(); });
      box.append(h('div', {}, h('label', {}, 'Title size in px (empty = the look’s size)'), sz));
    }
    if (s.type === 'bullets') {
      box.append(field('Heading', 'title'));
      const items = h('textarea', { class: 'ml', rows: 4, value: (s.items || []).join('\n') });
      items.addEventListener('input', () => { s.items = items.value.split('\n').filter((x) => x.trim()); upd(); });
      box.append(h('label', {}, 'Points (one per line)'), items);
    }
    if (s.type === 'quote') box.append(field('Quote', 'body', true), field('Attribution', 'attribution'));
    if (s.type === 'text') box.append(field('Text', 'body', true));
    if (s.type === 'verse') {
      const inp = h('input', { type: 'text', class: 'ml', value: s.ref ? formatRef(s.ref, ctx.primaryBible().lang) : '' });
      const info = h('div', { class: 'muted' });
      inp.addEventListener('input', () => {
        const r = findReferences(inp.value, { bible: ctx.primaryBible() })[0];
        if (r) { s.ref = { book: r.book, chapter: r.chapter, verse: r.verse || 1, verseEnd: r.verseEnd || null }; info.textContent = `✓ ${formatRef(s.ref)}`; upd(); } else info.textContent = 'Not recognised yet';
      });
      box.append(h('label', {}, 'Reference (English or Malayalam)'), inp, info);
    }
    return box;
  }
  function move(d) {
    const j = sel + d;
    if (j < 0 || j >= pres.slides.length) return;
    [pres.slides[sel], pres.slides[j]] = [pres.slides[j], pres.slides[sel]];
    sel = j; save(); draw();
  }
  function redrawThumb() {
    const th = body.querySelectorAll('.thumb .monitor')[sel];
    if (th) ctx.renderMonitor(th, ctx.itemState(ctx.slideItem(pres.slides[sel], pres)));
  }

  offs = [ctx.on('live', () => { if (pres && ctx.live.list?.source?.id === pres.id) body.querySelectorAll('.thumb').forEach((th, i) => th.classList.toggle('live', i === ctx.live.list.index)); })];
  loadList().then(() => { if (!pres && all[0]) open(all[0]); else draw(); });
}

export function unmount() { offs.forEach((f) => f()); offs = []; }
export function onShow(arg) { if (arg) openById(arg); }
