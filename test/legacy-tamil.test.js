import test from 'node:test';
import assert from 'node:assert/strict';
import { convertBamini, looksLikeLegacyTamil, fixLegacySong, hasLegacyTamilSong } from '../src/shared/legacy-tamil.js';
import { verseViewSong } from '../src/main/importers/verseview.js';
import { songImportKey, importSourceLabel, importedSongGroups } from '../src/shared/songs.js';

test('Bamini old-font Tamil becomes readable Unicode Tamil', () => {
  assert.equal(looksLikeLegacyTamil('Mz;ltu; vdf;fha; ahitAk;'), true);
  assert.equal(convertBamini('Mz;ltu; vdf;fha; ahitAk;'), 'ஆண்டவர் எனக்காய் யாவையும்');
  assert.equal(convertBamini('nra;J Kbg;ghu; mr;rNk vdf;fpy;iy'), 'செய்து முடிப்பார் அச்சமே எனக்கில்லை');
  assert.equal(convertBamini('my;NyYah'), 'அல்லேலுயா');
  assert.equal(convertBamini('Verse 2\nvd;id elj;Jk; ,NaRtpdhNy'), 'Verse 2\nஎன்னை நடத்தும் இயேசுவினாலே');
});

test('old-font songs are fixed in the song fields, other songs are not touched', () => {
  const bad = {
    title: 'vd;id',
    sections: [{ id: 'v1', lines: ['Mz;ltu; vdf;fha; ahitAk;', '1 vd;id elj;Jk; ,NaRtpdhNy'] }],
    translation: { v1: ['nra;J Kbg;ghu; mr;rNk vdf;fpy;iy'] },
  };
  assert.equal(hasLegacyTamilSong(bad), true);
  const fixed = fixLegacySong(bad);
  assert.equal(fixed.title, 'என்னை');
  assert.equal(fixed.sections[0].lines[0], 'ஆண்டவர் எனக்காய் யாவையும்');
  assert.equal(fixed.sections[0].lines[1], '1 என்னை நடத்தும் இயேசுவினாலே');
  assert.equal(fixed.translation.v1[0], 'செய்து முடிப்பார் அச்சமே எனக்கில்லை');
  assert.equal(hasLegacyTamilSong(fixed), false);

  for (const ok of [
    'Amazing grace how sweet the sound',
    'യേശുവേ നിന്റെ സ്നേഹം എത്ര വലിയത്',
    'ஆண்டவர் எனக்காய் யாவையும்',
    'Verse 1\nChorus\nBridge',
    'John 3:16 For God so loved the world',
    '',
  ]) {
    assert.equal(looksLikeLegacyTamil(ok), false, `should stay as it is: ${ok}`);
    assert.equal(convertBamini(ok) === ok || !looksLikeLegacyTamil(ok), true);
  }
  // an English song that mentions a semicolon is still not Bamini
  assert.equal(looksLikeLegacyTamil('Praise him; praise him, all ye little children'), false);
});

test('VerseVIEW songs in the old Tamil font import as Unicode Tamil', () => {
  const s = verseViewSong({
    name: 'Andavar Enakai',
    lyrics: 'Mz;lth; vdf;fha; ahitAk;<slide>nra;J Kbg;ghh; mr;rNk vdf;fpy;iy my;NyY}ah',
    serial: '9428',
  });
  assert.equal(s.title, 'Andavar Enakai');
  assert.equal(s.sections[0].lines[0], 'ஆண்டவர் எனக்காய் யாவையும்');
  assert.equal(s.sections[1].lines.join(' '), 'செய்து முடிப்பார் அச்சமே எனக்கில்லை அல்லேலூயா');
  assert.equal(s.number, '9428');
});

test('imported songs are grouped so a whole database can be removed, without touching own songs', () => {
  assert.equal(songImportKey('verseview'), 'verseview');
  assert.equal(songImportKey('db:songs.db'), 'verseview');
  assert.equal(songImportKey('db:default.db'), 'verseview');
  assert.equal(songImportKey('pro6:Sunday.pro6'), 'pro6:Sunday.pro6');
  assert.equal(songImportKey(''), '');
  assert.equal(importSourceLabel('verseview'), 'VerseVIEW');
  assert.equal(importSourceLabel('online:genius.com'), 'Online search');
  assert.equal(importSourceLabel('pro6:Sunday.pro6'), 'PRO6 · Sunday.pro6');
  const songs = [
    { id: '1', source: 'verseview' },
    { id: '2', source: 'db:songs.db' },
    { id: '3', source: 'pro6:Sunday.pro6' },
    { id: '4', source: '' }, // made by hand: never in a group
    { id: '5' },
  ];
  const groups = importedSongGroups(songs);
  assert.deepEqual(groups.map((g) => [g.key, g.count]), [['verseview', 2], ['pro6:Sunday.pro6', 1]]);
  assert.equal(songs.filter((s) => !s.source).length, 2, 'own songs have no import source and stay');
});

test('no built-in English song line is mistaken for old-font Tamil', async () => {
  const fs = await import('node:fs');
  const data = JSON.parse(fs.readFileSync(new URL('../data/songs/starter.json', import.meta.url), 'utf8'));
  let lines = 0;
  for (const s of data) for (const l of String(s.lyrics || '').split(/\r?\n/)) { if (!l.trim()) continue; lines++; assert.equal(looksLikeLegacyTamil(l), false, `misread: ${l}`); }
  assert.ok(lines > 50);
});
