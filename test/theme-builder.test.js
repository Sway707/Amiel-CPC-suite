import test from 'node:test';
import assert from 'node:assert/strict';
import { contentHtml, frameParts, fullTheme, DEFAULT_THEME, annotationSvg, shiftHue, motionStyleOf, MOTION_STYLES } from '../src/shared/render.js';
import { LOOK_TEMPLATES, LOOK_CATEGORIES } from '../src/shared/templates.js';
import { newVerseSet, addVerse, removeVerse, moveVerse, refsOf, verseSetItems, cleanRef } from '../src/shared/versesets.js';
import { mergeSync } from '../src/main/sync.js';

test('theme builder: primary and secondary lyrics sizes are applied to songs and Bible passages', () => {
  const th = fullTheme({ maxFontSize: 96, minFontSize: 40, secondaryScale: 62, secondaryColor: '#ffcc00', secondaryGap: 0.8, secondaryOpacity: 0.7, secondaryWeight: 500 });
  const song = contentHtml('song', { lines: ['യേശുവേ'], translation: ['Jesus'] }, th);
  assert.match(song, /data-fit="96" data-minfit="40"/);
  assert.match(song, /font-size:0\.62em/);
  assert.match(song, /color:#ffcc00/);
  assert.match(song, /margin-top:0\.8em/);
  assert.match(song, /opacity:0\.7/);
  assert.match(song, /font-weight:500/);
  // defaults work with older themes that have no secondary fields
  const old = contentHtml('song', { lines: ['A'], translation: ['B'] }, DEFAULT_THEME);
  assert.match(old, /font-size:0\.78em/);
  assert.doesNotMatch(old, /color:#ffcc00/);
  // primary size changes the fitted size
  const big = contentHtml('text', { body: 'x' }, fullTheme({ maxFontSize: 120 }));
  assert.match(big, /data-fit="120"/);
});

test('projected Bible passages carry both English and Malayalam, with the reference in both languages', () => {
  const c = {
    ref: 'John 3:16', refAlt: 'യോഹന്നാൻ 3:16', version: 'KJV',
    verses: [{ v: 16, text: 'For God so loved the world' }],
    parallel: [{ v: 16, text: 'ദൈവം ലോകത്തെ സ്നേഹിച്ചു' }],
  };
  const th = fullTheme({ refStyle: 'pill', secondaryScale: 70 });
  const html = contentHtml('scripture', c, th);
  assert.match(html, /For God so loved the world/);
  assert.match(html, /ദൈവം ലോകത്തെ സ്നേഹിച്ചു/);
  assert.match(html, /ref ref-pill/);
  assert.match(html, /refalt">· യോഹന്നാൻ 3:16/);
  assert.match(html, /font-size:0\.70em/);
  assert.match(html, /<span class="ver">KJV<\/span>/);
  // a look can still switch the second version off
  const off = contentHtml('scripture', c, fullTheme({ showParallel: false }));
  assert.doesNotMatch(off, /ദൈവം ലോകത്തെ സ്നേഹിച്ചു/);
  // scripture slides and presentation verse slides use the same renderer
  const slide = frameParts({ kind: 'slide', content: { type: 'verse', resolved: c }, theme: th }, 'main');
  assert.match(slide.content, /ദൈവം ലോകത്തെ സ്നേഹിച്ചു/);
});

test('motion graphics: every style draws its own layer and older motion:true means drift', () => {
  assert.equal(motionStyleOf({}), 'none');
  assert.equal(motionStyleOf({ motion: true }), 'drift');
  assert.equal(motionStyleOf({ motion: true, motionStyle: 'aurora' }), 'aurora');
  assert.equal(motionStyleOf({ motion: false, motionStyle: 'aurora' }), 'none');
  assert.equal(shiftHue('#ff0000', 120), '#00ff00');
  const base = { ...DEFAULT_THEME, bg: { ...DEFAULT_THEME.bg, type: 'gradient', motion: true } };
  for (const style of Object.keys(MOTION_STYLES)) {
    if (style === 'none') continue;
    const theme = fullTheme({ ...base, bg: { ...base.bg, motionStyle: style, motionColor: '#ffffff' } });
    const p = frameParts({ kind: 'song', content: { lines: ['x'] }, theme }, 'main');
    if (style === 'drift') assert.match(p.bg, /class="bg-move"/);
    else {
      assert.match(p.bg, new RegExp(`class="bg-motion bg-${style}"`), style);
      assert.match(p.bg, /--mc:#ffffff/);
    }
  }
  const fast = frameParts({ kind: 'text', content: { body: 'x' }, theme: fullTheme({ bg: { ...base.bg, motionStyle: 'drift', motionSpeed: 2 } }) }, 'main');
  assert.match(fast.bg, /animation-duration:13s/);
  const off = frameParts({ kind: 'text', content: { body: 'x' }, theme: fullTheme({ bg: { ...base.bg, motion: false } }) }, 'main');
  assert.doesNotMatch(off.bg, /bg-motion|bg-move/);
  // black hides everything including motion
  const black = frameParts({ kind: 'black', theme: fullTheme(base) }, 'main');
  assert.doesNotMatch(black.bg, /bg-motion|bg-move/);
});

test('motion looks are made for a projector: dark ground, large bright words, motion chosen', () => {
  assert.ok(LOOK_CATEGORIES.includes('Motion'));
  const motion = LOOK_TEMPLATES.filter((t) => t.category === 'Motion');
  assert.ok(motion.length >= 6, 'at least six motion themes');
  for (const t of motion) {
    const th = fullTheme(t);
    assert.ok(th.bg.motion, `${t.name} moves`);
    assert.ok(MOTION_STYLES[motionStyleOf(th.bg)] && motionStyleOf(th.bg) !== 'none', t.name);
    assert.ok(th.maxFontSize >= 80, `${t.name} has large text`);
    assert.match(th.color, /^#[0-9a-f]{6}$/i);
  }
  // every look fills in the new theme fields
  for (const t of LOOK_TEMPLATES) {
    const th = fullTheme(t);
    assert.equal(typeof th.secondaryScale, 'number', t.name);
    assert.ok(th.secondaryScale >= 30 && th.secondaryScale <= 140, t.name);
    assert.ok(['plain', 'pill', 'bar', 'underline'].includes(th.refStyle), t.name);
  }
  // new projector looks exist in the other categories too
  assert.ok(LOOK_TEMPLATES.some((t) => t.name === 'Proclaimer' && t.category === 'Scripture'));
  assert.ok(LOOK_TEMPLATES.some((t) => t.name === 'Bold Word' && t.category === 'Scripture'));
});

test('annotations: pen, highlighter and text notes go to the projector with the main slide only', () => {
  const annotation = {
    strokes: [
      { t: 'pen', color: '#ff4d4d', width: 8, pts: [[100, 200], [300, 260]] },
      { t: 'hl', color: '#ffd43b', width: 24, pts: [[400, 500], [700, 500]] },
      { t: 'note', x: 900, y: 300, text: 'Grace <b>& truth</b>', color: '#ffffff', size: 48 },
    ],
  };
  const svg = annotationSvg(annotation);
  assert.match(svg, /class="annot-layer"/);
  assert.match(svg, /<path d="M100 200 L300 260" fill="none" stroke="#ff4d4d" stroke-width="8"/);
  assert.match(svg, /opacity="0\.38"/);
  assert.match(svg, /Grace &lt;b&gt;&amp; truth&lt;\/b&gt;/);
  assert.equal(annotationSvg(null), '');
  assert.equal(annotationSvg({ strokes: [] }), '');
  // a single tap still draws a dot
  assert.match(annotationSvg({ strokes: [{ t: 'pen', pts: [[50, 60]] }] }), /M50 60 L51 60/);
  const state = { kind: 'song', content: { lines: ['Amazing grace'] }, annotation };
  const main = frameParts(state, 'main');
  assert.match(main.overlays, /annot-layer/);
  assert.doesNotMatch(main.content, /annot-layer/);
  assert.doesNotMatch(frameParts(state, 'lower').overlays, /annot-layer/);
  assert.doesNotMatch(frameParts({ ...state, kind: 'black' }, 'main').overlays, /annot-layer/);
  assert.doesNotMatch(frameParts({ ...state, kind: 'stage' }, 'stage').content, /annot-layer/);
});

test('verse lists: make a set list, add, reorder, remove and run it through the show engine', () => {
  const ref = (b, c, v, e = null) => ({ book: b, chapter: c, verse: v, verseEnd: e });
  let set = newVerseSet({ name: 'Sunday sermon' });
  assert.equal(set.name, 'Sunday sermon');
  assert.equal(set.items.length, 0);
  assert.equal(cleanRef({ book: 999, chapter: 1, verse: 1 }), null, 'unknown book is rejected');
  assert.deepEqual(cleanRef({ book: 42, chapter: 3, verse: 16, verseEnd: 16 }), { book: 42, chapter: 3, verse: 16, verseEnd: null });
  set = addVerse(set, ref(42, 3, 16));
  set = addVerse(set, ref(43, 3, 16, 21));
  set = addVerse(set, ref(42, 3, 16)); // already there
  set = addVerse(set, { book: 'x' }); // bad ref ignored
  assert.equal(set.items.length, 2);
  assert.deepEqual(refsOf(set).map((r) => `${r.book}.${r.chapter}.${r.verse}`), ['42.3.16', '43.3.16']);
  const [a, b] = set.items;
  set = moveVerse(set, b.id, -1);
  assert.deepEqual(set.items.map((x) => x.id), [b.id, a.id]);
  assert.deepEqual(set.items.map((x) => x.id), [b.id, a.id], 'move at the edge does nothing');
  assert.equal(moveVerse(set, a.id, 1).items.map((x) => x.id).join(), [b.id, a.id].join());
  set = removeVerse(set, a.id);
  assert.equal(set.items.length, 1);
  // build a runnable list: one item per reference, in list order, marked as a verse set
  const list = verseSetItems(set, (r) => ({ kind: 'scripture', ref: r, label: `${r.book}:${r.chapter}:${r.verse}` }));
  assert.equal(list.items.length, 1);
  assert.equal(list.items[0].label, '43:3:16');
  assert.equal(list.source.type, 'verseset');
  assert.equal(list.source.title, 'Sunday sermon');
  assert.equal(list.index, 0);
  // an empty set makes an empty list, never throws
  assert.deepEqual(verseSetItems(newVerseSet(), () => null).items, []);
});

test('verse lists sync between computers like service plans', () => {
  const local = { songs: [], presentations: [], services: [], verseSets: [{ id: 'v1', name: 'Church copy', updated: 100 }], deleted: {} };
  const remote = { songs: [], presentations: [], services: [], verseSets: [{ id: 'v1', name: 'Home copy', updated: 200 }, { id: 'v2', name: 'Home only', updated: 150 }], deleted: {} };
  const m = mergeSync(local, remote);
  assert.deepEqual(m.verseSets.map((x) => x.id), ['v1', 'v2']);
  assert.equal(m.verseSets.find((x) => x.id === 'v1').name, 'Home copy');
});
