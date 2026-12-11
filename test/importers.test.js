import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import JSZip from 'jszip';
import { importFile } from '../src/main/importers/index.js';
import { rtfToText } from '../src/main/importers/rtf.js';
import { searchSongs, songSlides, newSong, parseLyrics, SongFollower } from '../src/shared/songs.js';

const require = createRequire(import.meta.url);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deepam-test-'));
const write = (name, data) => { const p = path.join(tmp, name); fs.writeFileSync(p, data); return p; };

// RTF as EasyWorship/ProPresenter store Malayalam: \uN? escapes
const mlRtf = (s) => '{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\f0 ' + [...s].map((c) => (c.charCodeAt(0) > 127 ? `\\u${c.charCodeAt(0)}?` : c === '\n' ? '\\par ' : c)).join('') + '}';

test('RTF decoder handles Malayalam unicode escapes and paragraphs', () => {
  assert.equal(rtfToText(mlRtf('യേശു എന്റെ\nരക്ഷകൻ')), 'യേശു എന്റെ\nരക്ഷകൻ');
  assert.equal(rtfToText('{\\rtf1{\\colortbl;\\red0;}Hello\\par World}'), 'Hello\nWorld');
});

test('plain text with Malayalam section labels', async () => {
  const p = write('song.txt', 'എന്റെ യേശു\n\nപല്ലവി\nഎന്റെ യേശു എന്റെ രക്ഷകൻ\nഎന്നും സ്തുതി\n\nചരണം 1\nഒന്നാം വരി\nരണ്ടാം വരി\n\nചരണം 2\nമൂന്നാം വരി\n');
  const { songs } = await importFile(p);
  assert.equal(songs[0].title, 'എന്റെ യേശു');
  assert.deepEqual(songs[0].sections.map((s) => s.id), ['c', 'v1', 'v2']);
  assert.equal(songs[0].language, 'ml');
  assert.deepEqual(songs[0].order, ['c', 'v1', 'c', 'v2', 'c']);
});

test('ChordPro strips chords and reads directives', async () => {
  const p = write('s.cho', '{title: Test Song}\n{artist: Someone}\n{start_of_verse}\n[G]Amazing [C]grace\nHow [D]sweet\n{end_of_verse}\n{soc}\n[G]Chorus line\n{eoc}\n');
  const s = (await importFile(p)).songs[0];
  assert.equal(s.title, 'Test Song');
  assert.equal(s.author, 'Someone');
  assert.deepEqual(s.sections[0].lines, ['Amazing grace', 'How sweet']);
  assert.equal(s.sections[1].type, 'c');
});

test('OpenLyrics XML', async () => {
  const p = write('s.xml', `<?xml version="1.0"?><song xmlns="http://openlyrics.info/namespace/2009/song" version="0.8"><properties><titles><title>ദൈവം നല്ലവൻ</title></titles><authors><author>A. B.</author></authors><verseOrder>v1 c1 v1</verseOrder></properties><lyrics><verse name="v1"><lines>ഒന്നാം വരി<br/>രണ്ടാം വരി</lines></verse><verse name="c1"><lines>പല്ലവി വരി</lines></verse></lyrics></song>`);
  const s = (await importFile(p)).songs[0];
  assert.equal(s.title, 'ദൈവം നല്ലവൻ');
  assert.deepEqual(s.sections[0].lines, ['ഒന്നാം വരി', 'രണ്ടാം വരി']);
  assert.deepEqual(s.order, ['v1', 'c1', 'v1']);
});

test('CCLI SongSelect .usr', async () => {
  const p = write('s.usr', '[File]\nType=SongSelect Import File\nVersion=3.0\n[S A12345]\nTitle=Great Song\nAuthor=One|Two\nCopyright=2001 Pub\nFields=Verse 1/tChorus\nWords=Line one/nLine two/tChorus one/nChorus two\n');
  const s = (await importFile(p)).songs[0];
  assert.equal(s.title, 'Great Song');
  assert.equal(s.author, 'One, Two');
  assert.equal(s.ccli, '12345');
  assert.deepEqual(s.sections.map((x) => x.id), ['v1', 'c']);
});

