import test from 'node:test';
import assert from 'node:assert/strict';
import { addRecent, cleanRecent, recentFromItem, RECENT_MAX } from '../src/shared/recent.js';

const song = (id, title) => ({ key: `song:${id}`, title, sub: 'Author', kind: 'song', it: { id: `song:${id}`, type: 'song', songId: id } });
const ref = { book: 42, chapter: 3, verse: 16, verseEnd: null };
const scriptureItem = { kind: 'scripture', ref, content: { ref: 'യോഹന്നാൻ 3:16', refAlt: 'John 3:16', verses: [{ text: 'x' }] }, label: 'യോഹന്നാൻ 3:16' };

test('recent list keeps the newest first, moves a repeat to the top and never grows past the limit', () => {
  let list = [];
  for (let i = 1; i <= RECENT_MAX + 4; i++) list = addRecent(list, song(String(i), `Song ${i}`));
  assert.equal(list.length, RECENT_MAX);
  assert.equal(list[0].title, `Song ${RECENT_MAX + 4}`);
  assert.ok(!list.some((x) => x.title === 'Song 1'), 'the oldest entry fell off');
  list = addRecent(list, song('3', 'Song 3'));
  assert.equal(list[0].key, 'song:3');
  assert.equal(list.filter((x) => x.key === 'song:3').length, 1, 'no duplicates');
  assert.equal(addRecent(list, null), list);
  assert.equal(addRecent(list, { key: 'x' }), list, 'an entry without an item is ignored');
});

test('cleanRecent drops broken or unknown entries and keeps good ones', () => {
  const good = song('a', 'A');
  const cleaned = cleanRecent([null, { key: 'song:b', title: 'B', it: { type: 'song', songId: 'b' } }, good, good, { key: 'bad', it: { type: 'nope' } }, { key: 5, it: {} }, 'text']);
  assert.deepEqual(cleaned.map((x) => x.key), ['song:b', 'song:a']);
  assert.equal(cleaned[0].sub, '');
  assert.deepEqual(cleanRecent('not a list'), []);
  assert.deepEqual(cleanRecent(Array.from({ length: 20 }, (_, i) => song(String(i), `S${i}`))).length, RECENT_MAX);
});

test('a song or a Bible reading on screen becomes something the Show screen can open again', () => {
  const s = recentFromItem({ kind: 'song', content: { lines: ['a'] } }, { id: 's1', title: 'Amazing Grace', author: 'Newton' });
  assert.deepEqual(s.it, { id: 'song:s1', type: 'song', songId: 's1' });
  assert.equal(s.title, 'Amazing Grace');
  assert.equal(s.key, 'song:s1');

  const v = recentFromItem(scriptureItem, null);
  assert.equal(v.kind, 'scripture');
  assert.equal(v.title, 'യോഹന്നാൻ 3:16');
  assert.equal(v.sub, 'John 3:16');
  assert.equal(v.it.type, 'scripture');
  assert.deepEqual(v.it.ref, ref);

  // a verse shown as a presentation slide comes back as the same reading
  const slide = { kind: 'slide', content: { type: 'verse', ref, resolved: { ref: 'John 3:16', refAlt: 'യോഹന്നാൻ 3:16' } }, label: 'Slides – John 3:16' };
  const sv = recentFromItem(slide, null);
  assert.equal(sv.it.type, 'scripture');
  assert.equal(sv.title, 'John 3:16');

  // loose text, media and logos have no stable source, so they are skipped
  assert.equal(recentFromItem({ kind: 'text', content: { body: 'hi' } }, null), null);
  assert.equal(recentFromItem({ kind: 'slide', content: { type: 'bullets', items: ['a'] } }, null), null);
  assert.equal(recentFromItem({ kind: 'lexicon', content: {} }, null), null);
  assert.equal(recentFromItem(null, null), null);
});
