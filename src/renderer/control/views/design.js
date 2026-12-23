// Design: the look of the screen. Pick a church template, then change anything — background, text,
// where the words sit — and drag overlays, logos and the text area to where you want them.
import { fullTheme, FONT_STACKS, ML_FONTS, EN_FONTS, BG_PATTERNS, OVERLAY_POSITIONS, OVERLAY_STYLES, POSITION_XY, MOTION_STYLES, motionStyleOf } from '../../../shared/render.js';
import { LOOK_TEMPLATES, LOOK_CATEGORIES, OVERLAY_TEMPLATES, OVERLAY_CATEGORIES, SLIDE_TEMPLATES, SLIDE_CATEGORIES } from '../../../shared/templates.js';
import { uid } from '../../../shared/songs.js';
import { SLIDE_PACK, STATIC_PACK, MOTION_PACK, PACK_FAMILIES, PACK_FONTS, PACK_LAYOUT_OPTIONS, PACK_TEXT_DEFAULT, PACK_DEFAULT_ID, packById, applyPackTheme, packTitleSlide, packState } from '../../../shared/slidepack.js';
import { mediaKind, mediaTitle } from '../audio.js';
import { debounce } from './util.js';

export const id = 'design';
export const icon = '✦';

const TARGETS = { theme: 'Everything (main look)', songTheme: 'Songs only', scriptureTheme: 'Bible passages only' };
const ML_JN316 = 'തന്റെ ഏകജാതനായ പുത്രനിൽ വിശ്വസിക്കുന്ന ഏവനും നശിച്ചുപോകാതെ നിത്യജീവൻ പ്രാപിക്കേണ്ടതിന്നു ദൈവം അവനെ നൽകുവാൻ തക്കവണ്ണം ലോകത്തെ സ്നേഹിച്ചു.';
const EN_JN316 = 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.';
const SAMPLES = {
  song: { kind: 'song', label: 'Song', content: { lines: ['യേശുവേ നിൻ സ്നേഹം എത്ര വലിയത്', 'നിന്റെ കൃപ എത്ര മധുരം'], translation: ['How great is Your love, O Lord', 'How sweet is Your grace'] } },
  scripture: { kind: 'scripture', label: 'Bible', content: { ref: 'John 3:16', refAlt: 'യോഹന്നാൻ 3:16', version: 'KJV', verses: [{ v: 16, text: EN_JN316 }], parallel: [{ v: 16, text: ML_JN316 }] } },
  ml: { kind: 'scripture', label: 'Malayalam', content: { ref: 'യോഹന്നാൻ 3:16', refAlt: 'John 3:16', version: 'സത്യവേദപുസ്തകം', verses: [{ v: 16, text: ML_JN316 }], parallel: [{ v: 16, text: EN_JN316 }] } },
  slide: { kind: 'slide', label: 'Slide', content: { type: 'title', title: 'Welcome · സ്വാഗതം', subtitle: 'We are glad you are here' } },
};
const BOX_PRESETS = { Full: { x: 0, y: 0, w: 100, h: 100 }, 'Lower third': { x: 4, y: 60, w: 92, h: 38 }, 'Top half': { x: 0, y: 0, w: 100, h: 55 }, 'Left side': { x: 0, y: 0, w: 58, h: 100 }, 'Right side': { x: 42, y: 0, w: 58, h: 100 }, 'Centre card': { x: 12, y: 14, w: 76, h: 72 } };

let ctx, h, offs = [];
const PACK_TEXT_KEY = 'deepam-pack-text';
const loadPackText = () => { try { return { ...PACK_TEXT_DEFAULT, ...(JSON.parse(localStorage.getItem(PACK_TEXT_KEY) || '{}') || {}) }; } catch { return { ...PACK_TEXT_DEFAULT }; } };
const savePackText = debounce(() => { try { localStorage.setItem(PACK_TEXT_KEY, JSON.stringify(S.packText)); } catch { /* private mode */ } }, 300);
const defaultPackCustom = (item) => ({ font: item.theme.fontFamily, titleSize: item.theme.maxFontSize, color: item.theme.color, speed: item.theme.bg.motionSpeed || 1, layout: item.theme.pack.layout, plain: false, plainSize: 64 });
const packCustomFor = (item) => ({ ...defaultPackCustom(item), ...(S.packEdits[item.id] || {}) });
const S = { mode: 'design', target: 'theme', sample: 'song', th: null, dirty: false, sel: null, cat: 'Worship', ovCat: 'Names', slCat: 'Sunday', showOv: new Set(), liveEdit: false,
  packKind: 'static', packFamily: 'All', packSel: PACK_DEFAULT_ID, packPreview: 'title', packText: loadPackText(), packCustom: null, packEdits: {}, packCtl: null };

export function mount(el, c) {
  ctx = c; h = c.h;
  S.th = fullTheme(ctx.settings[S.target] || ctx.settings.theme);
  S.showOv = new Set(ctx.live.overlayIds);
  S.packText = loadPackText();
  if (!localStorage.getItem(PACK_TEXT_KEY) && ctx.settings?.churchName) S.packText.eyebrow = ctx.settings.churchName;
  if (!S.packCustom) S.packCustom = packCustomFor(packById(S.packSel));
  const root = h('div', { class: 'design' });
  el.append(root);
  S.root = root;
  draw();
  offs.push(ctx.on('overlays', () => { if (S.mode === 'design') { renderCanvas(); if (S.sel?.type === 'ov') drawInspector(); } }));
}
export function unmount() { offs.forEach((f) => f()); offs = []; }
export function onShow(arg) {
  if (arg?.ov) { S.mode = 'design'; S.showOv.add(arg.ov); S.sel = { type: 'ov', id: arg.ov }; draw(); }
  else if (arg && ['design', 'templates', 'pack', 'mine'].includes(arg)) { S.mode = arg; draw(); }
}

// ------------------------------------------------------------------ frame
function draw() {
  const r = S.root;
  r.innerHTML = '';
  const modes = { templates: 'Templates', design: 'Designer', pack: 'Slide pack', mine: 'My looks' };
  const tsel = h('select', { title: 'Which content this look is for', onchange: () => { if (S.dirty && !confirm('Leave your unsaved changes?')) { tsel.value = S.target; return; } S.target = tsel.value; S.th = fullTheme(ctx.settings[S.target] || ctx.settings.theme); S.dirty = false; draw(); } },
    ...Object.entries(TARGETS).map(([k, v]) => h('option', { value: k }, v + (k !== 'theme' && !ctx.settings[k] ? ' (uses main look)' : ''))));
  tsel.value = S.target;
  r.append(h('div', { class: 'view-head' },
    h('h2', {}, 'Design'),
    h('div', { class: 'seg' }, ...Object.entries(modes).map(([k, v]) => h('button', { class: S.mode === k ? 'on' : '', onclick: () => { S.mode = k; draw(); } }, v))),
    h('span', { class: 'sp' }),
    h('label', { class: 'muted', style: { fontSize: '12px' } }, 'Look for'), tsel,
    S.target !== 'theme' && ctx.settings[S.target] ? h('button', { class: 'small ghost', title: 'Use the main look for this content again', onclick: async () => { await save(null); S.th = fullTheme(ctx.settings.theme); draw(); } }, 'Use main look') : null,
    S.mode !== 'pack' ? h('button', { class: 'primary' + (S.dirty ? ' pulse' : ''), onclick: () => save(S.th) }, S.dirty ? 'Apply look (unsaved)' : 'Apply look') : null));
  const body = h('div', { class: 'design-body' });
  r.append(body);
  if (S.mode === 'templates') drawTemplates(body);
  else if (S.mode === 'mine') drawMine(body);
  else if (S.mode === 'pack') drawPack(body);
  else drawDesigner(body);
}

