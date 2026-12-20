import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serveRemote } from '../src/renderer/control/remoteapi.js';
import { Bible, formatRef, passageChunks } from '../src/shared/bible.js';

const kjv = new Bible(JSON.parse(fs.readFileSync(new URL('../data/bible/kjv.json', import.meta.url))));
const mal = new Bible(JSON.parse(fs.readFileSync(new URL('../data/bible/mal.json', import.meta.url))));

function scriptureListFor(primary, secondary) {
  return (ref) => {
    const items = [];
    const mk = (r) => {
      const verses = primary.passage(r);
      const parallel = secondary ? secondary.passage(r) : null;
      const content = { ref: formatRef(r, primary.lang), refAlt: secondary ? formatRef(r, secondary.lang) : '', verses, parallel };
      return { kind: 'scripture', ref: r, content, label: content.ref, short: verses.map((v) => v.text).join(' ') };
    };
    if (ref.verse && !ref.verseEnd) {
      const n = primary.verseCount(ref.book, ref.chapter);
      for (let v = 1; v <= n; v++) items.push(mk({ book: ref.book, chapter: ref.chapter, verse: v }));
      return { items, index: ref.verse - 1, source: { type: 'scripture', key: `${ref.book}.${ref.chapter}` } };
    }
    for (const c of passageChunks(primary, { book: ref.book, chapter: ref.chapter, verse: ref.verse || 1, verseEnd: ref.verseEnd || primary.verseCount(ref.book, ref.chapter) })) {
      items.push(mk({ book: ref.book, chapter: ref.chapter, ...c }));
    }
    return { items, index: 0, source: { type: 'scripture', key: `${ref.book}.${ref.chapter}.${ref.verse || 0}` } };
  };
}

function setup({ primary = 'en' } = {}) {
  const isMl = primary === 'ml';
  const mainBible = isMl ? mal : kjv;
  const secondBible = isMl ? kjv : null;
  let handler;
  const live = { program: null, list: null, overlayIds: [], stage: {} };
  const songs = [{
    id: 's1', title: 'Amazing Grace', author: 'John Newton', language: 'en',
    sections: [{ id: 'a', type: 'verse', label: 'Verse 1', lines: ['Amazing grace! How sweet the sound', 'That saved a wretch like me!'] }], order: ['a'],
  }];
  const services = [{
    id: 'svc1', title: 'Sunday service', date: '2026-12-20',
    items: [
      { id: 'i1', type: 'section', text: 'Welcome' },
      { id: 'i2', type: 'song', songId: 's1' },
      { id: 'i3', type: 'scripture', ref: { book: 42, chapter: 3, verse: 16, verseEnd: 17 } },
      { id: 'i4', type: 'text', text: 'Announcements' },
      { id: 'i5', type: 'media', name: 'intro.mp4' },
      { id: 'i6', type: 'presentation', presId: 'p1', title: 'The Armour of God' },
    ],
  }];
  const pres = { id: 'p1', title: 'The Armour of God', slides: [{ id: 's1', type: 'verse', ref: { book: 48, chapter: 6, verse: 14 } }] };
  const scriptureContent = (r) => ({ ref: formatRef(r, mainBible.lang), refAlt: secondBible ? formatRef(r, secondBible.lang) : '', verses: mainBible.passage(r), parallel: secondBible ? secondBible.passage(r) : null });
  const api = {
    remoteApi: { serve: (h) => { handler = h; }, changed: () => {} },
    services: { list: async () => services },
    presentations: { list: async () => [pres] },
    verseSets: { list: async () => [] },
    hymns: { search: async () => [] },
    overlays: {},
  };
  const ctx = {
    songs, settings: { uiLang: 'en', linesPerSlide: 2 }, live, overlays: [], detections: [], api,
    primaryBible: () => mainBible, parallelBible: () => secondBible,
    bibleForLang: (lang) => (isMl && lang === 'en' ? kjv : mainBible), verseIndex: () => null,
    emit: () => {}, on: () => () => {}, refreshSongs: async () => {}, refreshOverlays: async () => {},
    presentationItems: (p) => ({
      items: p.slides.map((s) => { const resolved = scriptureContent(s.ref); return { kind: 'slide', content: { ...s, resolved }, label: `${p.title} – ${resolved.ref}`, short: resolved.ref }; }),
      index: 0, source: { type: 'presentation', id: p.id, title: p.title },
    }),
  };
  const songItems = (song) => ({
    items: [{ kind: 'song', content: { lines: song.sections[0].lines, label: 'Verse 1' }, label: `${song.title} – Verse 1`, short: song.sections[0].lines[0], slide: { label: 'Verse 1' } }],
    index: 0, source: { type: 'song', id: song.id, title: song.title }, slides: [],
  });
  serveRemote(ctx, {
    goLive: (item, list) => { live.program = item; if (list) live.list = list; },
    songItems, scriptureList: scriptureListFor(mainBible, secondBible), toggleOverlay: () => {}, clearOverlays: () => {}, sendLive: () => {},
  });
  return { call: (op, args) => handler(op, args), live };
}

