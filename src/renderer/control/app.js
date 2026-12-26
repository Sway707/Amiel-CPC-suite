import { t, setLang } from './i18n.js';
import { frameHtml, frameParts, fitText, tickClocks, FRAME_CSS, DEFAULT_THEME, fullTheme, withMinText } from '../../shared/render.js';
import { Bible, BOOKS, formatRef, refKey, findReferences, VerseIndex, passageChunks, englishScripture } from '../../shared/bible.js';
import { Lexicon } from '../../shared/lexicon.js';
import { songSlides, SongFollower, identifySong, songSearchKey, songTrigrams } from '../../shared/songs.js';
import { hasMalayalam } from '../../shared/malayalam.js';
import { Listener, StreamListener, AsrQueue, CloudAsrQueue, adaptiveMaxSegment, speechPrompt } from './listen.js';
import { SemanticIndex } from './semantic.js';
import { detectScripture } from '../../shared/detect.js';
import { Timers } from './timers.js';
import { AudioEngine } from './audio.js';
import { serveRemote } from './remoteapi.js';
import { applyUi } from './appearance.js';
import { ico, hydrateIcons } from './icons.js';
import { addRecent, cleanRecent, recentFromItem } from '../../shared/recent.js';
import { setupResize } from './resize.js';
import { initQol } from './qol.js';
import { initTools } from './tools.js';
import { initAnnotation } from './annotate.js';
import { initVerseSetUI } from './versesetui.js';
import { alertOverlay, findSection, SECTION_KEYS } from '../../shared/tools.js';
import { verseSetItems as buildVerseSetItems } from '../../shared/versesets.js';
import * as showView from './views/show.js';
import * as liveView from './views/live.js';
import * as songsView from './views/songs.js';
import * as slidesView from './views/slides.js';
import * as designView from './views/design.js';
import * as bibleView from './views/bible.js';
import * as lexiconView from './views/lexicon.js';
import * as serviceView from './views/service.js';
import * as notesView from './views/notes.js';
import * as settingsView from './views/settings.js';

const api = window.deepam;

// ---------------------------------------------------------------------------
// tiny DOM helper shared by the views
// ---------------------------------------------------------------------------
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}

export function toast(msg, err = false, action = null) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  if (action) {
    const b = document.createElement('button');
    b.className = 'small toast-act';
    b.textContent = action.label;
    b.onclick = () => { el.className = ''; action.run(); };
    el.append(' ', b);
  }
  el.className = 'show' + (err ? ' err' : '') + (action ? ' act' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (el.className = ''), err ? 6000 : action ? 7000 : 2600);
}

// ---------------------------------------------------------------------------
// Shared context handed to every view
// ---------------------------------------------------------------------------
export const ctx = {
  api, h, t, toast,
  settings: null,
  info: null,
  mediaBase: '',
  bibles: {},
  bibleInfo: [],
  indexes: {},
  lexicon: null,
  songs: [],
  live: { preview: null, pvList: null, program: null, list: null, caption: null, stage: {}, captionOn: false, background: null, overlayIds: [], annotation: { strokes: [] } },
  overlays: [],
  transcript: [],
  detections: [],
  suggestions: [],
  listeners: {},
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); return () => (this.listeners[ev] = this.listeners[ev].filter((f) => f !== fn)); },
  emit(ev, d) { (this.listeners[ev] || []).forEach((f) => { try { f(d); } catch (e) { console.error(e); } }); },
};

// ---------------------------------------------------------------------------
// Bibles (two built-in versions plus any versions the church imports)
// ---------------------------------------------------------------------------
export const BIBLE_FILES = { KJV: '/data/bible/kjv.json', MAL1910: '/data/bible/mal.json' };
export const BUILTIN_BIBLES = [
  { id: 'MAL1910', name: 'മലയാളം – സത്യവേദപുസ്തകം 1910', lang: 'ml' },
  { id: 'KJV', name: 'English – King James Version', lang: 'en' },
];
async function loadBible(id) {
  if (ctx.bibles[id]) return ctx.bibles[id];
  let data;
  if (BIBLE_FILES[id]) {
    const r = await fetch(BIBLE_FILES[id]);
    data = await r.json();
  } else {
    data = await api.bibles.load(id);
    if (!data || !data.books) throw new Error('That Bible version was not found');
  }
  ctx.bibles[id] = new Bible(data);
  return ctx.bibles[id];
}
/** Built-in and imported versions, for the version menus. */
export async function refreshBibles() {
  let custom = [];
  try { custom = await api.bibles.list(); } catch { /* first run */ }
  ctx.bibleInfo = [...BUILTIN_BIBLES, ...(custom || []).map((b) => ({ id: b.id, name: b.name, lang: b.lang, verses: b.verses, custom: true }))];
  return ctx.bibleInfo;
}
export async function importBible() {
  const res = await api.bibles.import();
  if (!res) return null;
  await refreshBibles();
  await loadBible(res.id);
  return res;
}
export async function deleteBible(id) {
  await api.bibles.delete(id);
  delete ctx.bibles[id];
  delete ctx.indexes[id];
  await reloadSettings();
  return true;
}
export function primaryBible() { return ctx.bibles[ctx.settings.primaryBible] || ctx.bibles.KJV; }
export function secondaryBible() { const id = ctx.settings.secondaryBible; return id && id !== ctx.settings.primaryBible ? ctx.bibles[id] || null : null; }
/** The loaded version for a language: the main or second Bible when it is in that language, else the built-in one. */
export function bibleForLang(lang) {
  const p = ctx.bibles[ctx.settings.primaryBible];
  if (p && p.lang === lang) return p;
  const sid = ctx.settings.secondaryBible;
  const s = sid && sid !== ctx.settings.primaryBible ? ctx.bibles[sid] : null;
  if (s && s.lang === lang) return s;
  return ctx.bibles[lang === 'ml' ? 'MAL1910' : 'KJV'] || p || s || null;
}
export function verseIndex(lang) {
  const b = bibleForLang(lang);
  if (!b) return null;
  if (!ctx.indexes[b.id]) ctx.indexes[b.id] = new VerseIndex(b);
  return ctx.indexes[b.id];
}

// ---------------------------------------------------------------------------
// Item builders: everything that can be shown becomes an "item" {kind, content, label, short}
// ---------------------------------------------------------------------------
/** The look for a kind of content: the main look, or the song / scripture look when one is chosen. */
export function themeFor(kind) {
  const own = kind === 'song' ? ctx.settings.songTheme : kind === 'scripture' || kind === 'lexicon' ? ctx.settings.scriptureTheme : null;
  const th = fullTheme(own || ctx.settings.theme || DEFAULT_THEME);
  return ctx.settings.minTextOn ? withMinText(th, ctx.settings.minTextSize) : th;
}

/** The other built-in Bible, in the other language (Malayalam ↔ English). */
function companionBible(p) {
  const other = p?.lang === 'ml' ? ctx.bibles.KJV : p?.lang === 'en' ? ctx.bibles.MAL1910 : null;
  return other && other.id !== p.id ? other : null;
}
/** The version shown under the main one: the chosen second Bible, or the other built-in language. */
export function parallelBible() {
  const p = primaryBible();
  const s = secondaryBible();
  if (s && s.lang !== p.lang) return s;
  return companionBible(p) || s || null;
}
/** Short version name for the reference line. */
export function versionName(b) {
  if (!b) return '';
  return b.id === 'MAL1910' ? 'സത്യവേദപുസ്തകം' : b.id === 'KJV' ? 'KJV' : (b.name || b.id);
}

export function scriptureContent(ref) {
  const p = primaryBible();
  // Projected verses always carry English and Malayalam: when no second version in the other
  // language is chosen, the other built-in Bible goes underneath the main text.
  const s = parallelBible();
  let verses = p.passage(ref);
  let parallel = s ? s.passage(ref) : null;
  // the 1910 Malayalam text has a few empty verse slots; fall back to the other version
  if (verses.every((v) => !v.text) && parallel) { verses = parallel; parallel = null; }
  if (parallel && parallel.every((v) => !v.text)) parallel = null;
  return {
    ref: formatRef(ref, p.lang),
    refAlt: s ? formatRef(ref, s.lang) : '',
    version: versionName(p),
    secondaryVersion: s ? versionName(s) : '',
    verses, parallel,
  };
}