async function save(theme) {
  const patch = { [S.target]: theme ? { ...theme } : null };
  if (S.target === 'theme' && !theme) return;
  await ctx.api.settings.set(patch);
  await ctx.reloadSettings();
  ctx.sendLive();
  S.dirty = false;
  ctx.toast(theme ? `Look “${theme.name}” is now used for ${TARGETS[S.target].toLowerCase()}` : 'Using the main look again');
  if (S.root.isConnected) draw();
}
const saveLiveSoon = debounce(() => { if (S.liveEdit) save(S.th); }, 500);
function changed() { S.dirty = true; renderCanvas(); saveLiveSoon(); S.root.querySelector('.view-head .primary')?.classList.add('pulse'); }

// ------------------------------------------------------------------ templates
function sampleState(theme, kind = S.sample) {
  if (kind === 'slide' && theme?.pack) {
    const id = theme.pack.id;
    const item = id && SLIDE_PACK.some((x) => x.id === id) ? packById(id) : null;
    if (item) { const base = packCustomFor(item); return packState(item, S.packText, { ...base, font: theme.fontFamily, titleSize: theme.maxFontSize, color: theme.color, speed: theme.bg?.motionSpeed || 1, layout: theme.pack?.layout || item.layout, plain: !!theme.pack?.plain, plainSize: theme.pack?.plain ? theme.maxFontSize : base.plainSize }, 'title'); }
    const slide = packTitleSlide({ theme }, S.packText, { font: theme.fontFamily, titleSize: theme.maxFontSize, color: theme.color });
    return { kind: 'slide', theme, content: { ...slide, theme } };
  }
  const sm = SAMPLES[kind] || SAMPLES.song;
  return { kind: sm.kind, content: sm.content, theme };
}
function lookCard(theme, onUse, extra) {
  const mon = h('div', { class: 'monitor' });
  const card = h('div', { class: 'thumb look-card', onclick: () => onUse(theme), title: 'Click to open it in the designer' }, mon,
    h('div', { class: 'cap' }, h('span', {}, theme.name), extra || h('span', { class: 'dim' }, theme.category || '')));
  ctx.lazyMonitor(mon, () => (sampleState(theme, theme.category === 'Scripture' ? 'scripture' : S.sample)));
  return card;
}
function drawTemplates(body) {
  const tabs = { looks: `Looks (${LOOK_TEMPLATES.length})`, overlays: `Overlays (${OVERLAY_TEMPLATES.length})`, slides: `Slide sets (${SLIDE_TEMPLATES.length})` };
  S.tTab ||= 'looks';
  const wrap = h('div', { class: 'scroll pad tpl' });
  body.append(wrap);
  wrap.append(h('div', { class: 'seg small' }, ...Object.entries(tabs).map(([k, v]) => h('button', { class: S.tTab === k ? 'on' : '', onclick: () => { S.tTab = k; draw(); } }, v))));
  if (S.tTab === 'looks') {
    wrap.append(chips(LOOK_CATEGORIES, S.cat, (c) => { S.cat = c; draw(); }), sampleChips());
    const grid = h('div', { class: 'thumbs look-grid' });
    LOOK_TEMPLATES.filter((t) => S.cat === 'All' || t.category === S.cat).forEach((t) => grid.append(lookCard(t, (th) => { S.th = fullTheme(th); S.dirty = true; S.mode = 'design'; draw(); })));
    wrap.append(h('p', { class: 'muted' }, 'Click a template to open it in the designer, change anything you like, then press Apply look.'), grid);
  } else if (S.tTab === 'overlays') {
    wrap.append(chips(OVERLAY_CATEGORIES, S.ovCat, (c) => { S.ovCat = c; draw(); }));
    const grid = h('div', { class: 'thumbs look-grid' });
    OVERLAY_TEMPLATES.filter((o) => o.category === S.ovCat).forEach((tpl) => {
      const mon = h('div', { class: 'monitor' });
      grid.append(h('div', { class: 'thumb look-card', onclick: () => addOverlay(tpl) }, mon, h('div', { class: 'cap' }, h('span', {}, tpl.label), h('span', { class: 'dim' }, '+ Add'))));
      const o = { ...tpl, svg: tpl.type === 'qr' ? QR_PREVIEW : '' };
      ctx.lazyMonitor(mon, () => ({ kind: 'blank', theme: fullTheme(ctx.settings.theme), overlays: [o] }));
    });
    wrap.append(h('p', { class: 'muted' }, 'Click one to add it to your overlays. Change the words, colours and position in the designer.'), grid);
  } else {
    wrap.append(chips(SLIDE_CATEGORIES, S.slCat, (c) => { S.slCat = c; draw(); }));
    const grid = h('div', { class: 'thumbs look-grid' });
    SLIDE_TEMPLATES.filter((t) => t.category === S.slCat).forEach((tpl) => {
      const mon = h('div', { class: 'monitor' });
      grid.append(h('div', { class: 'thumb look-card', onclick: () => addSlideSet(tpl) }, mon, h('div', { class: 'cap' }, h('span', { class: 'ml' }, tpl.title), h('span', { class: 'dim' }, `${tpl.slides.length} slide${tpl.slides.length > 1 ? 's' : ''}`))));
      ctx.lazyMonitor(mon, () => ({ kind: 'slide', content: { ...tpl.slides[0], theme: tpl.theme }, theme: fullTheme(ctx.settings.theme) }));
    });
    wrap.append(h('p', { class: 'muted' }, 'Click one to make it a presentation in Slides, ready to edit.'), grid);
  }
}
function chips(list, cur, on) {
  return h('div', { class: 'dchips' }, ...list.map((c) => h('button', { class: 'dchip' + (c === cur ? ' on' : ''), onclick: () => on(c) }, c)));
}
function sampleChips() {
  return h('div', { class: 'dchips right' }, h('span', { class: 'muted' }, 'Preview with'), ...Object.entries(SAMPLES).map(([k, v]) => h('button', { class: 'dchip' + (S.sample === k ? ' on' : ''), onclick: () => { S.sample = k; draw(); } }, v.label)));
}
async function addOverlay(tpl) {
  const { label, category, ...o } = tpl;
  o.id = uid('ov');
  if (o.type === 'qr') o.svg = await ctx.api.qr(o.qrText || 'https://example.org');
  await ctx.api.overlays.save(o);
  await ctx.refreshOverlays();
  S.showOv.add(o.id);
  S.sel = { type: 'ov', id: o.id };
  S.mode = 'design';
  draw();
  ctx.toast(`Added “${o.name}”. Drag it on the screen, and change the words on the right.`);
}
async function addSlideSet(tpl) {
  const pres = { id: uid('pres'), title: tpl.title, theme: tpl.theme, slides: tpl.slides.map((s) => ({ id: uid('sl'), items: [], ...s })), created: Date.now() };
  await ctx.api.presentations.save(pres);
  ctx.toast(`“${tpl.title}” added to Slides`);
  ctx.show('slides', pres.id);
}
const QR_PREVIEW = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 7 7"><path d="M0 0h3v3H0zM4 0h3v3H4zM0 4h3v3H0zM4 4h1v1H4zM6 4h1v3H5V6h1zM4 6h1v1H4z" fill="#000"/></svg>')}`;

