import test from 'node:test';
import assert from 'node:assert/strict';
import { frameParts } from '../src/shared/render.js';
import { SLIDE_PACK, STATIC_PACK, MOTION_PACK, PACK_FAMILIES, PACK_FONTS, packById, applyPackTheme, packTitleSlide, packState } from '../src/shared/slidepack.js';

const render = (item, text = {}, custom = {}, preview = 'title') => frameParts(packState(item, text, custom, preview), 'main', { still: true });

test('slide pack: 50 still looks and 50 moving looks, all different', () => {
  assert.equal(SLIDE_PACK.length, 100);
  assert.equal(STATIC_PACK.length, 50);
  assert.equal(MOTION_PACK.length, 50);
  assert.equal(new Set(SLIDE_PACK.map((x) => x.id)).size, 100);
  assert.equal(new Set(SLIDE_PACK.map((x) => x.name)).size, 100);
  assert.equal(new Set(SLIDE_PACK.map((x) => `${x.art}:${x.v}`)).size, 100);
  assert.deepEqual(STATIC_PACK.map((x) => x.id), Array.from({ length: 50 }, (_, i) => `s${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(MOTION_PACK.map((x) => x.id), Array.from({ length: 50 }, (_, i) => `m${String(i + 1).padStart(2, '0')}`));
  assert.equal(PACK_FAMILIES.length, 8);
  for (const fam of PACK_FAMILIES) {
    const looks = SLIDE_PACK.filter((x) => x.family === fam);
    assert.ok(looks.filter((x) => x.kind === 'static').length >= 6, `${fam} has still looks`);
    assert.ok(looks.filter((x) => x.kind === 'motion').length >= 6, `${fam} has moving looks`);
  }
  for (const it of STATIC_PACK) assert.equal(it.motion, '', `${it.id} is still`);
  for (const it of MOTION_PACK) assert.ok(it.motion, `${it.id} has a motion`);
});

test('slide pack: every look draws its own art, with motion only on moving looks', () => {
  const seen = new Set();
  for (const it of SLIDE_PACK) {
    const p = render(it);
    assert.match(p.bg, /class="bg-pack /, `${it.id} draws pack art`);
    assert.match(p.bg, new RegExp(`data-art="${it.art}"`), `${it.id} art name`);
    assert.doesNotMatch(p.bg, /\bundefined\b|\bNaN\b/, `${it.id} has clean markup`);
    if (it.kind === 'static') assert.doesNotMatch(p.bg, /pk-m\b/, `${it.id} does not move`);
    else {
      assert.match(p.bg, /pk-m\b/, `${it.id} is marked moving`);
      assert.match(p.bg, new RegExp(`data-m="${it.motion}"`), `${it.id} motion token`);
    }
    seen.add(p.bg);
  }
  assert.equal(seen.size, 100, 'all 100 backgrounds are different');
});

test('slide pack: title layout, motion speed and custom words work on the title slide', () => {
  for (const it of SLIDE_PACK) {
    const p = render(it, { eyebrow: 'ST. THOMAS CHURCH', title: 'Grace & Truth', subtitle: 'Psalms', footer: '2026' });
    assert.match(p.content, new RegExp(`pk-layout pk-${it.layout}`), `${it.id} layout`);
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
    const live = render(packById('m10'), {}, {}, preview);
    assert.match(live.bg, /pk-m\b/);
    assert.match(p.content, /data-fit="/);
  }
  assert.match(render(packById('s10'), {}, {}, 'song').content, /Amazing grace/);
  assert.match(render(packById('m10'), {}, {}, 'scripture').content, /For God so loved the world/);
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
  const plain = frameParts({ kind: 'slide', content: { type: 'title', title: 'Welcome', eyebrow: 'St. Thomas', footer: '2026', subtitle: 'Hello' }, theme: { bg: { type: 'color', color: '#112233' } } }, 'main');
  assert.match(plain.content, /St\. Thomas/);
  assert.match(plain.content, /2026/);
  assert.match(plain.content, /Welcome/);
});