/** A reference becomes a list of items: single verse -> whole chapter (so Next reads on); range -> chunks. */
export function scriptureList(ref) {
  const p = primaryBible();
  const items = [];
  if (ref.verse && !ref.verseEnd) {
    const n = p.verseCount(ref.book, ref.chapter);
    for (let v = 1; v <= n; v++) items.push(scriptureItem({ book: ref.book, chapter: ref.chapter, verse: v }));
    return { items, index: ref.verse - 1, source: { type: 'scripture', key: `${ref.book}.${ref.chapter}` } };
  }
  // Short ranges such as John 3:16-17 stay together on one slide (see passageChunks).
  for (const c of passageChunks(p, { book: ref.book, chapter: ref.chapter, verse: ref.verse || 1, verseEnd: ref.verseEnd || p.verseCount(ref.book, ref.chapter) }, parallelBible())) {
    items.push(scriptureItem({ book: ref.book, chapter: ref.chapter, ...c }));
  }
  items.forEach((it) => { if (it.ref.verseEnd === it.ref.verse) it.ref.verseEnd = null; });
  return { items: items.map((it) => scriptureItem(it.ref)), index: 0, source: { type: 'scripture', key: refKey(ref) } };
}

export function scriptureItem(ref) {
  const content = scriptureContent(ref);
  return { kind: 'scripture', ref, content, label: content.ref, short: content.verses.map((v) => v.text).join(' ').slice(0, 80) };
}

/** A saved verse list as a runnable list: one item per reference, for Previous / Next in the sermon. */
export function verseSetItems(set) {
  return buildVerseSetItems(set, (r) => (r ? scriptureItem(r) : null));
}

export function songItems(song) {
  const s = ctx.settings;
  const footer = s.songFooter ? [song.title, song.author, song.ccli ? `CCLI ${song.ccli}` : '', s.ccliLicense ? `License ${s.ccliLicense}` : ''].filter(Boolean).join(' · ') : '';
  const slides = songSlides(song, { linesPerSlide: s.linesPerSlide, lang: s.uiLang });
  return {
    items: slides.map((sl) => ({ kind: 'song', content: { lines: sl.lines, translation: sl.translation, footer, label: sl.label }, label: `${song.title} – ${sl.label}`, short: sl.lines.join(' / '), slide: sl })),
    index: 0,
    source: { type: 'song', id: song.id, title: song.title },
    slides,
  };
}

export function slideItem(slide, pres) {
  let content = { ...slide };
  if (slide.type === 'verse' && slide.ref) content.resolved = scriptureContent(slide.ref);
  if (pres?.theme) content.theme = pres.theme;
  const label = slide.type === 'verse' && content.resolved ? content.resolved.ref : (slide.title || slide.body || slide.type || '').slice(0, 60);
  return { kind: 'slide', content, label: `${pres?.title || 'Slides'} – ${label}`, short: label };
}

export function presentationItems(pres) {
  return { items: (pres.slides || []).map((s) => slideItem(s, pres)), index: 0, source: { type: 'presentation', id: pres.id, title: pres.title } };
}

// ---------------------------------------------------------------------------
// Preview / Live engine
// ---------------------------------------------------------------------------
const pvMon = document.getElementById('pvMon');
const lvMon = document.getElementById('lvMon');

// Only the live monitor and the designer canvas move; every other monitor (preview, thumbnails,
// template cards) is drawn still: no animation, and a video background shows one frame instead of
// playing. A dozen playing copies of a 1080p video were the main cause of a slow, hot computer.
const MOVING = (el) => !document.body.classList.contains('lite') && (el.id === 'lvMon' || el.classList.contains('dz-mon'));
export function renderMonitor(el, state, mode = 'main') {
  let scaler = el.querySelector('.scaler');
  const still = !MOVING(el);
  if (!scaler) {
    scaler = h('div', { class: 'scaler' + (still ? ' still' : '') }, h('div', { class: 'mon-bg' }), h('div', { class: 'mon-fg' }));
    el.append(scaler);
  }
  // keep the background (and a playing video) when only the words change
  const width = el.clientWidth; // read before writing, so the browser doesn't lay out twice
  const p = frameParts(state || { kind: 'blank', theme: themeFor('text') }, mode, { mediaBase: ctx.mediaBase, still });
  const [bgEl, fgEl] = scaler.children;
  scaler.classList.toggle('still', still);
  const bgKey = p.bgKey + (still ? '|still' : '');
  if (bgEl._key !== bgKey) { bgEl.innerHTML = p.bg; bgEl._key = bgKey; }
  fgEl.innerHTML = p.content + p.overlays;
  const scale = (w = el.clientWidth) => { scaler.style.transform = `scale(${w / 1920})`; };
  scale(width);
  if (!el._ro) { el._ro = new ResizeObserver((es) => scale(es[0]?.contentRect.width ?? el.clientWidth)); el._ro.observe(el); }
  fitText(scaler);
  tickClocks(scaler);
}

// Thumbnails are drawn when they scroll into view (a long song or a template gallery no longer
// draws dozens of full-screen frames up front).
const lazyIO = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    lazyIO.unobserve(e.target);
    const f = e.target._lazy; e.target._lazy = null;
    if (f && e.target.isConnected) renderMonitor(e.target, f());
  }
}, { rootMargin: '300px' });
export function lazyMonitor(el, stateFn) { el._lazy = stateFn; lazyIO.observe(el); }

export function itemState(item) {
  if (!item) return { kind: 'blank', theme: themeFor('text') };
  return { kind: item.kind, content: item.content, theme: themeFor(item.kind), label: item.label };
}

export function setPreview(item, list = null) {
  ctx.live.preview = item;
  ctx.live.pvList = list;
  renderMonitor(pvMon, itemState(item));
  document.getElementById('pvLabel').textContent = item?.label || '';
}

// count each song once a day for the song usage report (CCLI)
const usageSeen = new Set();
function logUsage(id) {
  const key = `${new Date().toDateString()}|${id}`;
  if (usageSeen.has(key)) return;
  usageSeen.add(key);
  const song = ctx.songs?.find((s) => s.id === id);
  if (song) api.usage?.log({ id: song.id, title: song.title, author: song.author, ccli: song.ccli, copyright: song.copyright }).catch(() => {});
}

export function goLive(item, list = undefined) {
  const L = ctx.live;
  if (item === undefined) { item = L.preview; list = L.pvList; }
  if (!item) return;
  if (list !== undefined) L.list = list;
  if (L.list && L.list.items) {
    const idx = L.list.items.indexOf(item);
    if (idx >= 0) L.list.index = idx;
  }
  if (L.program !== item) { L.annotation = { strokes: [] }; ctx.emit('annotation', L.annotation); }
  L.program = item;
  remember(item);
  L.special = null;
  L.cleared = false;
  if (L.list?.source?.type === 'song') {
    logUsage(L.list.source.id);
    if (!follower.slides || L.followSource !== L.list.source.id) { follower.load(L.list.slides || [], L.list.index); L.followSource = L.list.source.id; }
    follower.current = L.list.index;
  }
  sendLive();
  // automatically advance the preview to the next item so "Go live" can be pressed again
  if (L.list && L.list.items[L.list.index + 1]) setPreview(L.list.items[L.list.index + 1], L.list);
  ctx.emit('live', L);
}