// ------------------------------------------------------------------ slide pack (116 looks)
function packCardState(item) {
  const custom = packCustomFor(item);
  return packState(item, S.packText, custom, custom.plain ? 'song' : 'title');
}
function drawPack(body) {
  const studio = h('div', { class: 'pack-studio' });
  const custom = h('div', { class: 'pack-custom' });
  const scroller = h('div', { class: 'scroll pack-scroll' });
  studio.append(custom, scroller);
  body.append(studio);
  let item = packById(S.packSel);
  if (!S.packCustom) S.packCustom = packCustomFor(item);

  // ---- selected look preview + words, font, size and colour
  const pv = h('div', { class: 'monitor dz-mon pack-pv-mon' });
  const pvCap = h('div', { class: 'pack-pv-cap' });
  const tabs = [['title', 'Title'], ['song', 'Lyrics'], ['scripture', 'Verse']];
  const setPreview = (k) => {
    if (S.packCustom?.plain && k === 'title') return;
    S.packPreview = k;
    pvTabs.querySelectorAll('.dchip').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    renderPv();
  };
  const pvTabs = h('div', { class: 'dchips pack-pv-tabs' }, ...tabs.map(([k, label]) => h('button', { class: 'dchip' + (S.packPreview === k ? ' on' : ''), onclick: () => setPreview(k) }, label)));
  pvTabs.querySelectorAll('.dchip').forEach((b, i) => { b.dataset.k = tabs[i][0]; b.type = 'button'; });
  const pvWrap = h('div', { class: 'pack-pv-wrap' }, pv, pvTabs, pvCap);

  const saveEdit = () => { S.packEdits[S.packSel] = { ...S.packCustom }; };
  const textInput = (key, label, ph) => {
    const i = h('input', { type: 'text', class: 'ml', value: S.packText[key] || '', placeholder: ph || '' });
    i.addEventListener('input', () => { S.packText[key] = i.value; savePackText(); packChanged(); });
    return field(label, i);
  };
  const fontSel = h('select', { onchange: () => { S.packCustom.font = fontSel.value; saveEdit(); packChanged(); } }, ...PACK_FONTS.map((f) => h('option', { value: f }, f)));
  const rangeCtl = (min, max, step, val, fmt, on) => {
    const out = h('span', { class: 'rv' }, fmt(val));
    const r = h('input', { type: 'range', min, max, step, value: val });
    r.addEventListener('input', () => { out.textContent = fmt(+r.value); on(+r.value); });
    return { el: h('div', { class: 'rng' }, r, out), input: r, out };
  };
  const sizeR = rangeCtl(56, 220, 2, +S.packCustom.titleSize || 132, (v) => `${v}px`, (v) => { if (S.packCustom.plain) S.packCustom.plainSize = v; else S.packCustom.titleSize = v; saveEdit(); packChanged(); });
  const speedR = rangeCtl(0.4, 2, 0.1, +S.packCustom.speed || 1, (v) => `${v.toFixed(1)}×`, (v) => { S.packCustom.speed = v; saveEdit(); packChanged(); });
  const speedWrap = field('Motion speed', speedR.el);
  const colIn = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(S.packCustom.color || '') ? S.packCustom.color : '#ffffff' });
  colIn.addEventListener('input', () => { S.packCustom.color = colIn.value; saveEdit(); packChanged(); });
  const layoutSel = h('select', { onchange: () => { S.packCustom.layout = layoutSel.value; saveEdit(); packChanged(); } }, ...PACK_LAYOUT_OPTIONS.map((l) => h('option', { value: l.id }, l.label)));
  const plainCb = h('input', { type: 'checkbox' });
  plainCb.addEventListener('change', () => {
    S.packCustom.plain = plainCb.checked;
    saveEdit();
    if (S.packCustom.plain && S.packPreview === 'title') S.packPreview = 'song';
    syncCustom(); packChanged();
  });
  const plainField = h('label', { class: 'inline pack-plain', title: 'Keep only the background picture and show clean lyrics in the lower third. Title font, title layout and small lines are turned off.' },
    plainCb, h('span', {}, 'Plain for lyrics'), h('span', { class: 'dim small' }, 'Just the background picture, with clean lyrics in a lower third. No title styling.'));
  const fontField = field('Font', fontSel);
  const sizeField = field('Title size', sizeR.el);
  const layoutField = field('Title layout', layoutSel, 'Where the title and words sit. Each layout has its own safe box, so words stay clear of the main drawing.');
  const titleBtn = h('button', { class: 'primary', type: 'button', title: 'Make a presentation with this title slide, ready to edit and present', onclick: addPackTitle }, 'Add title slide to Slides');
  const actions = h('div', { class: 'pack-actions' },
    titleBtn,
    h('button', { type: 'button', title: 'Use this look behind songs, Bible verses and slides on the projector', onclick: usePackLook }, 'Use for lyrics & verses'),
    h('button', { type: 'button', title: 'Open this look in the full designer', onclick: openPackInDesigner }, 'Open in Designer'),
    h('span', { class: 'dim small' }, 'Changes stay while you try other looks.'));
  const titleFields = [textInput('eyebrow', 'Church name (small line above)'), textInput('title', 'Series title'),
    textInput('subtitle', 'Subtitle'), textInput('footer', 'Small line below (vision, year)')];
  const fields = h('div', { class: 'pack-fields' },
    plainField, ...titleFields,
    fontField, sizeField, field('Text colour', colIn), layoutField, speedWrap, actions);
  custom.append(pvWrap, fields);

  const renderPv = () => {
    if (!pv.isConnected) return;
    const plain = !!S.packCustom.plain;
    if (plain && S.packPreview === 'title') S.packPreview = 'song';
    const mode = S.packPreview === 'song' ? 'song' : S.packPreview === 'scripture' ? 'scripture' : 'title';
    ctx.renderMonitor(pv, packState(item, S.packText, S.packCustom, mode));
    const what = mode === 'title' ? 'Title slide' : mode === 'song' ? (plain ? 'Plain for lyrics' : 'Lyrics background') : (plain ? 'Plain for verses' : 'Verse background');
    pvCap.replaceChildren(h('b', {}, `${item.kind === 'motion' ? 'Moving' : 'Still'} ${String(item.no).padStart(2, '0')} · ${item.name}`), h('span', { class: 'dim' }, `${item.family} · ${what}`));
  };
  const refreshCards = () => {
    const grid = S.packCtl?.grid;
    if (!grid?.isConnected) return;
    grid.querySelectorAll('.look-card').forEach((card) => { const mon = card.querySelector('.monitor'); if (card._item && mon?.querySelector('.scaler')) ctx.renderMonitor(mon, packCardState(card._item)); });
  };
  const packChanged = debounce(() => { renderPv(); refreshCards(); }, 120);
  const syncCustom = () => {
    const plain = !!S.packCustom.plain;
    plainCb.checked = plain;
    const sizeVal = plain ? (+S.packCustom.plainSize || 64) : (+S.packCustom.titleSize || 132);
    fontSel.value = plain ? 'Inter' : S.packCustom.font; fontSel.disabled = plain;
    sizeR.input.min = plain ? 40 : 56; sizeR.input.max = plain ? 110 : 220;
    sizeR.input.value = sizeVal; sizeR.out.textContent = `${sizeVal}px`;
    sizeField.querySelector('label').textContent = plain ? 'Lyrics size' : 'Title size';
    colIn.value = S.packCustom.color; speedR.input.value = S.packCustom.speed; speedR.out.textContent = `${(+S.packCustom.speed).toFixed(1)}×`;
    layoutSel.value = PACK_LAYOUT_OPTIONS.some((l) => l.id === S.packCustom.layout) ? S.packCustom.layout : (item.layout || 'center');
    layoutField.style.display = plain ? 'none' : '';
    titleFields.forEach((f) => { f.style.display = plain ? 'none' : ''; });
    titleBtn.disabled = plain;
    titleBtn.title = plain ? 'Plain for lyrics is for lyrics and verses. Turn it off to add a title slide.' : 'Make a presentation with this title slide, ready to edit and present';
    pvTabs.querySelectorAll('.dchip').forEach((b) => { const off = plain && b.dataset.k === 'title'; b.disabled = off; b.title = off ? 'Plain for lyrics shows lyrics and verses only' : ''; b.classList.toggle('on', !off && b.dataset.k === S.packPreview); });
    speedWrap.style.display = item.kind === 'motion' ? '' : 'none';
  };
  const selectPack = (id) => {
    if (S.packSel === id) return;
    S.packSel = id; item = packById(id); S.packCustom = packCustomFor(item);
    if (S.packCustom.plain && S.packPreview === 'title') S.packPreview = 'song';
    if (S.packCtl?.grid) S.packCtl.grid.querySelectorAll('.look-card').forEach((c) => c.classList.toggle('on', c.dataset.id === id));
    syncCustom(); renderPv();
  };

  // ---- filters and the 116 look cards
  const kinds = [['static', `Still (${STATIC_PACK.length})`], ['motion', `Moving (${MOTION_PACK.length})`], ['all', `All (${SLIDE_PACK.length})`]];
  const fams = ['All', ...PACK_FAMILIES];
  const list = SLIDE_PACK.filter((x) => (S.packKind === 'all' || x.kind === S.packKind) && (S.packFamily === 'All' || x.family === S.packFamily));
  const bar = h('div', { class: 'pack-bar' },
    h('div', { class: 'dchips' }, ...kinds.map(([k, label]) => h('button', { class: 'dchip' + (S.packKind === k ? ' on' : ''), onclick: () => { S.packKind = k; draw(); } }, label))),
    h('span', { class: 'sp' }), h('span', { class: 'dim small' }, `${list.length} look${list.length === 1 ? '' : 's'} · click one to preview`));
  const famBar = h('div', { class: 'dchips pack-fams' }, ...fams.map((f) => h('button', { class: 'dchip' + (S.packFamily === f ? ' on' : ''), onclick: () => { S.packFamily = f; draw(); } }, f)));
  const grid = h('div', { class: 'pack-grid' });
  S.packCtl = { grid };
  list.forEach((it) => {
    const mon = h('div', { class: 'monitor' });
    const card = h('div', { class: 'thumb look-card pack-card' + (it.id === S.packSel ? ' on' : ''), title: `Preview ${it.name}`, onclick: () => selectPack(it.id) }, mon,
      h('div', { class: 'cap' }, h('span', {}, `${String(it.no).padStart(2, '0')} · ${it.name}`), h('span', { class: 'dim' }, it.kind === 'motion' ? 'Moving' : 'Still')));
    card.dataset.id = it.id; card._item = it;
    ctx.lazyMonitor(mon, () => packCardState(it));
    grid.append(card);
  });
  scroller.append(bar, famBar,
    h('p', { class: 'muted pack-lead' }, 'A pack of 116 looks: 58 still and 58 moving across nine families — drawn curtains, emblems, halos, florals, brushwork, light, gothic ornament, skies, and the Atelier family of public-domain paintings and works on paper from The Met Open Access. Click a card to preview it here. Change the church name, series title, font, size, colour and title layout, then add a title slide or use the look behind lyrics and Bible verses. Turn on Plain for lyrics to keep only the background picture, with clean lyrics in a lower third.'), grid);
  syncCustom();
  renderPv();
}
async function addPackTitle() {
  if (S.packCustom?.plain) return;
  const it = packById(S.packSel);
  S.packEdits[it.id] = { ...S.packCustom };
  const th = applyPackTheme(it, S.packCustom);
  const slide = packTitleSlide(it, S.packText, S.packCustom);
  slide.id = uid('sl');
  const pres = { id: uid('pres'), title: (S.packText.title || it.name).trim() || it.name, theme: th, slides: [slide], created: Date.now(), updated: Date.now() };
  await ctx.api.presentations.save(pres);
  ctx.toast(`“${it.name}” title slide added to Slides`);
  ctx.show('slides', pres.id);
}
async function usePackLook() {
  const it = packById(S.packSel);
  S.packEdits[it.id] = { ...S.packCustom };
  S.th = applyPackTheme(it, S.packCustom);
  S.th.name = S.packCustom.plain ? `${it.name} (plain for lyrics)` : it.name;
  await save(S.th);
}
function openPackInDesigner() {
  const it = packById(S.packSel);
  S.packEdits[it.id] = { ...S.packCustom };
  S.th = applyPackTheme(it, S.packCustom);
  S.th.name = S.packCustom.plain ? `${it.name} (plain for lyrics)` : it.name;
  S.dirty = true; S.sample = S.packCustom.plain ? 'song' : 'slide'; S.mode = 'design';
  draw();
}

