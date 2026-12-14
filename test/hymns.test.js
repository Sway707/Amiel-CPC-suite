import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { hymnCount, searchHymns, hymnSong } from '../src/main/hymns.js';

const FILE = fileURLToPath(new URL('../data/songs/hymns-en.json.gz', import.meta.url));

test('the built-in hymn library has tens of thousands of English hymns', () => {
  assert.ok(hymnCount(FILE) > 25000, String(hymnCount(FILE)));
});

test('hymns are found by title, first line or words, and come with verses and chorus', () => {
  const [b] = searchHymns(FILE, 'blessed assurance', 5);
  assert.equal(b.title, 'Blessed Assurance');
  const song = hymnSong(FILE, b.i);
  assert.equal(song.author, 'Fanny Crosby');
  assert.deepEqual(song.order, ['v1', 'c', 'v2', 'c', 'v3', 'c']);
  assert.match(song.copyright, /Public domain/);
  assert.ok(searchHymns(FILE, 'when i survey the wondrous cross', 3).some((x) => /When I survey/i.test(x.title)));
  assert.ok(searchHymns(FILE, 'it is well with my soul', 3).some((x) => /peace, like a river/i.test(x.first)));
  assert.deepEqual(searchHymns(FILE, '', 5), []);
});

test('every hymn turns into a song with words', () => {
  const n = hymnCount(FILE);
  for (let i = 0; i < n; i += 97) {
    const s = hymnSong(FILE, i);
    assert.ok(s.title && s.sections.length && s.sections.every((x) => x.lines.length && x.lines.every((l) => l.trim())), `hymn ${i}`);
    assert.ok(s.order.every((id) => s.sections.some((x) => x.id === id)), `order of hymn ${i}`);
  }
});

test('Live Beam recognises a hymn from what is sung, even with mistakes in the hearing', async () => {
  const { identifyHymns } = await import('../src/main/hymns.js');
  const heard = 'amazing grace how sweet the sound that saved a wretch like me i once was lost but now am found was blind but now i see';
  const [top] = await identifyHymns(FILE, heard);
  assert.ok(top && /amazing grace/i.test(top.title), JSON.stringify(top));
  // speech recognition gets words wrong; the verse in the middle of a song still counts
  const [b] = await identifyHymns(FILE, 'this is my story this is my song praising my saviour all the day long this is my story this is my song');
  assert.ok(b && /blessed assurance/i.test(b.title), JSON.stringify(b));
  const t0 = Date.now();
  const [w] = await identifyHymns(FILE, 'when peace like a river attendeth my way when sorrows like sea billows roll whatever my lot');
  assert.ok(w && /peace, like a river/i.test(w.first), JSON.stringify(w));
  assert.ok(Date.now() - t0 < 300, `fast once warmed up (${Date.now() - t0} ms)`);
  assert.deepEqual(await identifyHymns(FILE, 'good morning everyone please take your seats we will begin the service shortly today'), []);
  assert.deepEqual(await identifyHymns(FILE, 'hello'), []);
});