let feedPushed = new Set();
function feedItemFor(item) {
  if (!item) return null;
  if (item.kind === 'slide') {
    const c = item.content;
    if (c.type === 'verse' && c.resolved) return { kind: 'scripture', key: `s:${c.resolved.ref}`, ref: c.resolved.ref, refAlt: c.resolved.refAlt, verses: c.resolved.verses, parallel: c.resolved.parallel };
    if (c.type === 'quote') return { kind: 'excerpt', key: `q:${c.body}`, text: c.body };
    return { kind: 'slide', key: `sl:${c.id || c.title}`, title: c.title || '', items: c.items || [], body: c.body || '' };
  }
  if (item.kind === 'song') {
    const key = `song:${ctx.live.list?.source?.id}`;
    if (feedPushed.has(key)) return null;
    feedPushed.add(key);
    return { kind: 'song', key, title: ctx.live.list?.source?.title || '' };
  }
  if (item.kind === 'text' && item.excerpt) return { kind: 'excerpt', key: `q:${item.content.body}`, text: item.content.body };
  return null; // scripture & lexicon are added by the main process
}

export function sendLive() {
  const L = ctx.live;
  const item = L.special || L.program;
  const state = item ? itemState(item) : { kind: 'blank', theme: themeFor('text') };
  if (L.black) { state.kind = 'black'; }
  const nextItem = L.list?.items?.[L.list.index + 1] || null;
  state.next = nextItem ? { kind: nextItem.kind, content: nextItem.content } : null;
  state.stage = { ...L.stage, timer: stageTimer() };
  state.caption = L.captionOn ? L.caption : null;
  state.background = L.background || null;
  state.overlays = activeOverlays();
  state.annotation = L.annotation && L.annotation.strokes?.length ? L.annotation : null;
  state.transition = ctx.settings.transition || { type: 'fade', ms: 400 };
  state.remoteInfo = {
    items: (L.list?.items || []).map((it, i) => {
      // scripture and verse slides are listed in English for the phone (operators read English)
      const sc = it.kind === 'scripture' ? it.content : it.kind === 'slide' ? it.content?.resolved : null;
      if (sc) {
        const en = englishScripture(sc);
        return `${i + 1}. ${en.ref}${en.text ? ` – ${en.text}` : ''}`.slice(0, 70);
      }
      return `${i + 1}. ${it.short || it.label}`.slice(0, 70);
    }),
    index: L.list?.index ?? -1,
    detections: ctx.detections.slice(0, 8).map((d) => ({ label: d.label, labelEn: d.ref ? formatRef(d.ref, 'en') : '' })),
  };
  if (!L.black && !L.special) state.feedItem = feedItemFor(L.program);
  api.live.set(state);
  renderMonitor(lvMon, state);
  document.getElementById('lvLabel').textContent = L.black ? 'Black screen' : (item?.label || '');
  const cnt = document.getElementById('lvCount');
  if (cnt) cnt.textContent = !L.black && L.list?.items?.length > 1 && typeof L.list.index === 'number' && L.list.index >= 0 ? `${L.list.index + 1} / ${L.list.items.length}` : '';
  renderLiveList();
  updateLayerButtons();
  ctx.emit('output', state);
}

/** Overlays that are switched on, with their timers resolved for the outputs. */
function activeOverlays() {
  const list = ctx.live.overlayIds.map((id) => ctx.overlays.find((o) => o.id === id)).filter(Boolean)
    .map((o) => (o.type === 'timer' ? { ...o, timer: ctx.timers.resolve(o.timerId) } : o));
  const alert = alertOverlay(ctx.live.alert); // a quick alert (nursery call…) sits on top of everything
  return alert ? [...list, alert] : list;
}
function stageTimer() {
  const t = ctx.timers?.list.find((x) => x.stage && ctx.timers.isRunning(x.id));
  return t ? ctx.timers.resolve(t.id) : null;
}

// ---- layers (background / slide / overlays / audio), like a vision mixer ----
export function setBackground(bg) { ctx.live.background = bg; ctx.live.black = false; sendLive(); }
export function toggleOverlay(id, on) {
  const L = ctx.live;
  const has = L.overlayIds.includes(id);
  if (on ?? !has) { if (!has) L.overlayIds.push(id); } else L.overlayIds = L.overlayIds.filter((x) => x !== id);
  sendLive();
}
export function clearBackground() { ctx.live.background = null; sendLive(); }
export function clearOverlays() { ctx.live.overlayIds = []; ctx.hideAlert?.(); sendLive(); }
export function clearAudio() { ctx.audio.stopAll(); }
export function clearAll() {
  const L = ctx.live;
  // keep a copy for a few seconds so an accidental "Clear all" during the service can be taken back
  const snap = { black: L.black, special: L.special, program: L.program, list: L.list, index: L.list?.index, cleared: L.cleared, background: L.background, overlayIds: [...L.overlayIds], annotation: { strokes: [...(L.annotation?.strokes || [])] } };
  const hadSomething = L.program || L.special || L.background || L.overlayIds.length;
  Object.assign(L, { black: false, special: null, program: null, list: null, background: null, overlayIds: [], annotation: { strokes: [] } });
  ctx.emit('annotation', L.annotation);
  ctx.stopAuto?.(); ctx.hideAlert?.();
  ctx.audio.stopAll();
  sendLive(); updateToggles(); ctx.emit('live', L);
  if (hadSomething) toast('Cleared everything on the screen', false, { label: 'Undo', run: () => {
    Object.assign(L, { black: snap.black, special: snap.special, program: snap.program, list: snap.list, cleared: snap.cleared, background: snap.background, overlayIds: snap.overlayIds, annotation: snap.annotation });
    if (snap.list && typeof snap.index === 'number') snap.list.index = snap.index;
    ctx.emit('annotation', L.annotation);
    sendLive(); updateToggles(); ctx.emit('live', L);
  } });
}
function updateLayerButtons() {
  const L = ctx.live;
  const set = (id, on) => document.getElementById(id)?.classList.toggle('on', !!on);
  set('clrBg', L.background);
  set('clrSlide', L.program || L.special);
  set('clrOv', L.overlayIds.length);
  set('clrAudio', ctx.audio?.active);
}

let liveListSig = null;
function renderLiveList() {
  const el = document.getElementById('liveList');
  const L = ctx.live;
  // the cue list is the same until the list, its index or the shown item changes
  const sig = L.list;
  if (liveListSig && liveListSig.list === sig && liveListSig.index === (L.list?.index ?? -1) && liveListSig.prog === L.program && liveListSig.special === L.special) return;
  liveListSig = { list: sig, index: L.list?.index ?? -1, prog: L.program, special: L.special };
  el.innerHTML = '';
  (L.list?.items || []).forEach((it, i) => {
    const row = h('div', { class: 'li' + (i === L.list.index && !L.special ? ' cur' : ''), onclick: () => goLive(it) }, h('span', { class: 'n' }, i + 1), h('span', { class: 'tx' }, it.short || it.label));
    el.append(row);
  });
  el.querySelector('.cur')?.scrollIntoView({ block: 'nearest' });
}

export function next() {
  const L = ctx.live;
  if (L.black || L.special) { L.black = false; L.special = null; sendLive(); updateToggles(); return; }
  if (L.cleared && L.list?.items[L.list.index]) { goLive(L.list.items[L.list.index]); return; }
  if (L.list && L.list.index < L.list.items.length - 1) goLive(L.list.items[L.list.index + 1]);
  else if (L.preview && L.preview !== L.program) goLive();
}
export function prev() {
  const L = ctx.live;
  if (L.list && L.list.index > 0) goLive(L.list.items[L.list.index - 1]);
}
export function black() { ctx.live.black = !ctx.live.black; sendLive(); updateToggles(); }
export function clear() { ctx.stopAuto?.(); ctx.live.black = false; ctx.live.special = null; ctx.live.program = null; ctx.live.cleared = true; ctx.live.annotation = { strokes: [] }; ctx.emit('annotation', ctx.live.annotation); sendLive(); updateToggles(); ctx.emit('live', ctx.live); }
export function logo() {
  const s = ctx.settings;
  ctx.live.black = false;
  ctx.live.special = { kind: 'logo', content: { text: s.logoText || s.churchName, image: s.logoImage }, label: 'Logo' };
  sendLive(); updateToggles();
}
export function showSpecial(item) { ctx.live.black = false; ctx.live.special = item; sendLive(); updateToggles(); }