test('remote set list: shows the run sheet and presents song and Bible items', async () => {
  const { call, live } = setup();
  const s = await call('setlist.get', {});
  assert.equal(s.id, 'svc1');
  assert.equal(s.items[0].type, 'section');
  assert.equal(s.items[0].label, 'Welcome');
  assert.equal(s.items[1].label, 'Amazing Grace');
  assert.equal(s.items[2].label, 'John 3:16-17');
  assert.equal(s.items[2].type, 'scripture');
  assert.equal(s.items[4].playable, false); // media is started on the computer

  const r = await call('setlist.present', { index: 1, slide: 0 });
  assert.equal(r.title, 'Amazing Grace');
  assert.equal(r.slides.length, 1);
  assert.equal(r.slides[0].tag, 'Verse 1');
  assert.equal(live.program.kind, 'song');

  const b = await call('setlist.present', { index: 2, slide: 0 });
  assert.equal(b.slides.length, 1);
  assert.equal(b.slides[0].tag, 'John 3:16-17');
  assert.equal(b.slides[0].text.includes('For God so loved the world'), true);
  assert.equal(b.slides[0].text.includes('God sent not his Son'), true);
});

test('remote Bible: lists a chapter and shows several verses on one slide', async () => {
  const { call, live } = setup();
  const ch = await call('bible.chapter', { book: 42, chapter: 3 });
  assert.equal(ch.ref, 'John 3');
  assert.equal(ch.verses.length, kjv.verseCount(42, 3));
  assert.ok(ch.verses[15].text.includes('For God so loved'));

  const r = await call('bible.present', { ref: { book: 42, chapter: 3, verse: 16, verseEnd: 17 } });
  assert.equal(r.label, 'John 3:16-17');
  assert.equal(r.slides, 1);
  assert.equal(r.verses, 2);
  assert.equal(live.program.content.verses.length, 2);

  const single = await call('bible.present', { ref: { book: 42, chapter: 3, verse: 16 } });
  assert.equal(single.label, 'John 3:16');
  assert.equal(live.program.content.verses.length, 1);

  // an end before the start is ignored, and a too-large end is cut to the chapter
  await call('bible.present', { ref: { book: 42, chapter: 3, verse: 17, verseEnd: 16 } });
  assert.equal(live.program.label, 'John 3:17');
  await call('bible.present', { ref: { book: 42, chapter: 3, verse: 35, verseEnd: 99 } });
  assert.equal(live.program.content.verses.length, kjv.verseCount(42, 3) - 34);
});

test('remote shows verses in English when the main Bible is Malayalam; the screen keeps both languages', async () => {
  const { call, live } = setup({ primary: 'ml' });
  const mlText = (t) => /[\u0D00-\u0D7F]/.test(t || '');

  const ch = await call('bible.chapter', { book: 42, chapter: 3 });
  assert.equal(ch.ref, 'John 3');
  assert.equal(ch.verses.length, kjv.verseCount(42, 3));
  assert.ok(ch.verses[15].text.includes('For God so loved'));
  assert.equal(mlText(ch.verses.map((v) => v.text).join(' ')), false);

  const hits = await call('bible.search', { q: 'John 3:16' });
  const hit = hits.find((x) => x.label === 'John 3:16');
  assert.ok(hit);
  assert.ok(hit.text.includes('For God so loved'));

  // pressing Show still projects both languages, and the phone message is in English
  const r = await call('bible.present', { ref: { book: 42, chapter: 3, verse: 16, verseEnd: 17 } });
  assert.equal(r.label, 'John 3:16-17');
  assert.equal(r.native, 'യോഹന്നാൻ 3:16-17');
  assert.equal(live.program.content.ref, 'യോഹന്നാൻ 3:16-17');
  assert.equal(live.program.content.refAlt, 'John 3:16-17');
  assert.equal(mlText(live.program.content.verses.map((v) => v.text).join(' ')), true);
  assert.ok(live.program.content.parallel.map((v) => v.text).join(' ').includes('For God so loved'));

  // the run sheet and its slides on the phone are in English as well
  const s = await call('setlist.get', {});
  assert.equal(s.items[2].label, 'John 3:16-17');
  assert.ok(s.items[2].sub.includes('For God so loved'));
  const b = await call('setlist.present', { index: 2, slide: 0 });
  assert.equal(b.title, 'John 3:16-17');
  assert.equal(b.label, 'John 3:16-17');
  assert.equal(b.slides[0].tag, 'John 3:16-17');
  assert.ok(b.slides[0].text.includes('For God so loved'));
  assert.equal(mlText(b.slides[0].text + b.slides[0].tag), false);

  // verse slides inside a slide deck are shown in English on the phone too
  const p = await call('setlist.present', { index: 5, slide: 0 });
  assert.equal(p.title, 'The Armour of God');
  assert.equal(p.label, 'The Armour of God – Ephesians 6:14');
  assert.equal(p.slides[0].tag, 'Ephesians 6:14');
  assert.ok(p.slides[0].text.includes('Stand therefore'));
  assert.equal(mlText(p.slides[0].text + p.slides[0].tag), false);
});

test('passageChunks keeps a short range together and splits a long chapter', () => {
  const short = passageChunks(kjv, { book: 42, chapter: 3, verse: 16, verseEnd: 17 });
  assert.deepEqual(short, [{ verse: 16, verseEnd: 17 }]);
  const extra = passageChunks(kjv, { book: 42, chapter: 3, verse: 16, verseEnd: 17 }, mal);
  assert.deepEqual(extra, [{ verse: 16, verseEnd: 17 }]);
  const chapter = passageChunks(kjv, { book: 42, chapter: 3 });
  assert.ok(chapter.length > 3);
  assert.equal(chapter[0].verse, 1);
  assert.equal(chapter[chapter.length - 1].verseEnd, kjv.verseCount(42, 3));
  for (const c of chapter) assert.ok(c.verseEnd - c.verse < 5);
});