test('FreeShow .show', async () => {
  const show = ['abc', { name: 'Free Song', settings: { activeLayout: 'L' }, layouts: { L: { slides: [{ id: 's1' }, { id: 's2' }, { id: 's1' }] } }, slides: {
    s1: { group: 'Verse', items: [{ lines: [{ text: [{ value: 'Verse line A' }] }, { text: [{ value: 'Verse line B' }] }] }] },
    s2: { group: 'Chorus', items: [{ lines: [{ text: [{ value: 'Chorus line' }] }] }] } } }];
  const s = (await importFile(write('f.show', JSON.stringify(show)))).songs[0];
  assert.equal(s.title, 'Free Song');
  assert.equal(s.order.length, 3);
  assert.equal(s.order[0], s.order[2]);
});

test('ProPresenter 6 .pro6', async () => {
  const b64 = (t) => Buffer.from(t).toString('base64');
  const xml = `<RVPresentationDocument CCLISongTitle="Pro Song" CCLIAuthor="Writer" CCLISongNumber="777"><array rvXMLIvarName="groups">
    <RVSlideGrouping name="Verse 1"><array rvXMLIvarName="slides"><RVDisplaySlide><array rvXMLIvarName="displayElements"><RVTextElement><NSString rvXMLIvarName="PlainText">${b64('First line\nSecond line')}</NSString></RVTextElement></array></RVDisplaySlide></array></RVSlideGrouping>
    <RVSlideGrouping name="Chorus"><array rvXMLIvarName="slides"><RVDisplaySlide><array rvXMLIvarName="displayElements"><RVTextElement><NSString rvXMLIvarName="RTFData">${b64(mlRtf('പല്ലവി വരി'))}</NSString></RVTextElement></array></RVDisplaySlide></array></RVSlideGrouping>
  </array></RVPresentationDocument>`;
  const s = (await importFile(write('p.pro6', xml))).songs[0];
  assert.equal(s.title, 'Pro Song');
  assert.equal(s.ccli, '777');
  assert.deepEqual(s.sections[0].lines, ['First line', 'Second line']);
  assert.deepEqual(s.sections[1].lines, ['പല്ലവി വരി']);
});

test('ProPresenter 7 .pro (embedded RTF in protobuf)', async () => {
  const buf = Buffer.concat([Buffer.from([0x0a, 0x10]), Buffer.from('junk'), Buffer.from(mlRtf('യേശു മതി'), 'utf8'), Buffer.from([0x12, 0x05]), Buffer.from('{\\rtf1 Second slide}', 'utf8')]);
  const s = (await importFile(write('Seven.pro', buf))).songs[0];
  assert.equal(s.title, 'Seven');
  assert.deepEqual(s.sections.map((x) => x.lines[0]), ['യേശു മതി', 'Second slide']);
});

test('EasyWorship Songs.db + SongWords.db', async () => {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();
  const songs = new SQL.Database();
  songs.run('CREATE TABLE song (rowid INTEGER PRIMARY KEY, title TEXT, author TEXT, copyright TEXT, vendor_id INTEGER)');
  songs.run("INSERT INTO song VALUES (1, 'EW Malayalam', 'Kerala Writer', 'PD', 4242)");
  const words = new SQL.Database();
  words.run('CREATE TABLE word (rowid INTEGER PRIMARY KEY, song_id INTEGER, words TEXT)');
  words.run('INSERT INTO word VALUES (1, 1, ?)', [mlRtf('Verse 1\nഒന്നാം വരി\n\nChorus\nസ്തുതി സ്തോത്രം')]);
  const dir = fs.mkdtempSync(path.join(tmp, 'ew-'));
  fs.writeFileSync(path.join(dir, 'Songs.db'), Buffer.from(songs.export()));
  fs.writeFileSync(path.join(dir, 'SongWords.db'), Buffer.from(words.export()));
  const r = await importFile(path.join(dir, 'Songs.db'));
  assert.deepEqual(r.warnings, []);
  const s = r.songs[0];
  assert.equal(s.title, 'EW Malayalam');
  assert.equal(s.ccli, '4242');
  assert.deepEqual(s.sections.map((x) => [x.id, x.lines[0]]), [['v1', 'ഒന്നാം വരി'], ['c', 'സ്തുതി സ്തോത്രം']]);
});