function updateToggles() {
  document.getElementById('btnBlack').classList.toggle('on', !!ctx.live.black);
  document.getElementById('btnCaption').classList.toggle('on', !!ctx.live.captionOn);
}

// ---------------------------------------------------------------------------
// Listening: transcription -> detection
// ---------------------------------------------------------------------------
export const follower = new SongFollower();
let worker = null, queue = null, cloudQueue = null, listener = null, stream = null, procAvg = 0, cloudAvg = 0;
let liveEventsOn = false, liveStartToken = 0, liveErrorAt = 0;
const recentRefs = new Map();
const songKeys = new Map();

let ensureLocal = () => {};
/** Cloud speech when chosen, or automatically when a speech key (or a Groq AI key) is set. */
export function useCloudSpeech(s = ctx.settings) { return s.asrEngine === 'cloud' || (s.asrEngine === 'auto' && !!s.speechCloudReady); }
/** Live Beam AI (streaming, CPU) is the default built-in speech engine; Whisper stays selectable. */
export function useLiveEngine(s = ctx.settings) { return s.asrLocal !== 'whisper'; }

async function stopStream() {
  const s = stream; stream = null;
  if (s) { try { await s.stop(); } catch { /* ignore */ } }
  try { await api.live.stop(); } catch { /* ignore */ }
}

/** Events from Live Beam AI in the main process: download, status, level, partial words, caption, final words. */
function onLiveEvent(ev) {
  if (!ev || !ev.type) return;
  const L = listening;
  if (ev.type === 'download') {
    L.state = 'downloading';
    L.progress = ev.total ? Math.min(100, Math.round((ev.loaded / ev.total) * 100)) : 0;
    L.mb = ev.total ? Math.round(ev.total / 1048576) : 0;
    ctx.emit('listening', L);
  } else if (ev.type === 'status') {
    if (ev.status === 'loading') { if (L.state !== 'downloading') L.state = 'loading'; }
    else if (ev.status === 'ready') { L.device = 'live'; L.model = ev.models || ''; L.state = stream?.running ? 'listening' : 'ready'; }
    else if (ev.status === 'stopped') { if (!stream?.running) L.state = 'stopped'; }
    ctx.emit('listening', L);
  } else if (ev.type === 'level') {
    L.level = ev.level; L.voiced = ev.voiced; L.hum = !!ev.hum; ctx.emit('level', L);
  } else if (ev.type === 'partial') {
    if (ev.final || !ev.text) { L.partial = null; ctx.emit('partial', null); return; }
    L.partial = { text: ev.text, translation: ev.translation || '', lang: ev.lang };
    ctx.emit('partial', L.partial);
  } else if (ev.type === 'caption') {
    if (ev.text) setCaption(ev.text);
  } else if (ev.type === 'final') {
    L.partial = null; ctx.emit('partial', null);
    if (!ev.text) return;
    L.lastMs = Math.round(ev.ms || 0); L.lastLang = ev.lang;
    ctx.emit('listening', L);
    onTranscript({ type: 'result', text: ev.text, ms: ev.ms, translation: ev.translation, live: true }, { live: true, language: ev.lang });
  } else if (ev.type === 'error') {
    if (!ev.soft || Date.now() - liveErrorAt > 15000) { liveErrorAt = Date.now(); toast(ev.message || 'Live Beam AI error', true); }
  }
}

export const listening = {
  state: 'stopped', device: '', model: '', progress: 0, level: 0, voiced: false, hum: false, error: '', live: false, partial: null,
  async start(deviceId) {
    if (this._starting) return;
    this._starting = true;
    try { await this._start(deviceId); } finally { this._starting = false; }
  },
  async _start(deviceId) {
    const self = this;
    ensureLocal = () => {
    if (!worker) {
      worker = new Worker(new URL('../workers/asr-worker.js', import.meta.url), { type: 'module' });
      worker.addEventListener('message', (e) => {
        const m = e.data;
        if (m.type === 'progress' && m.kind === 'asr') { self.progress = m.pct; self.state = 'downloading'; self.mb = m.mb; ctx.emit('listening', this); }
        if (m.type === 'status') { if (m.status === 'ready') { self.state = listener?.running ? 'listening' : 'ready'; self.device = m.device; self.model = m.model; } else if (m.status === 'loading') self.state = 'loading'; if (m.message) toast(m.message); ctx.emit('listening', this); }
        if (m.type === 'error') { self.error = m.message; toast(`Speech engine: ${m.message}`, true); ctx.emit('listening', this); }
      });
      queue = new AsrQueue(worker, (m, opts) => onTranscript(m, opts));
      ctx.semantic.attach(worker);
    }
      const key = `${ctx.settings.asrModel}|${ctx.settings.asrDevice}`;
      if (self._loadedKey !== key) { self._loadedKey = key; worker.postMessage({ type: 'load', model: ctx.settings.asrModel, device: ctx.settings.asrDevice }); }
    };
    const s = ctx.settings;
    const cloud = useCloudSpeech(s);
    const live = !cloud && useLiveEngine(s);
    this.live = live;
    if (live) {
      const token = ++liveStartToken;
      this.state = 'loading'; this.device = 'live'; this.model = ''; this.progress = 0; this.mb = 0; this.lastMs = 0; this.error = ''; this.partial = null;
      ctx.emit('listening', this);
      if (!liveEventsOn) { api.live.onEvent(onLiveEvent); liveEventsOn = true; }
      try {
        await api.live.start({ lang: s.speechLang, captions: s.captions, denoise: s.liveDenoise });
        if (token !== liveStartToken) { api.live.stop().catch(() => {}); return; }
        stream = new StreamListener({ onChunk: (c) => { if (stream) api.live.audio(c); } });
        await stream.start(deviceId);
        if (token !== liveStartToken) { await stopStream(); return; }
        this.state = 'listening';
        ctx.emit('listening', this);
      } catch (e) {
        if (token === liveStartToken) {
          await stopStream();
          this.state = 'stopped'; this.live = false; this.error = e.message;
          ctx.emit('listening', this);
        }
        throw e;
      }
      return;
    }
    if (cloud) {
      let warned = 0, limitWarned = 0;
      const groq = s.speechService === 'Groq';
      cloudQueue = new CloudAsrQueue(async (audio, o) => {
        const r = await api.asr.cloud({ audio, language: o.language, prompt: o.prompt, task: o.task });
        if (r?.error) throw Object.assign(new Error(r.error.message), r.error);
        return r;
      }, (m, o) => onTranscript(m, o), {
        // send each phrase as soon as it ends; slow down only when the service asks (see CloudAsrQueue)
        minInterval: groq ? 700 : 0,
        fallback: (audio, o) => { ensureLocal(); queue.push(audio, { ...o, model: ctx.settings.asrModel, device: ctx.settings.asrDevice }); },
        onError: (e) => { if (Date.now() - warned > 30000) { warned = Date.now(); toast(`${String(e.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')} — using the built-in model for now.`, true); } },
        onLimit: (ms) => { if (ms > 6000 && Date.now() - limitWarned > 120000) { limitWarned = Date.now(); toast(`${s.speechService || 'The speech service'} asked to slow down for ${Math.round(ms / 1000)} s (free plan limit) — the built-in model fills in meanwhile.`, true); } },
      });
      this.state = 'listening'; this.device = 'cloud'; this.model = s.cloudAsrModel; this.provider = s.speechService || (groq ? 'Groq' : 'your server');
    } else {
      cloudQueue = null;
      ensureLocal();
    }
    listener = new Listener({
      onSegment: (audio) => {
        const s2 = ctx.settings;
        const opts = { model: s2.asrModel, device: s2.asrDevice, language: s2.speechLang, task: 'transcribe', prompt: promptText() };
        const q = cloudQueue || queue;
        // the words go first: on a weak network the English caption must not hold the sermon back
        q.push(audio, opts);
        if (s2.captions === 'english' && s2.speechLang !== 'en') q.push(audio.slice(0), { ...opts, task: 'translate', captionOnly: true });
      },
      onLevel: (lvl, voiced) => { this.level = lvl; this.voiced = voiced; ctx.emit('level', this); },
      onState: (st) => { if (st === 'listening' && this.state === 'ready') this.state = 'listening'; ctx.emit('listening', this); },
    });
    listener.maxSeg = adaptiveMaxSegment(cloud ? cloudAvg : procAvg, { cloud });
    listener.pause = 0.5; // end a phrase at a short pause; fast speakers still get full sentences
    await listener.start(deviceId);
    if (this.state === 'ready' || this.state === 'stopped') this.state = this.model ? 'listening' : 'loading';
    ctx.emit('listening', this);
  },
  async stop() {
    liveStartToken++;
    await stopStream();
    this.live = false; this.partial = null; ctx.emit('partial', null);
    await listener?.stop();
    listener = null; cloudQueue = null;
    this.state = 'stopped';
    ctx.emit('listening', this);
    api.transcript.save((await api.feed.get()).id, ctx.transcript.map((s) => s.text).join('\n'));
  },
  get running() { return !!stream?.running || !!listener?.running; },
};

