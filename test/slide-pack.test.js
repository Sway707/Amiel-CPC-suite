import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { frameParts } from '../src/shared/render.js';
import { SLIDE_PACK, STATIC_PACK, MOTION_PACK, PACK_FAMILIES, PACK_FONTS, PACK_LAYOUTS, packById, applyPackTheme, packTitleSlide, packState } from '../src/shared/slidepack.js';

const render = (item, text = {}, custom = {}, preview = 'title') => frameParts(packState(item, text, custom, preview), 'main', { still: true });
const assetPath = (file) => fileURLToPath(new URL(`../src/shared/pack-assets/${file}`, import.meta.url));

test('slide pack: 58 still looks and 58 moving looks, all different', () => {
  assert.equal(SLIDE_PACK.length, 116);
  assert.equal(STATIC_PACK.length, 58);
  assert.equal(MOTION_PACK.length, 58);
  assert.equal(new Set(SLIDE_PACK.map((x) => x.id)).size, 116);
  assert.equal(new Set(SLIDE_PACK.map((x) => x.name)).size, 116);
  assert.equal(new Set(SLIDE_PACK.map((x) => `${x.art}:${x.v}`)).size, 116);
  assert.deepEqual(STATIC_PACK.map((x) => x.id), Array.from({ length: 58 }, (_, i) => `s${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(MOTION_PACK.map((x) => x.id), Array.from({ length: 58 }, (_, i) => `m${String(i + 1).padStart(2, '0')}`));
  assert.equal(PACK_FAMILIES.length, 9);
  for (const fam of PACK_FAMILIES) {
    const looks = SLIDE_PACK.filter((x) => x.family === fam);
    assert.ok(looks.filter((x) => x.kind === 'static').length >= 6, `${fam} has still looks`);
    assert.ok(looks.filter((x) => x.kind === 'motion').length >= 6, `${fam} has moving looks`);
  }
  for (const it of STATIC_PACK) assert.equal(it.motion, '', `${it.id} is still`);
  for (const it of MOTION_PACK) assert.ok(it.motion, `${it.id} has a motion`);
  assert.deepEqual(PACK_LAYOUTS, ['center', 'lower', 'upper', 'left', 'right', 'frame', 'banner', 'split']);
});

test('slide pack: every look draws its own art, with motion only on moving looks', () => {
  const seen = new Set();
  for (const it of SLIDE_PACK) {
    const p = render(it);
    assert.match(p.bg, /class="bg-pack /, `${it.id} draws pack art`);
    assert.match(p.bg, new RegExp(`data-art="${it.art}"`), `${it.id} art name`);
    assert.doesNotMatch(p.bg, /\bundefined\b|\bNaN\b/, `${it.id} has clean markup`);
    if (it.art === 'atelier') {
      assert.match(p.bg, /<img class="pk-art-img" src="[^"]*pack-assets\/[a-z0-9-]+\.jpg"/, `${it.id} uses a packaged artwork`);
      assert.ok(p.bg.includes(`pack-assets/${it.asset}`), `${it.id} uses its own file`);
      assert.doesNotMatch(p.bg, /<svg class="pk-svg/, `${it.id} is a painting, not a drawing`);
    } else {
      assert.doesNotMatch(p.bg, /pk-art-img/, `${it.id} is drawn, not a photograph`);
    }
    if (it.kind === 'static') assert.doesNotMatch(p.bg, /pk-m\b/, `${it.id} does not move`);
    else {
      assert.match(p.bg, /pk-m\b/, `${it.id} is marked moving`);
      assert.match(p.bg, new RegExp(`data-m="${it.motion}"`), `${it.id} motion token`);
    }
    seen.add(p.bg);
  }
  assert.equal(seen.size, 116, 'all 116 backgrounds are different');
});

test('slide pack Atelier: 16 artworks, 8 still and 8 moving, each file packaged', () => {
  const atelier = SLIDE_PACK.filter((x) => x.family === 'Atelier');
  assert.equal(atelier.length, 16);
  assert.equal(atelier.filter((x) => x.kind === 'static').length, 8);
  assert.equal(atelier.filter((x) => x.kind === 'motion').length, 8);
  assert.equal(new Set(atelier.map((x) => x.asset)).size, 16);
  assert.equal(new Set(atelier.map((x) => x.layout)).size >= 2, true, 'Atelier looks use both side layouts');
  for (const it of atelier) {
    assert.match(it.asset, /^[a-z0-9-]+\.jpg$/, `${it.id} asset name`);
    assert.ok(existsSync(assetPath(it.asset)), `${it.asset} exists`);
    assert.ok(statSync(assetPath(it.asset)).size > 60000, `${it.asset} is a full image`);
    if (it.kind === 'static') assert.doesNotMatch(it.theme.bg.pack.art, /motion/);
  }
  for (const id of ['s51', 's58', 'm51', 'm58']) assert.equal(packById(id).family, 'Atelier', `${id} is an Atelier look`);
  const moving = render(packById('m51'));
  assert.match(moving.bg, /class="pk-art-frame mp-a"/, 'moving artwork frame animates');
  assert.match(moving.bg, /class="pk-art-glow mp-glow"/, 'moving artwork has a slow glow');
  const still = render(packById('s51'));
  assert.doesNotMatch(still.bg, /mp-a|mp-glow/, 'still artwork does not animate');
});

test('slide pack: title layout, motion speed and custom words work on the title slide', () => {
  for (const it of SLIDE_PACK) {
    const p = render(it, { eyebrow: 'ST. THOMAS CHURCH', title: 'Grace & Truth', subtitle: 'Psalms', footer: '2026' });
    assert.match(p.content, new RegExp(`pk-layout pk-${it.layout}`), `${it.id} layout`);
    assert.match(p.content, /class="pk-title-veil"/, `${it.id} has a title veil`);
    for (const word of ['ST. THOMAS CHURCH', 'Grace &amp; Truth', 'Psalms', '2026']) assert.ok(p.content.includes(word), `${it.id} shows ${word}`);
  }
  const m = render(packById('m02'), { title: 'Grace & Truth' }, { speed: 2 }, 'title');
  assert.match(m.bg, /--pk-sp:0\.50/);
  const fast = render(packById('m02'), {}, { speed: 0.5 });
  assert.match(fast.bg, /--pk-sp:2\.00/);
  // moving looks keep motion on song and verse backgrounds too
  for (const preview of ['song', 'scripture']) {
    const p = render(packById('s10'), {}, {}, preview);
    assert.match(p.bg, /data-art="emblem"/);
    assert.doesNotMatch(p.bg, /pk-m\b/);
    assert.doesNotMatch(p.content, /pk-title-veil/, 'no title veil behind lyrics or verses');
    const live = render(packById('m10'), {}, {}, preview);
    assert.match(live.bg, /pk-m\b/);
    assert.match(p.content, /data-fit="/);
  }
  assert.match(render(packById('s10'), {}, {}, 'song').content, /Amazing grace/);
  assert.match(render(packById('m10'), {}, {}, 'scripture').content, /For God so loved the world/);
});

test('slide pack: the title layout picker moves the words and the veil, and does not change the saved look', () => {
  const before = packById('s07').theme.pack.layout;
  const th = applyPackTheme(packById('s07'), { layout: 'lower' });
  assert.equal(th.pack.layout, 'lower');
  assert.equal(th.valign, 'bottom');
  assert.equal(th.box.y, 42, 'lower layout uses the lower safe box');
  assert.equal(packById('s07').theme.pack.layout, before, 'look definition is not changed');
  const left = render(packById('s07'), {}, { layout: 'left' });
  assert.match(left.content, /pk-layout pk-left/);
  assert.match(left.content, /left:6%;top:12%;width:56%/, 'left layout box is used');
  assert.match(left.content, /pk-title-veil" style="background:linear-gradient\(to right/, 'veil follows the left layout');
  assert.match(render(packById('s07'), {}, { layout: 'banner' }).content, /pk-layout pk-banner/);
  assert.match(render(packById('s07'), {}, { layout: 'frame' }).content, /pk-layout pk-frame/);
  assert.equal(applyPackTheme(packById('s07'), { layout: 'wide' }).pack.layout, before, 'unknown layouts are ignored');
  assert.equal(applyPackTheme(packById('s07'), { layout: 'center' }).box.x, 11, 'centre layout uses the centre safe box');
  const slide = packTitleSlide('s07', { title: 'Grace' }, { layout: 'right' });
  assert.equal(slide.type, 'title');
  const p = frameParts(packState('s07', { title: 'Grace' }, { layout: 'right' }), 'main', { still: true });
  assert.match(p.content, /pk-layout pk-right/);
  assert.match(p.content, /left:38%;top:12%;width:56%/);
  assert.match(p.content, /pk-title-veil/);
});

test('slide pack: font, title size, colour and text can be customised and are escaped', () => {
  const th = applyPackTheme(packById('s01'), { font: 'Lora', titleSize: 500, color: '#12ab34', speed: 9 });
  assert.equal(th.fontFamily, 'Lora');
  assert.ok(PACK_FONTS.includes('Lora'));
  assert.equal(th.maxFontSize, 240, 'title size is capped');
  assert.equal(th.color, '#12ab34');
  assert.equal(th.bg.motionSpeed, 3, 'speed is capped');
  assert.equal(applyPackTheme(packById('s01'), { font: 'No Such Font', color: 'red', titleSize: -5 }).fontFamily, packById('s01').theme.fontFamily);
  const slide = packTitleSlide('m05', { eyebrow: '<b>Church</b>', title: 'Grace & Truth', subtitle: 'Psalm 23', footer: 'Vision' }, { font: 'Montserrat', titleSize: 176, color: '#ffeeaa' });
  assert.equal(slide.titleSize, 176);
  assert.equal(slide.type, 'title');
  const p = frameParts({ kind: 'slide', theme: applyPackTheme('m05', { font: 'Montserrat', titleSize: 176, color: '#ffeeaa' }), content: { ...slide, theme: applyPackTheme('m05', { font: 'Montserrat', titleSize: 176, color: '#ffeeaa' }) } }, 'main', { still: true });
  assert.match(p.content, /data-fit="176"/, 'title size is used');
  assert.match(p.content, /font-family:'Montserrat'/, 'font is used');
  assert.match(p.content, /color:#ffeeaa/, 'colour is used');
  assert.match(p.content, /&lt;b&gt;Church&lt;\/b&gt;/, 'words are escaped');
  assert.doesNotMatch(p.content, /<b>Church<\/b>/);
  const script = render(packById('m06'));
  assert.match(script.content, /pk-script/, 'script fonts get extra space');
  assert.match(script.content, /pk-eyebrow[^>]*style="[^"]*font-family:'Cinzel'/, 'script title keeps the small line in a clear serif');
  assert.match(script.content, /pk-foot[^>]*style="[^"]*font-family:'Cinzel'/);
  assert.match(script.content, /pk-sub[^>]*style="[^"]*font-family:'Lora'[^"]*font-style:italic/, 'script title uses an italic serif subtitle');
  assert.match(script.content, /pk-title-veil/);
  const plain = frameParts({ kind: 'slide', content: { type: 'title', title: 'Welcome', eyebrow: 'St. Thomas', footer: '2026', subtitle: 'Hello' }, theme: { bg: { type: 'color', color: '#112233' } } }, 'main');
  assert.match(plain.content, /St\. Thomas/);
  assert.match(plain.content, /2026/);
  assert.match(plain.content, /Welcome/);
  assert.doesNotMatch(plain.content, /pk-title-veil/, 'plain title slides have no pack veil');
});

test('slide pack: Plain for lyrics keeps the background picture and puts clean words in a lower third', () => {
  for (const it of SLIDE_PACK) {
    const th = applyPackTheme(it, { plain: true, font: 'Great Vibes', layout: 'right', titleSize: 200, plainSize: 72 });
    assert.equal(th.pack.plain, true, `${it.id} is in plain mode`);
    assert.equal(it.theme.pack.plain, false, `${it.id} look definition is not changed`);
    assert.equal(th.pack.layout, 'lower');
    assert.equal(th.fontFamily, 'Inter', `${it.id} uses the clean sans font`);
    assert.equal(th.fontWeight, 600);
    assert.equal(th.italic, false, `${it.id} drops italics`);
    assert.equal(th.uppercase, false, `${it.id} drops uppercase`);
    assert.equal(th.letterSpacing, 0, `${it.id} drops title letter spacing`);
    assert.deepEqual(th.box, { x: 4, y: 60, w: 92, h: 38 }, `${it.id} uses the lower-third band`);
    assert.equal(th.align, 'center');
    assert.equal(th.valign, 'bottom');
    assert.equal(th.maxFontSize, 72);
    assert.equal(th.minFontSize, Math.max(26, Math.round(72 * 0.45)));
    const p = render(it, { title: 'Amazing grace', lyrics: 'Amazing grace, how sweet the sound' }, { plain: true, plainSize: 72 }, 'song');
    assert.match(p.bg, /class="bg-pack /, `${it.id} keeps the pack background`);
    if (it.art === 'atelier') assert.ok(p.bg.includes(`pack-assets/${it.asset}`), `${it.id} keeps its artwork picture`);
    else assert.match(p.bg, new RegExp(`data-art="${it.art}"`), `${it.id} keeps its drawn picture`);
    assert.match(p.content, /left:4%;top:60%;width:92%;height:38%/, `${it.id} words sit in the lower third`);
    assert.match(p.content, /font-family:'Inter'/, `${it.id} uses Inter`);
    assert.match(p.content, /font-weight:600/, `${it.id} uses clean weight`);
    assert.doesNotMatch(p.content, /pk-title-veil/, `${it.id} has no title veil`);
    assert.ok(p.content.includes('Amazing grace, how sweet the sound'), `${it.id} shows the lyrics`);
    assert.doesNotMatch(p.content, /letter-spacing:[^0]/, `${it.id} adds no title spacing`);
  }
  assert.equal(applyPackTheme('s01', { plain: true }).maxFontSize, 64);
  assert.equal(applyPackTheme('s01', { plain: true, plainSize: 400 }).maxFontSize, 110, 'lyrics size is capped');
  assert.equal(applyPackTheme('s01', { plain: true, plainSize: 5 }).maxFontSize, 40, 'lyrics size has a floor');
  assert.equal(applyPackTheme('s01', { plain: true, font: 'Great Vibes', layout: 'left', titleSize: 200 }).fontFamily, 'Inter', 'plain mode ignores title font, layout and size');
  assert.equal(applyPackTheme('s01', { plain: false, font: 'Lora' }).fontFamily, 'Lora', 'plain false leaves title styling on');
  assert.equal(applyPackTheme('s01', { plain: true }).shadow, true, 'light words get a soft shadow');
  assert.equal(applyPackTheme('s01', { plain: true, color: '#12ab34' }).shadow, false, 'dark words stay clean');
  assert.equal(applyPackTheme('s01', { plain: true, speed: 2 }).bg.motionSpeed, 2, 'motion speed still works');
  assert.equal(applyPackTheme('m02', { plain: true, speed: 2 }).bg.motionSpeed, 2);
  const slide = packTitleSlide('s01', { eyebrow: 'St. Thomas', title: 'Welcome', footer: '2026' }, { plain: true });
  assert.equal(slide.type, 'title');
  assert.equal(slide.titleSize, 64);
  const sc = render(packById('s01'), {}, { plain: true }, 'scripture');
  assert.match(sc.content, /left:4%;top:60%;width:92%;height:38%/);
  assert.doesNotMatch(sc.content, /pk-title-veil/);
});
