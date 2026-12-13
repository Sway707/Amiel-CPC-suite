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