// Whisper "prompt": worship words, book names, the song being sung and recent words help it spell names right
function promptText() {
  const lastWords = ctx.transcript.slice(-2).map((s) => s.text).join(' ').split(/\s+/).slice(-25).join(' ');
  const L = ctx.live;
  const song = L.list?.source?.type === 'song' && L.program?.kind === 'song' ? L.program : null;
  return speechPrompt({
    lang: ctx.settings.speechLang,
    lastWords,
    song: song ? L.list.source.title : '',
    lines: song?.content?.lines || [],
    translation: song?.content?.translation || [],
  });
}

function onTranscript(m, opts) {
  if (m.type === 'error') return;
  // learn how fast this computer transcribes, and size the phrases to match
  if (m.cloud && m.ms) {
    if (!opts.captionOnly) {
      listening.lastMs = m.ms; ctx.emit('listening', listening);
      // weak WiFi: measure how long the cloud takes, and send longer phrases so we do not fall behind
      cloudAvg = cloudAvg ? cloudAvg * 0.7 + (m.ms / 1000) * 0.3 : m.ms / 1000;
      if (listener && cloudQueue) listener.maxSeg = adaptiveMaxSegment(cloudAvg, { cloud: true });
    }
  }
  if (m.ms && !m.cloud && !opts.captionOnly) {
    procAvg = procAvg ? procAvg * 0.7 + (m.ms / 1000) * 0.3 : m.ms / 1000;
    if (listener && !cloudQueue) listener.maxSeg = adaptiveMaxSegment(procAvg);
  }
  const text = (m.text || '').trim();
  if (!text) return;
  if (opts.captionOnly) { setCaption(text); return; }
  const seg = { t: Date.now(), text, ms: m.ms, refs: [] };
  if (opts.live && m.translation) seg.translation = m.translation;
  ctx.transcript.push(seg);
  if (ctx.transcript.length > 600) ctx.transcript.shift();
  // Live Beam AI sends its own caption events (already translated when asked)
  if (!opts.live && ctx.settings.captions === 'original') setCaption(text);
  analyse(seg);
  ctx.emit('transcript', seg);
}

/** Feed typed/pasted text through the same pipeline as speech (testing, or a typist without a mic). */
export function injectTranscript(text) { onTranscript({ type: 'result', text, ms: 0 }, {}); }
ctx.injectTranscript = injectTranscript;

let captionTimer = null;
function setCaption(text) {
  ctx.live.caption = { text };
  if (ctx.live.captionOn) sendLive();
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => { ctx.live.caption = null; if (ctx.live.captionOn) sendLive(); }, 7000);
}

function windowText(words = 40) {
  return ctx.transcript.slice(-3).map((s) => s.text).join(' ').split(/\s+/).slice(-words).join(' ');
}

function analyse(seg) {
  const s = ctx.settings;
  const bible = primaryBible();
  // 1) References said aloud, 2) quotations without a reference (keyword search over the Bible text)
  const lastRef = ctx.detections.find((d) => d.ref && d.kind !== 'lexicon')?.ref;
  const found = detectScripture(ctx.transcript.slice(-3).map((x) => x.text), { bible, lastRef, verseIndex, paraphrase: s.paraphraseDetect });
  for (const d of found) { if (d.kind !== 'keyword') seg.refs.push(d.ref); addDetection(d); }
  const refs = seg.refs;
  // 3) Meaning-based search (optional, needs the semantic index)
  if (s.semanticDetect && ctx.semantic.ready && !refs.length) {
    ctx.semantic.search(windowText(40)).then((hit) => { if (hit && hit.score >= 0.86) addDetection({ ref: hit, kind: 'semantic', confidence: Math.round(hit.score * 100) / 100 }); }).catch(() => {});
  }
  // 4) Greek / Hebrew word studies
  if (s.lexiconDetect && ctx.lexicon) {
    for (const e of ctx.lexicon.detect(windowText(20))) addDetection({ lexicon: e, kind: 'lexicon', confidence: 0.9 });
  }
  // 5) Songs: follow the lyrics when a song is live; otherwise suggest which song is being sung
  const L = ctx.live;
  if (s.songFollow && L.list?.source?.type === 'song' && !L.black) {
    const moved = follower.update(windowText(20), seg.text);
    if (moved && L.list.items[moved.index]) goLive(L.list.items[moved.index]);
  } else {
    // check the user's own songs (VerseVIEW imports included) first, then the built-in hymn library
    const text = windowText(30);
    const sug = ctx.songs.length ? identifySong(ctx.songs, text, songKeys) : [];
    if (sug.length) { ctx.suggestions = sug; ctx.emit('suggestions', sug); }
    if ((!sug.length || sug[0].score < 0.75) && ctx.api.hymns?.identify) checkHymnsSoon(sug);
  }
}
// The hymn library is checked at most every 3 s, always with the latest words heard
let hymnTimer = null, hymnBusy = false, lastHymnCheck = 0, hymnOwn = [];
function checkHymnsSoon(own) {
  hymnOwn = own;
  if (hymnTimer) return;
  hymnTimer = setTimeout(async () => {
    hymnTimer = null;
    if (hymnBusy) { checkHymnsSoon(hymnOwn); return; }
    hymnBusy = true; lastHymnCheck = Date.now();
    try {
      const hs = await ctx.api.hymns.identify(windowText(30), 3);
      const have = new Set(ctx.songs.map((x) => (x.title || '').toLowerCase()));
      const hymns = (hs || []).filter((x) => !have.has(x.title.toLowerCase())).map((x) => ({ hymn: x, score: x.score }));
      if (hymns.length) {
        const merged = [...hymnOwn, ...hymns].sort((a, b) => b.score - a.score).slice(0, 4);
        ctx.suggestions = merged; ctx.emit('suggestions', merged);
      }
    } catch {} finally { hymnBusy = false; }
  }, Math.max(600, 3000 - (Date.now() - lastHymnCheck)));
}