// ------------------------------------------------------------------ my looks
async function drawMine(body) {
  const wrap = h('div', { class: 'scroll pad' });
  body.append(wrap);
  const looks = await ctx.api.looks.list();
  wrap.append(h('div', { class: 'row' }, sampleChips(), h('span', { class: 'sp' }),
    h('button', { onclick: async () => { const name = prompt('Name for this look', S.th.name || 'My look'); if (!name) return; await ctx.api.looks.save({ ...S.th, id: uid('look'), name, category: 'Mine' }); draw(); } }, '+ Save the current look')));
  if (!looks.length) { wrap.append(h('div', { class: 'empty' }, 'Looks you save appear here. Open a template in the designer, change it, then “Save to my looks”.')); return; }
  const grid = h('div', { class: 'thumbs look-grid' });
  for (const l of looks) {
    grid.append(lookCard(fullTheme(l), (th) => { S.th = fullTheme(th); S.dirty = true; S.mode = 'design'; draw(); },
      h('span', {}, h('button', { class: 'small ghost', title: 'Delete', onclick: async (e) => { e.stopPropagation(); if (confirm(`Delete look “${l.name}”?`)) { await ctx.api.looks.delete(l.id); draw(); } } }, 'Delete'))));
  }
  wrap.append(grid);
}

// ------------------------------------------------------------------ designer
let canvas, mon, layer, insp;
function drawDesigner(body) {
  mon = h('div', { class: 'monitor dz-mon' });
  layer = h('div', { class: 'dz-layer' });
  canvas = h('div', { class: 'dz-canvas' }, mon, layer);
  insp = h('div', { class: 'dz-insp scroll' });
  const left = h('div', { class: 'dz-left' },
    h('div', { class: 'row dz-bar' }, sampleChips(), h('span', { class: 'sp' }),
      h('label', { class: 'inline', title: 'Send every change to the projector straight away' }, h('input', { type: 'checkbox', checked: S.liveEdit, onchange: (e) => { S.liveEdit = e.target.checked; if (S.liveEdit) save(S.th); } }), 'Update the screen while I edit')),
    canvas,
    h('div', { class: 'dz-hint muted' }, 'Drag the dashed box to move the words; drag its corners to resize. Drag any overlay to place it anywhere. Hold Shift to move freely without snapping.'),
    overlayStrip());
  body.append(h('div', { class: 'dz' }, left, insp));
  new ResizeObserver(() => renderCanvas()).observe(canvas);
  renderCanvas();
  drawInspector();
}

function overlayStrip() {
  const strip = h('div', { class: 'dz-ovs' }, h('b', {}, 'Overlays on this preview:'));
  for (const o of ctx.overlays) {
    strip.append(h('label', { class: 'dchip' + (S.showOv.has(o.id) ? ' on' : '') + (S.sel?.id === o.id ? ' sel' : '') },
      h('input', { type: 'checkbox', checked: S.showOv.has(o.id), onchange: (e) => { if (e.target.checked) S.showOv.add(o.id); else S.showOv.delete(o.id); renderCanvas(); e.target.parentElement.classList.toggle('on', e.target.checked); } }),
      h('span', { class: 'ml', onclick: (e) => { e.preventDefault(); S.showOv.add(o.id); S.sel = { type: 'ov', id: o.id }; draw(); } }, o.name || o.text || o.type)));
  }
  strip.append(h('button', { class: 'small', onclick: () => { S.mode = 'templates'; S.tTab = 'overlays'; draw(); } }, '+ Add overlay'));
  return strip;
}

