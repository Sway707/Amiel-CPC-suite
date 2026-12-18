import test from 'node:test';
import assert from 'node:assert/strict';
import { newSong, songSlides } from '../src/shared/songs.js';

const malSong = (lines, translation) => newSong({
  title: 'യേശുവേ',
  sections: [{ id: 'v1', type: 'v', num: 1, lines }],
  translation,
  order: ['v1'],
});

test('a long English translation is split into balanced slides at the automatic limit', () => {
  // 4 Malayalam lines with a 10-line English translation. Before the fix the whole translation sat on one slide.
  const main = ['ഒന്നാം വരി', 'രണ്ടാം വരി', 'മൂന്നാം വരി', 'നാലാം വരി'];
  const tr = Array.from({ length: 10 }, (_, i) => `English line ${i + 1}`);
  const slides = songSlides(malSong(main, { v1: tr }));
  assert.equal(slides.length, 2);
  assert.deepEqual(slides.map((s) => s.translation.length), [5, 5]);
  assert.deepEqual(slides.flatMap((s) => s.translation), tr, 'no translation line is lost or reordered');
  assert.deepEqual(slides.map((s) => s.lines.length), [2, 2]);
  assert.deepEqual(slides.flatMap((s) => s.lines), main);
  assert.deepEqual(slides.map((s) => s.label), ['Verse 1 (1/2)', 'Verse 1 (2/2)']);
});

test('auto limit keeps both languages to 6 lines per slide', () => {
  const main = Array.from({ length: 12 }, (_, i) => `വരി ${i + 1}`);
  const tr = Array.from({ length: 12 }, (_, i) => `Line ${i + 1}`);
  const slides = songSlides(malSong(main, { v1: tr }));
  assert.equal(slides.length, 2);
  assert.deepEqual(slides.map((s) => s.lines.length), [6, 6]);
  assert.deepEqual(slides.map((s) => s.translation.length), [6, 6]);
  assert.deepEqual(slides.flatMap((s) => s.lines), main);
  assert.deepEqual(slides.flatMap((s) => s.translation), tr);
});

test('one translation entry with line breaks or <br> is split into lines first', () => {
  const main = Array.from({ length: 7 }, (_, i) => `ഈണം ${i + 1}`);
  const oneEntry = ['A1\nA2\nA3<br>A4<br/>A5\n\nA6\nA7\nA8\nA9\nA10'];
  const slides = songSlides(malSong(main, { v1: oneEntry }));
  assert.equal(slides.length, 2);
  assert.deepEqual(slides[0].translation, ['A1', 'A2', 'A3', 'A4', 'A5']);
  assert.deepEqual(slides[1].translation, ['A6', 'A7', 'A8', 'A9', 'A10']);
  assert.equal(slides.flatMap((s) => s.lines).length, 7);
});

test('fixed lines per slide on the song or in the options controls the split', () => {
  const main = Array.from({ length: 8 }, (_, i) => `വരി ${i + 1}`);
  const tr = Array.from({ length: 8 }, (_, i) => `Line ${i + 1}`);
  const song = malSong(main, { v1: tr });

  const fixed = songSlides(song, { linesPerSlide: 8 });
  assert.equal(fixed.length, 1, '8 per slide fits 8 lines of each language on one slide');
  assert.equal(fixed[0].translation.length, 8);

  const songFixed = malSong(main, { v1: tr });
  songFixed.linesPerSlide = 4;
  const four = songSlides(songFixed);
  assert.equal(four.length, 2);
  assert.deepEqual(four.map((s) => s.lines.length), [4, 4]);
  assert.deepEqual(four.map((s) => s.translation.length), [4, 4]);

  const two = songSlides(song, { linesPerSlide: 2 });
  assert.equal(two.length, 4);
  assert.deepEqual(two.map((s) => s.translation.length), [2, 2, 2, 2]);
});

test('a long main text and a short translation split independently without dropping lines', () => {
  const main = Array.from({ length: 9 }, (_, i) => `വരി ${i + 1}`);
  const tr = ['Line 1', 'Line 2'];
  const slides = songSlides(malSong(main, { v1: tr }));
  assert.equal(slides.length, 2);
  assert.deepEqual(slides.map((s) => s.lines.length), [5, 4]);
  assert.deepEqual(slides[0].translation, ['Line 1']);
  assert.deepEqual(slides[1].translation, ['Line 2']);
});

test('songs without a translation and short sections keep the old single-slide shape', () => {
  const slides = songSlides(malSong(['ഒന്ന്', 'രണ്ട്'], null));
  assert.equal(slides.length, 1);
  assert.equal(slides[0].translation, null);
  assert.equal(slides[0].label, 'Verse 1');

  const short = songSlides(malSong(['ഒന്ന്', 'രണ്ട്'], { v1: ['One', 'Two'] }));
  assert.equal(short.length, 1);
  assert.deepEqual(short[0].translation, ['One', 'Two']);
});