export function addDetection(d) {
  const key = d.lexicon ? `lex:${d.lexicon.id}` : refKey(d.ref);
  const now = Date.now();
  if (recentRefs.has(key) && now - recentRefs.get(key) < 90_000) return;
  recentRefs.set(key, now);
  if (d.lexicon) {
    d.label = `${d.lexicon.l} · ${d.lexicon.t} (${d.lexicon.id})`;
    d.item = { kind: 'lexicon', content: d.lexicon, label: d.label, short: d.lexicon.d };
  } else {
    const ref = { book: d.ref.book, chapter: d.ref.chapter, verse: d.ref.verse, verseEnd: d.ref.verseEnd };
    d.ref = ref;
    d.list = scriptureList(ref);
    d.item = d.list.items[d.list.index] || scriptureItem(ref);
    if (ref.verseEnd) d.item = d.list.items[0];
    d.label = formatRef(ref, primaryBible().lang);
  }
  d.t = now;
  d.id = `${key}:${now}`;
  ctx.detections.unshift(d);
  if (ctx.detections.length > 40) ctx.detections.pop();
  ctx.emit('detection', d);
  if (ctx.settings.autoBeam && d.kind === 'direct' && d.confidence >= ctx.settings.autoBeamThreshold && d.ref?.verse) {
    goLive(d.item, d.list);
  } else if (!ctx.live.preview || ctx.live.preview.kind === 'scripture' || ctx.live.preview.kind === 'lexicon') {
    setPreview(d.item, d.list || null);
  }
  sendRemoteInfoSoon();
}
let remoteTimer = null;
function sendRemoteInfoSoon() { clearTimeout(remoteTimer); remoteTimer = setTimeout(sendLive, 50); }

// ---------------------------------------------------------------------------
// Recently shown (jump back in) — kept on this computer, offered on the welcome screen and in quick search
// ---------------------------------------------------------------------------
let recentList = (() => { try { return cleanRecent(JSON.parse(localStorage.getItem('deepam-recent') || '[]')); } catch { return []; } })();
export function recentItems() { return recentList; }
export function forgetRecent() { recentList = []; try { localStorage.removeItem('deepam-recent'); } catch { /* ignore */ } ctx.emit('recent', recentList); }
function remember(item) {
  const L = ctx.live;
  const song = item.kind === 'song' && L.list?.source?.type === 'song' ? ctx.songs.find((s) => s.id === L.list.source.id) : null;
  const r = recentFromItem(item, song);
  if (!r || recentList[0]?.key === r.key) return;
  recentList = addRecent(recentList, r);
  try { localStorage.setItem('deepam-recent', JSON.stringify(recentList)); } catch { /* ignore */ }
  ctx.emit('recent', recentList);
}

// ---------------------------------------------------------------------------
// Navigation & boot
// ---------------------------------------------------------------------------
const VIEWS = [showView, liveView, songsView, slidesView, designView, bibleView, lexiconView, serviceView, notesView, settingsView];
let current = null;
export function show(id, arg) {
  if (ctx.settings?.simpleMode && ctx.info && id !== 'show') id = 'show'; // simple mode: Show screen only
  const v = VIEWS.find((x) => x.id === id) || VIEWS[0];
  document.querySelectorAll('#nav button[data-view]').forEach((b) => {
    const on = b.dataset.view === v.id;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const el = document.getElementById('view');
  if (current !== v) {
    try { localStorage.setItem('deepam-view', v.id); } catch { /* ignore */ }
    current?.unmount?.();
    el.innerHTML = '';
    current = v;
    el.dataset.view = v.id;
    v.mount(el, ctx);
  }
  v.onShow?.(arg);
}
ctx.show = show;
ctx.songKeys = songKeys;
Object.assign(ctx, { jumpSection, lazyMonitor, themeFor, ico, setBackground, toggleOverlay, clearBackground, clearOverlays, clearAudio, clearAll, setPreview, goLive, next, prev, black, clear, logo, showSpecial, sendLive, renderMonitor, itemState, scriptureItem, scriptureList, verseSetItems, songItems, presentationItems, slideItem, addDetection, listening, primaryBible, secondaryBible, parallelBible, bibleForLang, verseIndex, loadBible, refreshBibles, importBible, deleteBible, follower, recentItems, forgetRecent });
initTools(ctx);

// Screens grouped by what the operator is doing, in the order of a service week (numbers stay 1–9).
const NAV_GROUPS = [
  { en: 'Present', ml: 'അവതരണം', ids: ['show', 'live'] },
  { en: 'Prepare', ml: 'തയ്യാറെടുപ്പ്', ids: ['songs', 'slides', 'design'] },
  { en: 'Scripture', ml: 'തിരുവചനം', ids: ['bible', 'lexicon'] },
  { en: 'Plan & share', ml: 'ആസൂത്രണം', ids: ['service', 'notes'] },
];
const NAV_ABOUT = {
  show: 'Run the service',
  live: 'Verses follow the sermon',
  songs: 'Songs and 29,000 hymns',
  slides: 'Sermon slides, notices',
  design: 'How the screen looks',
  bible: 'Malayalam & English',
  lexicon: 'Greek & Hebrew words',
  service: 'Plan services ahead',
  notes: 'Notes on phones',
  settings: 'Screens, AI, look',
};

function buildNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = '';
  const ml = ctx.settings?.uiLang === 'ml';
  const mac = /Mac/i.test(navigator.platform);
  const item = (v) => {
    const n = VIEWS.indexOf(v) + 1;
    return h('button', { 'data-view': v.id, onclick: () => show(v.id), title: `${t(v.id)} — ${NAV_ABOUT[v.id] || ''}${n <= 9 ? `  (key ${n})` : ''}`, 'aria-label': `${t(v.id)}${NAV_ABOUT[v.id] ? ` — ${NAV_ABOUT[v.id]}` : ''}` },
      h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(v.id) }),
      h('span', { class: 'lb' }, h('span', { class: 'nm' }, t(v.id)), h('span', { class: 'lk', 'aria-hidden': 'true' }, '')),
      n <= 9 ? h('kbd', { class: 'nk', 'aria-hidden': 'true' }, String(n)) : null);
  };
  nav.append(
    h('div', { class: 'brand', title: 'Deepam Suite' }, h('span', { class: 'bm', 'aria-hidden': 'true', html: ico('flame') }), h('span', { class: 'bn' }, 'Deepam Suite')),
    h('button', { class: 'nav-search', onclick: () => ctx.openPalette?.(), title: 'Find any song, verse, screen or action (Ctrl/⌘ K)', 'aria-label': ml ? 'തിരയുക' : 'Search everything' }, h('span', { class: 'ic', 'aria-hidden': 'true', html: ico('search') }), h('span', { class: 'nm' }, ml ? 'തിരയുക' : 'Search…'), h('kbd', { 'aria-hidden': 'true' }, mac ? '⌘K' : 'Ctrl K')));
  const byId = Object.fromEntries(VIEWS.map((v) => [v.id, v]));
  for (const g of NAV_GROUPS) {
    nav.append(h('div', { class: 'nav-group' }, ml ? g.ml : g.en));
    for (const id of g.ids) if (byId[id]) nav.append(item(byId[id]));
  }
  // anything not in a group (future screens) and Settings, kept at the end
  for (const v of VIEWS) if (!NAV_GROUPS.some((g) => g.ids.includes(v.id)) && v.id !== 'settings') nav.append(item(v));
  nav.append(h('div', { class: 'nav-end' }, byId.settings ? item(byId.settings) : null));
  if (current) document.querySelectorAll('#nav button[data-view]').forEach((b) => {
    const on = b.dataset.view === current.id;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)));
}

/** Jump to the next chorus / verse / bridge… of the song on screen. */
export function jumpSection(type) {
  const L = ctx.live.list;
  if (!L?.items?.length) return false;
  const i = findSection(L.items, ctx.live.program ? L.index : -1, type);
  if (i < 0) { toast(`This song has no ${({ c: 'chorus', v: 'verse', p: 'pre-chorus', b: 'bridge', t: 'tag', e: 'ending', i: 'intro' })[type] || 'part like that'}`); return false; }
  goLive(L.items[i], L);
  return true;
}