function previewOverlays() {
  return ctx.overlays.filter((o) => S.showOv.has(o.id)).map((o) => (o.type === 'timer' ? { ...o, timer: { text: '5:00' } } : o));
}

function renderCanvas() {
  if (!canvas?.isConnected) return;
  const st = sampleState(S.th);
  st.overlays = previewOverlays();
  ctx.renderMonitor(mon, st);
  // interaction handles on top of what was drawn
  layer.innerHTML = '';
  const b = S.th.box;
  const box = h('div', { class: 'dz-box' + (S.sel?.type === 'box' ? ' sel' : ''), style: { left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }, title: 'Words area' },
    h('span', { class: 'dz-tag' }, 'Words'),
    ...['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'].map((d) => h('i', { class: `dz-h ${d}`, 'data-d': d })));
  box.addEventListener('pointerdown', (e) => startBoxDrag(e, e.target.dataset.d || 'move'));
  layer.append(box);
  const ovEls = [...mon.querySelectorAll('.frame.ovl > .ov')];
  const shown = previewOverlays();
  const cr = canvas.getBoundingClientRect();
  ovEls.forEach((el, i) => {
    const o = shown[i];
    if (!o) return;
    const r = el.getBoundingClientRect();
    const hd = h('div', { class: 'dz-ov' + (S.sel?.id === o.id ? ' sel' : ''), title: `${o.name || o.type} — drag to move`, style: { left: `${r.left - cr.left}px`, top: `${r.top - cr.top}px`, width: `${Math.max(14, r.width)}px`, height: `${Math.max(14, r.height)}px` } },
      h('span', { class: 'dz-tag' }, o.name || o.type), h('i', { class: 'dz-h se', 'data-d': 'size' }));
    hd.addEventListener('pointerdown', (e) => startOvDrag(e, o, el, e.target.dataset.d === 'size'));
    layer.append(hd);
  });
}

const snap = (v, free) => {
  if (free) return Math.round(v * 10) / 10;
  for (const t of [0, 25, 50, 75, 100]) if (Math.abs(v - t) < 1.2) return t;
  return Math.round(v);
};