test('OpenLP songs.sqlite', async () => {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run('CREATE TABLE songs (id INTEGER PRIMARY KEY, title TEXT, alternate_title TEXT, lyrics TEXT, verse_order TEXT, copyright TEXT, ccli_number TEXT)');
  db.run('CREATE TABLE authors (id INTEGER PRIMARY KEY, display_name TEXT)');
  db.run('CREATE TABLE authors_songs (author_id INTEGER, song_id INTEGER)');
  db.run("INSERT INTO songs VALUES (1, 'OLP Song', '', ?, 'v1 c1 v1', 'PD', '99')", ['<?xml version="1.0"?><song version="1.0"><lyrics><verse type="v" label="1"><![CDATA[Line one\nLine two]]></verse><verse type="c" label="1"><![CDATA[Chorus]]></verse></lyrics></song>']);
  db.run("INSERT INTO authors VALUES (1, 'Olp Author')");
  db.run('INSERT INTO authors_songs VALUES (1, 1)');
  const s = (await importFile(write('songs.sqlite', Buffer.from(db.export())))).songs[0];
  assert.equal(s.title, 'OLP Song');
  assert.equal(s.author, 'Olp Author');
  assert.deepEqual(s.order, ['v1', 'c1', 'v1']);
});

test('PowerPoint .pptx', async () => {
  const zip = new JSZip();
  zip.file('ppt/slides/slide1.xml', '<p:sld><a:p><a:r><a:t>Deck Title</a:t></a:r></a:p></p:sld>');
  zip.file('ppt/slides/slide2.xml', '<p:sld><a:p><a:r><a:t>സ്ലൈഡ് വരി 1</a:t></a:r></a:p><a:p><a:r><a:t>Line 2</a:t></a:r></a:p></p:sld>');
  zip.file('ppt/slides/slide10.xml', '<p:sld><a:p><a:r><a:t>Last &amp; final</a:t></a:r></a:p></p:sld>');
  const s = (await importFile(write('deck.pptx', await zip.generateAsync({ type: 'nodebuffer' })))).songs[0];
  assert.equal(s.title, 'Deck Title');
  assert.deepEqual(s.sections.map((x) => x.lines[0]), ['സ്ലൈഡ് വരി 1', 'Last & final']);
});

test('Song search: Manglish finds Malayalam songs', () => {
  const songs = [
    newSong({ title: 'യേശുവേ നിന്നെ ഞാൻ', lyrics: 'യേശുവേ നിന്നെ ഞാൻ സ്നേഹിക്കുന്നു' }),
    newSong({ title: 'എന്റെ ദൈവം', lyrics: 'എന്റെ ദൈവം വലിയവൻ' }),
    newSong({ title: 'Amazing Grace', lyrics: 'Amazing grace how sweet the sound' }),
  ];
  assert.equal(searchSongs(songs, 'yeshuve')[0].title, 'യേശുവേ നിന്നെ ഞാൻ');
  assert.equal(searchSongs(songs, 'ente daivam')[0].title, 'എന്റെ ദൈവം');
  assert.equal(searchSongs(songs, 'sweet the sound')[0].title, 'Amazing Grace');
  assert.equal(searchSongs(songs, 'സ്നേഹിക്കുന്നു')[0].title, 'യേശുവേ നിന്നെ ഞാൻ');
});

test('Song follower moves with sung words in either script', () => {
  const song = newSong({ title: 'x', lyrics: 'Verse 1\nയേശു എന്റെ രക്ഷകൻ\nഎന്നും എന്റെ ആശ്രയം\n\nChorus\nഹല്ലേലൂയ്യാ സ്തോത്രം\nഎന്നും പാടും ഞാൻ\n\nVerse 2\nകഷ്ടതയിൽ കൂടെ\nവരുന്നവൻ അവൻ' });
  const f = new SongFollower();
  f.load(songSlides(song));
  assert.equal(f.update('ഹല്ലേലൂയ്യാ സ്തോത്രം എന്നും പാടും ഞാൻ')?.index, 1);
  // Manglish/romanised transcript of verse 2 also matches
  assert.equal(f.update('kashtathayil koode varunnavan avan')?.index, 2);
});

test('parseLyrics handles bracket labels and auto verses', () => {
  const s = parseLyrics('[Verse 1]\nline a\nline b\n\n[Chorus]\nline c\n\nline d\nline e');
  assert.deepEqual(s.map((x) => x.id), ['v1', 'c', 'v2']);
});