function keyboard() {
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('.modal')) return; // quick search / dialogs own the keyboard
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (e.key === 'Escape') { if (typing) { document.activeElement.blur(); return; } if (e.shiftKey) clearAll(); else clear(); return; }
    if (/^F[1-4]$/.test(e.key)) { e.preventDefault(); [clearBackground, clear, clearOverlays, clearAudio][+e.key[1] - 1](); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); show('show'); ctx.emit('focus-search'); return; }
    if (typing) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'ArrowDown') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'ArrowUp') { e.preventDefault(); prev(); }
    else if (k === 'Enter') { e.preventDefault(); goLive(); }
    else if (SECTION_KEYS[k] && ctx.live.list?.items?.some((it) => it.slide)) { e.preventDefault(); jumpSection(SECTION_KEYS[k]); }
    else if (k === 'b' || k === '.') black();
    else if (k === 'l' || k === 'L') logo();
    else if (k === 'a' || k === 'A') ctx.toggleAnnotate?.();
    else if (/^[1-9]$/.test(k) && VIEWS[+k - 1]) show(VIEWS[+k - 1].id);
  });
}

function remote() {
  serveRemote(ctx, { goLive, songItems, scriptureList, toggleOverlay, clearOverlays, sendLive });
  api.onRemote((m) => {
    if (m.cmd === 'next') next();
    else if (m.cmd === 'prev') prev();
    else if (m.cmd === 'black') black();
    else if (m.cmd === 'clear') clear();
    else if (m.cmd === 'logo') logo();
    else if (m.cmd === 'goto' && ctx.live.list?.items[m.index]) goLive(ctx.live.list.items[m.index]);
    else if (m.cmd === 'showDetection' && ctx.detections[m.index]) { const d = ctx.detections[m.index]; goLive(d.item, d.list || null); }
    else if (m.cmd === 'stageMessage') { ctx.live.stage = { ...ctx.live.stage, message: m.text || '' }; sendLive(); }
    else if (m.cmd === 'timer') { ctx.live.stage = { ...ctx.live.stage, timerEnd: Date.now() + (m.minutes || 30) * 60000 }; sendLive(); }
    else if (m.cmd === 'clearAll') clearAll();
    else if (m.cmd === 'alert') { if (m.text) ctx.showAlert({ text: String(m.text).slice(0, 200), seconds: m.seconds ?? 30, position: 'bottom' }); else ctx.hideAlert(); }
    else if (m.cmd === 'section' && /^[cvpbtei]$/.test(m.type || '')) jumpSection(m.type);
  });
}

async function outputsUi() {
  const btnP = document.getElementById('btnProj'), btnS = document.getElementById('btnStage');
  const upd = (st) => { btnP.classList.toggle('on', st.projector); btnS.classList.toggle('on', st.stage); };
  api.output.onChange(upd);
  upd(await api.output.status());
  btnP.onclick = async () => { const st = await api.output.status(); if (st.projector) api.output.close('main'); else api.output.open('main', ctx.settings.projectorDisplayId); };
  btnS.onclick = async () => { const st = await api.output.status(); if (st.stage) api.output.close('stage'); else api.output.open('stage', ctx.settings.stageDisplayId); };
}