function startBoxDrag(e, dir) {
  e.preventDefault(); e.stopPropagation();
  S.sel = { type: 'box' };
  const W = canvas.clientWidth, H = canvas.clientHeight;
  const start = { ...S.th.box }, x0 = e.clientX, y0 = e.clientY;
  const el = e.currentTarget;
  el.setPointerCapture(e.pointerId);
  const move = (ev) => {
    const dx = ((ev.clientX - x0) / W) * 100, dy = ((ev.clientY - y0) / H) * 100;
    const free = ev.shiftKey;
    let { x, y, w, h: hh } = start;
    if (dir === 'move') { x = snap(Math.max(0, Math.min(100 - w, x + dx)), free); y = snap(Math.max(0, Math.min(100 - hh, y + dy)), free); }
    else {
      if (dir.includes('e')) w = snap(Math.max(10, Math.min(100 - x, w + dx)), free);
      if (dir.includes('s')) hh = snap(Math.max(10, Math.min(100 - y, hh + dy)), free);
      if (dir.includes('w')) { const nx = snap(Math.max(0, Math.min(x + w - 10, x + dx)), free); w += x - nx; x = nx; }
      if (dir.includes('n')) { const ny = snap(Math.max(0, Math.min(y + hh - 10, y + dy)), free); hh += y - ny; y = ny; }
    }
    S.th.box = { x, y, w, h: hh };
    Object.assign(el.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${hh}%` });
    guides(x + w / 2 === 50, y + hh / 2 === 50);
  };
  const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); guides(false, false); changed(); drawInspector(); };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
}

function guides(v, hz) {
  layer.querySelectorAll('.dz-guide').forEach((g) => g.remove());
  if (v) layer.append(h('div', { class: 'dz-guide v' }));
  if (hz) layer.append(h('div', { class: 'dz-guide hz' }));
}

function ovMargin(o) {
  const named = POSITION_XY[o.position] || {};
  return o.margin != null ? +o.margin : named.edge || (o.type === 'ticker' && (o.position === 'top' || o.position === 'bottom')) ? 0 : o.position === 'lower' ? 70 : 50;
}

function startOvDrag(e, o, el, resize) {
  e.preventDefault(); e.stopPropagation();
  S.sel = { type: 'ov', id: o.id };
  const scale = canvas.clientWidth / 1920;
  const hd = e.currentTarget;
  hd.setPointerCapture(e.pointerId);
  const r0 = el.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
  const left0 = (r0.left - cr.left) / scale, top0 = (r0.top - cr.top) / scale;
  const w = r0.width / scale, hgt = r0.height / scale;
  const x0 = e.clientX, y0 = e.clientY;
  const m = o.position === 'full' ? 0 : ovMargin(o);
  const size0 = +o.size || { image: 140, clock: 48, timer: 64, ticker: 44, qr: 220 }[o.type] || 52;
  const draft = { ...o };
  const move = (ev) => {
    const dx = (ev.clientX - x0) / scale, dy = (ev.clientY - y0) / scale;
    if (resize) {
      const k = Math.max(0.3, Math.min(4, (w + dx) / w));
      draft.size = Math.round(size0 * k);
      hd.style.width = `${Math.max(14, (w + dx) * scale)}px`;
      hd.style.height = `${Math.max(14, hgt * k * scale)}px`;
      return;
    }
    const free = ev.shiftKey;
    const spanX = 1920 - 2 * m - w, spanY = 1080 - 2 * m - hgt;
    draft.x = spanX > 1 ? snap(Math.max(0, Math.min(100, ((left0 + dx - m) / spanX) * 100)), free) : 50;
    draft.y = spanY > 1 ? snap(Math.max(0, Math.min(100, ((top0 + dy - m) / spanY) * 100)), free) : 50;
    draft.position = o.position === 'full' ? 'full' : 'free';
    draft.margin = m;
    const L = m + spanX * (draft.x / 100), T = m + spanY * (draft.y / 100);
    hd.style.left = `${L * scale}px`; hd.style.top = `${T * scale}px`;
    guides(draft.x === 50, draft.y === 50);
  };
  const up = async () => {
    hd.removeEventListener('pointermove', move); hd.removeEventListener('pointerup', up);
    guides(false, false);
    if (draft.x !== o.x || draft.y !== o.y || draft.size !== o.size) await saveOverlay(draft);
    else { renderCanvas(); drawInspector(); }
  };
  hd.addEventListener('pointermove', move);
  hd.addEventListener('pointerup', up);
}

async function saveOverlay(o) {
  if (o.type === 'qr' && o.qrText && o._qrFor !== o.qrText) { o.svg = await ctx.api.qr(o.qrText); o._qrFor = o.qrText; }
  await ctx.api.overlays.save(o);
  await ctx.refreshOverlays(); // redraws the canvas
  if (ctx.live.overlayIds.includes(o.id)) ctx.sendLive();
}

// ------------------------------------------------------------------ inspector
function field(label, input, hint) { return h('div', { class: 'fld' }, h('label', {}, label), input, hint ? h('div', { class: 'dim small' }, hint) : null); }
function sel(opts, value, on) {
  const s = h('select', { onchange: () => on(s.value) }, ...Object.entries(opts).map(([k, v]) => h('option', { value: k }, v)));
  s.value = value ?? '';
  return s;
}
function color(value, on) { const i = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#000000' }); i.addEventListener('input', () => on(i.value)); return i; }
function range(min, max, step, value, on, fmt = (v) => v) {
  const out = h('span', { class: 'rv' }, fmt(value));
  const r = h('input', { type: 'range', min, max, step, value });
  r.addEventListener('input', () => { out.textContent = fmt(+r.value); on(+r.value); });
  return h('div', { class: 'rng' }, r, out);
}
function check(label, value, on) { return h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: !!value, onchange: (e) => on(e.target.checked) }), label); }
function segBtns(opts, value, on) {
  const wrap = h('div', { class: 'seg small' });
  for (const [k, v] of Object.entries(opts)) {
    const b = h('button', { class: value === k ? 'on' : '', onclick: () => { wrap.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); on(k); } }, v);
    wrap.append(b);
  }
  return wrap;
}
function section(title, open, ...kids) {
  const d = h('details', { class: 'insp-sec', open: open || undefined }, h('summary', {}, title), h('div', { class: 'in' }, ...kids));
  return d;
}

function drawInspector() {
  if (!insp) return;
  insp.innerHTML = '';
  if (S.sel?.type === 'ov') { const o = ctx.overlays.find((x) => x.id === S.sel.id); if (o) { overlayInspector(o); return; } }
  lookInspector();
}

function lookInspector() {
  const th = S.th;
  const set = (patch) => { Object.assign(th, patch); changed(); };
  const setBg = (patch) => { th.bg = { ...th.bg, ...patch }; changed(); };
  const setPanel = (patch) => { th.panel = { ...th.panel, ...patch }; changed(); };
  const fontOpts = (list) => Object.fromEntries(list.map((f) => [f, f]));

  insp.append(h('div', { class: 'insp-head' },
    h('input', { type: 'text', value: th.name, class: 'ml', title: 'Name of this look', oninput: (e) => { th.name = e.target.value; S.dirty = true; } }),
    h('button', { class: 'small', title: 'Keep this look in My looks', onclick: async () => { await ctx.api.looks.save({ ...th, id: uid('look'), category: 'Mine' }); ctx.toast(`Saved “${th.name}” to My looks`); } }, 'Save to my looks'),
    h('button', { class: 'small ghost', title: 'Undo all changes', onclick: () => { S.th = fullTheme(ctx.settings[S.target] || ctx.settings.theme); S.dirty = false; draw(); } }, '↺')));

  // slide pack look: jump back to the pack studio, change speed, or remove the pack drawing
  if (th.pack?.id) {
    insp.append(section('Slide pack', true,
      h('div', { class: 'dim small' }, `${th.pack.family || ''} · ${th.pack.kind === 'motion' ? 'Moving' : 'Still'} look.${th.pack.plain ? ' Plain for lyrics: the background picture with clean lower-third words.' : ''} Change the words, font, title size and title layout in Slide pack.`),
      h('div', { class: 'row wrap' },
        h('button', { class: 'small', onclick: () => { S.packSel = th.pack.id; S.packCustom = { font: th.fontFamily, titleSize: th.pack.plain ? (SLIDE_PACK.find((x) => x.id === th.pack.id)?.theme.maxFontSize || 132) : th.maxFontSize, color: th.color, speed: th.bg.motionSpeed || 1, layout: th.pack.layout || 'center', plain: !!th.pack.plain, plainSize: th.pack.plain ? th.maxFontSize : 64 }; S.packEdits[S.packSel] = { ...S.packCustom }; S.mode = 'pack'; S.dirty = false; draw(); } }, 'Open Slide pack'),
        h('button', { class: 'small ghost', onclick: () => { th.pack = null; th.bg.pack = null; changed(); drawInspector(); } }, 'Remove pack style')),
      th.pack.kind === 'motion' ? field('Motion speed', range(0.4, 2, 0.1, th.bg.motionSpeed ?? 1, (v) => { th.bg.motionSpeed = v; changed(); }, (v) => `${(+v).toFixed(1)}×`)) : null));
  }

  // background
  const bgType = th.bg.type;
  const media = h('div', { class: 'media-pick' });
  if (bgType === 'image' || bgType === 'video') {
    ctx.api.media.list().then((files) => {
      const list = files.filter((n) => mediaKind(n) === bgType);
      if (!list.length) media.append(h('div', { class: 'dim small' }, `Add ${bgType === 'image' ? 'pictures' : 'videos'} in Show → Media first.`));
      for (const n of list) {
        const sel2 = th.bg.src === n;
        const thumb = bgType === 'image' ? h('img', { src: ctx.mediaBase + n }) : h('video', { src: ctx.mediaBase + n, muted: true });
        media.append(h('button', { class: 'mp' + (sel2 ? ' on' : ''), title: mediaTitle(n), onclick: () => { setBg({ src: n }); media.querySelectorAll('.mp').forEach((b) => b.classList.remove('on')); thumb.parentElement.classList.add('on'); } }, thumb));
      }
    });
  }
  insp.append(section('Background', true,
    segBtns({ color: 'Colour', gradient: 'Gradient', radial: 'Glow', image: 'Picture', video: 'Video' }, bgType, (v) => { setBg({ type: v }); drawInspector(); }),
    bgType === 'image' || bgType === 'video' ? media : h('div', { class: 'row' }, field('Colour 1', color(th.bg.color, (v) => setBg({ color: v }))), bgType !== 'color' ? field('Colour 2', color(th.bg.color2, (v) => setBg({ color2: v }))) : null,
      bgType !== 'color' ? field('Colour 3', h('div', { class: 'row tight' }, color(th.bg.color3 || '#000000', (v) => setBg({ color3: v })), th.bg.color3 ? h('button', { class: 'small ghost', title: 'No third colour', onclick: () => { setBg({ color3: '' }); drawInspector(); } }, 'Remove') : null)) : null),
    bgType === 'gradient' ? field('Direction', range(0, 360, 5, th.bg.angle, (v) => setBg({ angle: v }), (v) => `${v}°`)) : null,
    bgType !== 'image' && bgType !== 'video' ? h('div', {},
      field('Motion graphics', segBtns(MOTION_STYLES, motionStyleOf(th.bg), (v) => { setBg({ motion: v !== 'none', motionStyle: v }); drawInspector(); }), 'Moving light effects drawn by the projector itself. Keep the background dark and the words bright for a big screen.'),
      motionStyleOf(th.bg) !== 'none' ? h('div', { class: 'row' },
        field('Speed', range(0.4, 2.5, 0.1, th.bg.motionSpeed ?? 1, (v) => setBg({ motionSpeed: v }), (v) => `${v.toFixed(1)}×`)),
        field('Strength', range(0.1, 1, 0.05, th.bg.motionIntensity ?? 0.6, (v) => setBg({ motionIntensity: v }), (v) => `${Math.round(v * 100)}%`))) : null,
      motionStyleOf(th.bg) !== 'none' ? field('Light colour', h('div', { class: 'row tight' }, color(th.bg.motionColor || th.accent || '#ffffff', (v) => setBg({ motionColor: v })), th.bg.motionColor ? h('button', { class: 'small ghost', title: 'Use the look’s accent colour', onclick: () => { setBg({ motionColor: '' }); drawInspector(); } }, 'Match accent') : h('span', { class: 'dim small' }, 'using accent colour'))) : null) : null,
    bgType === 'image' || bgType === 'video' ? h('div', {},
      field('Darken', range(0, 0.9, 0.05, th.bg.dim, (v) => setBg({ dim: v }), (v) => `${Math.round(v * 100)}%`)),
      field('Blur', range(0, 30, 1, th.bg.blur, (v) => setBg({ blur: v }), (v) => `${v}px`)),
      field('Brightness', range(0.3, 1.6, 0.05, th.bg.brightness, (v) => setBg({ brightness: v }), (v) => `${Math.round(v * 100)}%`)),
      field('Colour strength', range(0, 2, 0.05, th.bg.saturate, (v) => setBg({ saturate: v }), (v) => `${Math.round(v * 100)}%`))) : null,
    h('div', { class: 'row' }, field('Tint', color(th.bg.tint || '#000000', (v) => setBg({ tint: v, tintOpacity: th.bg.tintOpacity || 0.25 }))), field('Tint strength', range(0, 0.9, 0.05, th.bg.tintOpacity || 0, (v) => setBg({ tint: th.bg.tint || '#000000', tintOpacity: v }), (v) => `${Math.round(v * 100)}%`))),
    h('div', { class: 'row' }, field('Pattern', sel(BG_PATTERNS, th.bg.pattern || 'none', (v) => setBg({ pattern: v }))), field('Pattern colour', color(th.bg.patternColor || '#ffffff', (v) => setBg({ patternColor: v })))),
    field('Pattern strength', range(0, 0.5, 0.01, th.bg.patternOpacity, (v) => setBg({ patternOpacity: v }), (v) => `${Math.round(v * 100)}%`)),
    field('Vignette (dark edges)', range(0, 0.9, 0.05, th.bg.vignette, (v) => setBg({ vignette: v }), (v) => `${Math.round(v * 100)}%`))));

  // text
  insp.append(section('Text', true,
    h('div', { class: 'row' }, field('English font', sel(fontOpts([...EN_FONTS, ...ML_FONTS]), th.fontFamily, (v) => set({ fontFamily: v }))), field('Malayalam font', sel(fontOpts(ML_FONTS), th.mlFontFamily, (v) => set({ mlFontFamily: v })))),
    h('div', { class: 'row' }, field('Weight', sel({ 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi-bold', 700: 'Bold', 800: 'Extra bold' }, String(th.fontWeight), (v) => set({ fontWeight: +v }))), field('Colour', color(th.color, (v) => set({ color: v }))), field('Accent', color(th.accent, (v) => set({ accent: v })), 'references, titles')),
    h('h3', { style: { margin: '10px 0 2px' } }, 'Primary lyrics / verses'),
    field('Primary text — largest size', range(30, 160, 2, th.maxFontSize, (v) => set({ maxFontSize: v }), (v) => `${v}px`), 'short lines use this size; long passages shrink to fit, down to the smallest size'),
    field('Primary text — smallest size', range(16, 80, 2, th.minFontSize, (v) => set({ minFontSize: v }), (v) => `${v}px`)),
    field('Line spacing', range(0.9, 2, 0.02, th.lineHeight, (v) => set({ lineHeight: v }), (v) => v.toFixed(2))),
    field('Letter spacing (English)', range(-4, 20, 1, th.letterSpacing, (v) => set({ letterSpacing: v }))),
    h('div', { class: 'row' }, field('Align', segBtns({ left: '⇤', center: '↔', right: '⇥' }, th.align, (v) => set({ align: v }))), field('Vertical', segBtns({ top: '⤒', center: '↕', bottom: '⤓' }, th.valign, (v) => set({ valign: v })))),
    h('div', { class: 'row wrap' }, check('Italic', th.italic, (v) => set({ italic: v })), check('CAPITALS (English)', th.uppercase, (v) => set({ uppercase: v })), check('Shadow', th.shadow, (v) => set({ shadow: v }))),
    th.shadow ? h('div', { class: 'row' }, field('Shadow strength', range(0.2, 3, 0.1, th.shadowStrength, (v) => set({ shadowStrength: v }), (v) => v.toFixed(1))), field('Shadow colour', color(th.shadowColor, (v) => set({ shadowColor: v })))) : null,
    h('div', { class: 'row' }, field('Outline', range(0, 8, 0.5, th.outline, (v) => set({ outline: v }), (v) => `${v}px`)), field('Outline colour', color(th.outlineColor, (v) => set({ outlineColor: v }))))));

  // words area
  insp.append(section('Where the words sit', true,
    h('div', { class: 'dchips' }, ...Object.entries(BOX_PRESETS).map(([k, v]) => h('button', { class: 'dchip', onclick: () => { set({ box: { ...v } }); drawInspector(); } }, k))),
    h('div', { class: 'row' }, ...['x', 'y', 'w', 'h'].map((k) => field({ x: 'Left %', y: 'Top %', w: 'Width %', h: 'Height %' }[k], h('input', { type: 'number', min: 0, max: 100, value: th.box[k], style: { width: '64px' }, onchange: (e) => set({ box: { ...th.box, [k]: Math.max(0, Math.min(100, +e.target.value)) } }) })))),
    field('Space around the words', range(0, 240, 5, th.padding, (v) => set({ padding: v }), (v) => `${v}px`)),
    check('Panel behind the words (frosted)', th.panel.on, (v) => { setPanel({ on: v }); drawInspector(); }),
    th.panel.on ? h('div', {},
      h('div', { class: 'row' }, field('Panel colour', color(th.panel.color, (v) => setPanel({ color: v }))), field('See-through', range(0, 1, 0.05, th.panel.opacity, (v) => setPanel({ opacity: v }), (v) => `${Math.round(v * 100)}%`))),
      h('div', { class: 'row' }, field('Frost (blur)', range(0, 40, 1, th.panel.blur, (v) => setPanel({ blur: v }), (v) => `${v}px`)), field('Corners', range(0, 60, 2, th.panel.radius, (v) => setPanel({ radius: v }), (v) => `${v}px`)))) : null));

  // second language: song translation / Manglish and the second Bible version
  insp.append(section('Secondary lyrics & second language', true,
    h('div', { class: 'dim small', style: { marginBottom: '4px' } }, 'The second language under the main words: the song translation or Manglish, and the second Bible version (English under Malayalam, or Malayalam under English).'),
    field('Secondary text size', range(30, 140, 2, th.secondaryScale ?? 78, (v) => set({ secondaryScale: v }), (v) => `${v}% of primary`), 'size compared with the primary lyrics; both still shrink together to fit the screen'),
    h('div', { class: 'row' },
      field('Weight', sel({ 0: 'Same as primary', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi-bold', 700: 'Bold', 800: 'Extra bold' }, String(th.secondaryWeight || 0), (v) => set({ secondaryWeight: +v }))),
      field('Colour', h('div', { class: 'row tight' }, color(th.secondaryColor || th.color || '#ffffff', (v) => set({ secondaryColor: v })), th.secondaryColor ? h('button', { class: 'small ghost', title: 'Use the primary text colour', onclick: () => { set({ secondaryColor: '' }); drawInspector(); } }, 'Match primary') : h('span', { class: 'dim small' }, 'same as primary')))),
    field('Opacity', range(0.2, 1, 0.05, th.secondaryOpacity ?? 0.92, (v) => set({ secondaryOpacity: v }), (v) => `${Math.round(v * 100)}%`)),
    field('Space above the second language', range(0, 2, 0.05, th.secondaryGap ?? 0.55, (v) => set({ secondaryGap: v }), (v) => `${v.toFixed(2)} em`)),
    check('Italic second language', th.secondaryItalic, (v) => { set({ secondaryItalic: v }); drawInspector(); })));

  // scripture
  insp.append(section('Bible passages', true,
    h('div', { class: 'row' }, field('Reference', segBtns({ top: 'Above', bottom: 'Below' }, th.refPosition, (v) => { set({ refPosition: v }); drawInspector(); })), field('Reference size', range(20, 90, 2, th.refSize, (v) => set({ refSize: v }), (v) => `${v}px`))),
    field('Reference style', segBtns({ plain: 'Plain', pill: 'Pill', bar: 'Accent bar', underline: 'Underline' }, th.refStyle || 'plain', (v) => { set({ refStyle: v }); drawInspector(); })),
    check('Show the second Bible version too (English + Malayalam)', th.showParallel, (v) => set({ showParallel: v }))));
  insp.append(section('Livestream lower third (OBS)', false, field('Box colour (CSS)', h('input', { type: 'text', value: th.lowerThirdBg, onchange: (e) => set({ lowerThirdBg: e.target.value }) }))));
}

function overlayInspector(o) {
  const draft = { ...o };
  const apply = debounce(() => saveOverlay({ ...draft }), 250);
  const set = (patch, redraw) => { Object.assign(draft, patch); apply(); if (redraw) setTimeout(drawInspector, 300); };
  const on = ctx.live.overlayIds.includes(o.id);
  insp.append(h('div', { class: 'insp-head' },
    h('button', { class: 'small ghost', onclick: () => { S.sel = null; draw(); } }, '← Look'),
    h('b', { class: 'grow ml' }, o.name || o.type),
    h('button', { class: 'small' + (on ? ' toggle on' : ' primary'), onclick: () => { ctx.toggleOverlay(o.id); drawInspector(); } }, on ? 'On screen' : 'Show on screen')));
  const text = ['text', 'ticker', 'timer', 'qr'].includes(o.type);
  insp.append(section('Content', true,
    field('Name in the list', h('input', { type: 'text', class: 'ml', value: o.name || '', oninput: (e) => set({ name: e.target.value }) })),
    text ? field(o.type === 'ticker' ? 'Scrolling text' : o.type === 'timer' ? 'Label above the time' : o.type === 'qr' ? 'Caption' : 'Main line', h('input', { type: 'text', class: 'ml', value: o.text || '', oninput: (e) => set({ text: e.target.value }) })) : null,
    o.type === 'text' ? field('Second line', h('input', { type: 'text', class: 'ml', value: o.sub || '', oninput: (e) => set({ sub: e.target.value }) })) : null,
    o.type === 'qr' ? field('QR link or UPI address', h('input', { type: 'text', value: o.qrText || '', onchange: (e) => set({ qrText: e.target.value }) }), 'e.g. upi://pay?pa=church@bank&pn=Church  or  https://youtube.com/@church') : null,
    o.type === 'image' ? imagePicker(o, (src) => set({ src })) : null,
    o.type === 'clock' ? check('12-hour clock', o.hour12, (v) => set({ hour12: v })) : null,
    o.type === 'ticker' ? field('Speed', range(0.4, 3, 0.1, o.speed || 1, (v) => set({ speed: v }), (v) => `${v.toFixed(1)}×`)) : null));
  insp.append(section('Position', true,
    field('Place', sel(OVERLAY_POSITIONS, o.position || 'br', (v) => set({ position: v, x: undefined, y: undefined }, true))),
    h('div', { class: 'row' },
      field('Across %', h('input', { type: 'number', min: 0, max: 100, value: Math.round(o.x ?? POSITION_XY[o.position]?.x ?? 50), style: { width: '70px' }, onchange: (e) => set({ x: +e.target.value, position: o.position === 'full' ? 'full' : 'free', margin: ovMargin(o) }) })),
      field('Down %', h('input', { type: 'number', min: 0, max: 100, value: Math.round(o.y ?? POSITION_XY[o.position]?.y ?? 50), style: { width: '70px' }, onchange: (e) => set({ y: +e.target.value, position: o.position === 'full' ? 'full' : 'free', margin: ovMargin(o) }) })),
      field('Width %', h('input', { type: 'number', min: 0, max: 100, value: o.w ?? '', placeholder: 'auto', style: { width: '70px' }, onchange: (e) => set({ w: e.target.value === '' ? undefined : +e.target.value }) }))),
    field('Edge margin', range(0, 200, 5, ovMargin(o), (v) => set({ margin: v }), (v) => `${v}px`)),
    field('Size', range(16, o.type === 'image' || o.type === 'qr' ? 600 : 220, 2, +o.size || { image: 140, clock: 48, timer: 64, ticker: 44, qr: 220 }[o.type] || 52, (v) => set({ size: v }), (v) => `${v}px`))));
  insp.append(section('Style', true,
    o.type === 'text' ? field('Style', sel(OVERLAY_STYLES, o.style || 'bar', (v) => set({ style: v }))) : null,
    o.type !== 'image' ? h('div', { class: 'row' }, field('Text', color(o.color || '#ffffff', (v) => set({ color: v }))), field('Accent', color(o.accent || ctx.settings.theme.accent || '#ffcf6b', (v) => set({ accent: v })))) : null,
    o.type !== 'image' ? field('Box colour (CSS, e.g. rgba(0,0,0,.6) or transparent)', h('input', { type: 'text', value: o.bg || '', placeholder: 'rgba(8,12,28,.85)', onchange: (e) => set({ bg: e.target.value }) })) : null,
    o.type !== 'image' ? h('div', { class: 'row' }, field('Font', sel({ '': 'Same as the look', ...Object.fromEntries(Object.keys(FONT_STACKS).map((f) => [f, f])) }, o.font || '', (v) => set({ font: v || undefined }))), check('Frosted glass', o.glass || o.style === 'glass', (v) => set({ glass: v }))) : null,
    h('div', { class: 'row' }, field('Corners', range(0, 60, 1, o.radius ?? 12, (v) => set({ radius: v }), (v) => `${v}px`)), field('Opacity', range(0.1, 1, 0.05, o.opacity ?? 1, (v) => set({ opacity: v }), (v) => `${Math.round(v * 100)}%`))),
    field('Appears with', sel({ none: 'No animation', fade: 'Fade in', rise: 'Rise up' }, o.anim || 'none', (v) => set({ anim: v })))));
  insp.append(h('div', { class: 'row', style: { marginTop: '10px' } },
    h('button', { class: 'small', onclick: async () => { const c = { ...o, id: uid('ov'), name: `${o.name || o.type} copy`, x: Math.min(100, (o.x ?? 50) + 5) }; await ctx.api.overlays.save(c); S.showOv.add(c.id); S.sel = { type: 'ov', id: c.id }; await ctx.refreshOverlays(); draw(); } }, 'Duplicate'),
    h('button', { class: 'small danger', onclick: async () => { if (!confirm(`Delete overlay “${o.name}”?`)) return; ctx.toggleOverlay(o.id, false); const copy = structuredClone(o); await ctx.api.overlays.delete(o.id); S.sel = null; await ctx.refreshOverlays(); draw(); ctx.undoable(copy.name || 'overlay', async () => { await ctx.api.overlays.save(copy); await ctx.refreshOverlays(); if (S.root.isConnected) draw(); }); } }, 'Delete')));
}

function imagePicker(o, on) {
  const wrap = h('div', { class: 'media-pick' });
  ctx.api.media.list().then((files) => {
    const imgs = files.filter((n) => mediaKind(n) === 'image');
    if (!imgs.length) wrap.append(h('div', { class: 'dim small' }, 'Add your logo in Show → Media first.'));
    for (const n of imgs) wrap.append(h('button', { class: 'mp' + (o.src === n ? ' on' : ''), title: mediaTitle(n), onclick: (e) => { on(n); wrap.querySelectorAll('.mp').forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); } }, h('img', { src: ctx.mediaBase + n })));
  });
  return field('Picture', wrap);
}