async function statusBar() {
  const el = document.getElementById('statusBar');
  const draw = (c) => {
    const u = ctx.info.urls;
    el.innerHTML = '';
    el.append(
      h('div', { class: 'st-row', title: 'Phone remote — click for the QR code' }, h('span', { class: 'ic', 'aria-hidden': 'true', html: ico('show') }), h('b', {}, 'Remote'), h('a', { onclick: () => show('settings', 'remote') }, u.remote.replace(/^https?:\/\//, '')), h('span', { class: 'st-pin' }, `PIN ${ctx.settings.remotePin}`)),
      h('div', { class: 'st-row', title: 'Notes on phones' }, h('span', { class: 'ic', 'aria-hidden': 'true', html: ico('notes') }), h('b', {}, 'Notes'), h('a', { onclick: () => show('notes') }, u.notes.replace(/^https?:\/\//, '')), c?.notes ? h('span', { class: 'st-pin' }, `${c.notes} on`) : null),
      h('div', { class: 'st-obs', title: 'OBS browser source (full screen)' }, `OBS · ${u.output.replace(u.ips[0] || '127.0.0.1', '127.0.0.1')}`),
    );
  };
  draw(ctx.info.clients);
  api.onClients(draw);
}

export async function reloadSettings() {
  const before = ctx.settings;
  ctx.settings = await api.settings.get();
  // restart listening straight away when the speech engine, language, captions or noise handling changes
  const speechSig = (s) => `${useCloudSpeech(s)}|${s.asrLocal}|${s.speechLang}|${s.captions}|${s.liveDenoise}`;
  if (listening.running && before && speechSig(before) !== speechSig(ctx.settings)) {
    const mic = localStorage.getItem('deepam-mic') || undefined;
    listening.stop().then(() => listening.start(mic)).catch((e) => toast(e.message, true));
  }
  setLang(ctx.settings.uiLang);
  const wasLite = document.body.classList.contains('lite');
  applyUi(ctx.settings, api);
  if (document.getElementById('nav')?.childElementCount) buildNav();
  if (ctx.settings.simpleMode && ctx.info && current && current.id !== 'show') show('show');
  if (ctx.info && wasLite !== document.body.classList.contains('lite')) sendLive();
  await refreshBibles();
  try { await loadBible(ctx.settings.primaryBible); }
  catch {
    ctx.settings = await api.settings.set({ primaryBible: 'MAL1910' });
    await loadBible('MAL1910');
  }
  if (ctx.settings.secondaryBible) {
    try { await loadBible(ctx.settings.secondaryBible); }
    catch { ctx.settings = await api.settings.set({ secondaryBible: '' }); }
  }
  return ctx.settings;
}
ctx.reloadSettings = reloadSettings;
ctx.refreshOverlays = async () => { ctx.overlays = await api.overlays.list(); ctx.live.overlayIds = ctx.live.overlayIds.filter((id) => ctx.overlays.some((o) => o.id === id)); ctx.emit('overlays', ctx.overlays); return ctx.overlays; };
ctx.refreshSongs = async () => { ctx.songs = await api.songs.list(); ctx.emit('songs', ctx.songs); warmSongKeys(); return ctx.songs; };
// Build search keys for big libraries a few hundred songs at a time while the computer is idle,
// so the first search and live song recognition are instant even with 10,000+ songs.
function warmSongKeys() {
  clearTimeout(warmSongKeys.t);
  if (songKeys.size > ctx.songs.length * 4) songKeys.clear(); // drop keys of old versions
  let i = 0;
  const step = (deadline) => {
    const songs = ctx.songs;
    while (i < songs.length && (deadline?.timeRemaining?.() ?? 5) > 2) {
      const s = songs[i++], v = `${s.id}@${s.updated || 0}`;
      if (!songKeys.has(v)) songKeys.set(v, songSearchKey(s));
      if (!songKeys.has('g:' + v)) songKeys.set('g:' + v, songTrigrams(s));
    }
    if (i < songs.length) warmSongKeys.t = setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(step, { timeout: 800 }) : step()), 0);
  };
  warmSongKeys.t = setTimeout(() => (window.requestIdleCallback || ((f) => f()))(step), 300);
}

// ---- Simple mode helpers: quick Bible and overlay controls ----
function simpleBibleDialog() {
  const input = h('input', { type: 'search', class: 'ml', placeholder: 'John 3:16 · യോഹന്നാൻ 3:16 · or words like peace', autocomplete: 'off' });
  const out = h('div', { style: { marginTop: '10px', maxHeight: '55vh', overflow: 'auto' } });
  let close;
  const show = (ref) => {
    const l = ctx.scriptureList(ref);
    if (!l?.items?.length) { toast('That verse was not found', true); return; }
    ctx.goLive(l.items[l.index], l);
    close?.();
    toast(`Showing ${l.items[l.index].label || 'verse'}`);
  };
  const row = (label, text, ref) => h('div', { class: 'row', style: { margin: '5px 0', gap: '10px' } },
    h('span', { class: 'grow' }, h('b', {}, label), h('div', { class: 'muted ml' }, text)),
    h('button', { class: 'primary', onclick: () => show(ref) }, 'Show'));
  const draw = () => {
    const q = input.value.trim();
    out.innerHTML = '';
    if (!q) { out.append(h('div', { class: 'muted' }, 'Type a reference (John 3:16), a few words, or Manglish. Press Enter to show the first match.')); return; }
    const bible = ctx.primaryBible();
    const refs = findReferences(q, { bible }).slice(0, 6);
    for (const r of refs) out.append(row(formatRef(r, bible.lang), (bible.verse(r.book, r.chapter, r.verse || 1) || '').slice(0, 110), r));
    if (!refs.length) {
      const lang = hasMalayalam(q) ? 'ml' : 'en';
      const idx = ctx.verseIndex(lang);
      const bib = ctx.bibleForLang(lang);
      const res = idx ? idx.search(q, 12, 1) : [];
      for (const r of res) out.append(row(formatRef(r, bib.lang), (bib.verse(r.book, r.chapter, r.verse) || '').slice(0, 110), r));
      if (!res.length) out.append(h('div', { class: 'empty' }, 'No verse found. Type a reference like John 3:16, or a word from the verse.'));
    }
  };
  let timer = null;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 200); });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      const r = findReferences(input.value.trim(), { bible: ctx.primaryBible() })[0];
      if (r) show(r);
      else out.querySelector('button.primary')?.click();
    }
  });
  close = ctx.modal({ title: '📖 Bible — find a verse and show it', body: h('div', {}, input, out) });
  draw();
  input.focus();
}
function simpleOverlaysDialog() {
  const listEl = h('div', {});
  let draw = () => {};
  const capBtn = h('button', { onclick: async () => {
    ctx.live.captionOn = !ctx.live.captionOn;
    if (ctx.live.captionOn && ctx.settings.captions === 'off') {
      // in simple mode the button must work on its own: turn on live captions in the spoken language
      try {
        await api.settings.set({ captions: 'original' });
        ctx.settings = await api.settings.get();
        toast('Live captions on: the words that are spoken');
      } catch { toast('Could not turn on captions'); }
    }
    sendLive(); updateToggles(); draw();
  } }, 'Captions: Off');
  draw = () => {
    listEl.innerHTML = '';
    const ovs = ctx.overlays || [];
    if (!ovs.length) listEl.append(h('div', { class: 'empty' }, 'No overlays yet. Add overlays in Show → Overlays, or use captions below.'));
    for (const o of ovs) {
      const on = ctx.live.overlayIds.includes(o.id);
      listEl.append(h('div', { class: 'row', style: { margin: '6px 0', gap: '10px' } },
        h('span', { class: 'grow' }, h('b', {}, o.name || o.type), h('span', { class: 'muted' }, ` · ${o.type}`)),
        h('button', { class: on ? 'primary' : '', onclick: () => { ctx.toggleOverlay(o.id, !on); draw(); } }, on ? 'On — hide' : 'Show')));
    }
    capBtn.textContent = `Captions (CC): ${ctx.live.captionOn ? 'On' : 'Off'}`;
    capBtn.className = ctx.live.captionOn ? 'primary' : '';
  };
  const offBtn = h('button', { class: 'danger', onclick: () => { clearOverlays(); draw(); } }, 'Turn all overlays off');
  ctx.modal({ title: '◧ Overlays on the screen', body: h('div', {},
    h('p', { class: 'muted', style: { margin: '0 0 8px' } }, 'Show or hide overlays on the projector. Captions show the spoken words on the lower third.'),
    listEl, h('div', { class: 'row wrap', style: { marginTop: '10px', gap: '8px' } }, capBtn, offBtn)) });
  draw();
}
async function boot() {
  document.head.append(h('style', {}, FRAME_CSS));
  await reloadSettings();
  ctx.info = await api.app.info();
  ctx.mediaBase = `${ctx.info.urls.local}/media/`;
  buildNav();
  hydrateIcons();
  setupResize(ctx);
  // load remaining data in the background
  Promise.all([loadBible('KJV'), loadBible('MAL1910')]).then(() => { verseIndex('en'); verseIndex('ml'); });
  fetch('/data/lexicon/strongs.json').then((r) => r.json()).then((d) => { ctx.lexicon = new Lexicon(d); ctx.emit('lexicon', ctx.lexicon); });
  ctx.semantic = new SemanticIndex(ctx);
  ctx.audio = new AudioEngine(() => { updateLayerButtons(); ctx.emit('audio', ctx.audio); });
  ctx.audio.base = ctx.mediaBase;
  ctx.timers = new Timers(api, () => { sendLive(); ctx.emit('timers'); });
  await Promise.all([ctx.refreshSongs(), ctx.timers.load(), ctx.refreshOverlays()]);
  // Refresh outputs when a running timer's paused text would otherwise go stale; clocks tick on the outputs themselves.
  setInterval(() => ctx.emit('tick'), 1000);

  document.getElementById('btnGoLive').onclick = () => goLive();
  document.getElementById('btnNext').onclick = next;
  document.getElementById('btnPrev').onclick = prev;
  document.getElementById('btnBlack').onclick = black;
  document.getElementById('btnLogo').onclick = logo;
  document.getElementById('btnAlert').onclick = () => ctx.alertDialog();
  ctx.on('alert', (a) => document.getElementById('btnAlert').classList.toggle('on', !!a));
  document.getElementById('clrBg').onclick = clearBackground;
  document.getElementById('clrSlide').onclick = clear;
  document.getElementById('clrOv').onclick = clearOverlays;
  document.getElementById('clrAudio').onclick = clearAudio;
  document.getElementById('clrAll').onclick = clearAll;
  document.getElementById('btnCaption').onclick = () => { ctx.live.captionOn = !ctx.live.captionOn; if (ctx.live.captionOn && ctx.settings.captions === 'off') toast('Choose a caption mode in Settings → Speech & AI.'); sendLive(); updateToggles(); };
  setPreview(null);
  sendLive();
  keyboard();
  remote();
  outputsUi();
  statusBar();
  // simple / accessible mode: leave the big buttons to go back to the full controls
  document.getElementById('simpleExit').onclick = async () => {
    await api.settings.set({ simpleMode: false });
    await reloadSettings();
    toast('Simple mode is off');
  };
  // simple mode: quick Bible, overlays, black/logo/clear/alert and next run-sheet item
  document.getElementById('simpleBible').onclick = simpleBibleDialog;
  document.getElementById('simpleOverlays').onclick = simpleOverlaysDialog;
  document.getElementById('simpleBlack').onclick = black;
  document.getElementById('simpleLogo').onclick = logo;
  document.getElementById('simpleClear').onclick = clear;
  document.getElementById('simpleClearAll').onclick = clearAll;
  document.getElementById('simpleAlert').onclick = () => ctx.alertDialog?.();
  document.getElementById('simpleVerses').onclick = () => ctx.verseSetsDialog?.();
  document.getElementById('simpleAnnotate').onclick = () => ctx.toggleAnnotate?.();
  // sync with another computer
  ctx.syncStatus = await api.sync.status();
  api.sync.onChange((st) => { ctx.syncStatus = st; ctx.emit('sync-status', st); });
  api.sync.onChanged(async () => {
    await ctx.refreshSongs();
    ctx.emit('sync');
    toast('Songs and plans updated from the other computer');
  });
  api.displays.onChange(() => ctx.emit('displays'));
  document.fonts.ready.then(() => { renderMonitor(pvMon, itemState(ctx.live.preview)); sendLive(); });
  // reopen the screen that was in use last time (the main screens only)
  const lastView = localStorage.getItem('deepam-view');
  show(ctx.settings.simpleMode ? 'show' : ['show', 'live', 'songs', 'slides', 'design', 'bible', 'service', 'notes'].includes(lastView) ? lastView : 'show');
  initQol(ctx, VIEWS);
  initAnnotation(ctx);
  initVerseSetUI(ctx);
}

boot().catch((e) => { console.error(e); document.body.innerHTML = `<pre style="color:#f88;padding:20px">Startup failed: ${e.stack || e}</pre>`; });
