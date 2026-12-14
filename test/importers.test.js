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

// ---------------------------------------------------------------- bulk-library formats
test('SongBeamer .sng with two languages (Malayalam + English) and verse order', async () => {
  const p = write('yeshu.sng', '#LangCount=2\n#Title=യേശു എൻ നായകൻ\n#Author=Traditional\n#VerseOrder=Chorus,Verse 1,Chorus\n---\nVerse 1\nയേശു എൻ നായകൻ\nJesus my leader\nഎന്നും എൻ രക്ഷകൻ\nAlways my saviour\n---\nChorus\nഹല്ലേലൂയ്യാ\nHallelujah\n');
  const { songs, warnings } = await importFile(p);
  assert.deepEqual(warnings, []);
  const s = songs[0];
  assert.equal(s.title, 'യേശു എൻ നായകൻ');
  assert.deepEqual(s.sections.map((x) => [x.id, x.lines]), [['v1', ['യേശു എൻ നായകൻ', 'എന്നും എൻ രക്ഷകൻ']], ['c', ['ഹല്ലേലൂയ്യാ']]]);
  assert.deepEqual(s.translation.v1, ['Jesus my leader', 'Always my saviour']);
  assert.deepEqual(s.order, ['c', 'v1', 'c']);
});

test('SongBeamer in Windows-1252 encoding is read correctly', async () => {
  const p = write('cafe.sng', Buffer.from('#Title=Caf\xe9 Gr\xfc\xdfe\n---\nVerse 1\nSch\xf6n \xfcber alles\nZweite Zeile \xe4\xf6\xfc\n', 'latin1'));
  const { songs } = await importFile(p);
  assert.equal(songs[0].title, 'Café Grüße');
  assert.equal(songs[0].sections[0].lines[0], 'Schön über alles');
});

const OPENSONG = '<?xml version="1.0" encoding="UTF-8"?>\n<song><title>എന്റെ ദൈവം</title><author>Anon</author><presentation>V1 C V2 C</presentation><lyrics>[V1]\n.C       G\n എന്റെ ദൈവം വലിയവൻ\n അവൻ നല്ലവൻ\n[C]\n ഹല്ലേലൂയ്യാ പാടാം\n[V2]\n രണ്ടാം ചരണം\n;comment</lyrics></song>';
test('OpenSong song file without an extension', async () => {
  const p = write('Ente Daivam', OPENSONG);
  const { songs, warnings } = await importFile(p);
  assert.deepEqual(warnings, []);
  assert.equal(songs[0].title, 'എന്റെ ദൈവം');
  assert.deepEqual(songs[0].sections.map((s) => s.id), ['v1', 'c', 'v2']);
  assert.deepEqual(songs[0].sections[0].lines, ['എന്റെ ദൈവം വലിയവൻ', 'അവൻ നല്ലവൻ']);
  assert.deepEqual(songs[0].order, ['v1', 'c', 'v2', 'c']);
});

test('OpenLP service (.osz) with songs', async () => {
  const zip = new JSZip();
  const ol = '<?xml version="1.0"?><song xmlns="http://openlyrics.info/namespace/2009/song"><properties><titles><title>Svc Song</title></titles></properties><lyrics><verse name="v1"><lines>Line one<br/>Line two</lines></verse></lyrics></song>';
  zip.file('service_data.osj', JSON.stringify([{ openlp_core: {} }, { serviceitem: { header: { name: 'songs', title: 'Svc Song', xml_version: ol }, data: [] } }, { serviceitem: { header: { name: 'songs', title: 'No XML' }, data: [{ verseTag: 'C1', raw_slide: 'Chorus line' }] } }, { serviceitem: { header: { name: 'bibles', title: 'John 3' } } }]));
  const p = write('sunday.osz', await zip.generateAsync({ type: 'nodebuffer' }));
  const { songs } = await importFile(p);
  assert.deepEqual(songs.map((s) => s.title), ['Svc Song', 'No XML']);
  assert.equal(songs[1].sections[0].type, 'c');
});

test('Quelea song pack (.qsp)', async () => {
  const zip = new JSZip();
  zip.file('songs/1.xml', '<song><title>Quelea One</title><author>A</author><lyrics><section title="Verse 1"><lyrics>Q line one\nQ line two</lyrics></section><section title="Chorus"><lyrics>Q chorus</lyrics></section></lyrics></song>');
  const p = write('pack.qsp', await zip.generateAsync({ type: 'nodebuffer' }));
  const { songs } = await importFile(p);
  assert.equal(songs[0].title, 'Quelea One');
  assert.deepEqual(songs[0].sections.map((s) => s.id), ['v1', 'c']);
});

test('VideoPsalm songbook with unquoted keys', async () => {
  const p = write('book.json', '{Guid:"x",Songs:[{ID:1,Author:"Anon",Text:"വിശുദ്ധൻ",Verses:[{ID:1,Text:"ഒന്നാം വരി\\nരണ്ടാം വരി"},{ID:2,Tag:1,Text:"പല്ലവി വരി"}]}]}');
  const { songs, warnings } = await importFile(p);
  assert.deepEqual(warnings, []);
  assert.equal(songs[0].title, 'വിശുദ്ധൻ');
  assert.deepEqual(songs[0].sections.map((s) => s.type), ['v', 'c']);
});

test('CSV with headings, quoted multi-line lyrics and Malayalam', async () => {
  const p = write('book.csv', 'No,Title,Lyrics,Author\n1,യേശു മതി,"പല്ലവി\nയേശു മതി എനിക്ക്\n\nചരണം 1\nഒന്നാം വരി, ""കോമ"" ഉള്ളത്",Anon\n2,Second,"Line a\nLine b",\n');
  const { songs } = await importFile(p);
  assert.equal(songs.length, 2);
  assert.equal(songs[0].title, 'യേശു മതി');
  assert.deepEqual(songs[0].sections.map((s) => s.id), ['c', 'v1']);
  assert.equal(songs[0].sections[1].lines[0], 'ഒന്നാം വരി, "കോമ" ഉള്ളത്');
  assert.deepEqual(songs[0].tags, ['#1']);
});

test('Excel .xlsx song list (shared strings and inline strings)', async () => {
  const zip = new JSZip();
  zip.file('xl/sharedStrings.xml', '<sst><si><t>Title</t></si><si><t>Lyrics</t></si><si><t>ദൈവസ്നേഹം</t></si><si><t xml:space="preserve">വരി ഒന്ന്\nവരി രണ്ട്</t></si></sst>');
  zip.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>Inline &amp; Co</t></is></c><c r="B3" t="inlineStr"><is><t>Only line</t></is></c></row></sheetData></worksheet>');
  const p = write('songs.xlsx', await zip.generateAsync({ type: 'nodebuffer' }));
  const { songs } = await importFile(p);
  assert.deepEqual(songs.map((s) => s.title), ['ദൈവസ്നേഹം', 'Inline & Co']);
  assert.deepEqual(songs[0].sections[0].lines, ['വരി ഒന്ന്', 'വരി രണ്ട്']);
});

test('zip of mixed files and a whole folder import', async () => {
  const zip = new JSZip();
  zip.file('lib/a.txt', 'Zip Song A\n\nLine a1\nLine a2');
  zip.file('lib/b.cho', '{title: Zip Song B}\n[C]Line b1');
  zip.file('lib/OpenSong/Zip Song C', OPENSONG.replace('എന്റെ ദൈവം</title>', 'Zip Song C</title>'));
  zip.file('lib/cover.jpg', 'not a song');
  const p = write('library.zip', await zip.generateAsync({ type: 'nodebuffer' }));
  const { songs } = await importFile(p);
  assert.deepEqual(songs.map((s) => s.title).sort(), ['Zip Song A', 'Zip Song B', 'Zip Song C']);
  // folder listing skips non-song files and pairs Songs.db/SongWords.db
  const { listSongFiles } = await import('../src/main/importers/index.js');
  const d = fs.mkdtempSync(path.join(tmp, 'folder-'));
  fs.mkdirSync(path.join(d, 'sub'));
  for (const f of ['x.txt', 'sub/y.sng', 'Songs.db', 'SongWords.db', 'other.db', 'pic.png', 'sub/OpenSongFile']) fs.writeFileSync(path.join(d, f), 'x');
  assert.deepEqual(listSongFiles(d).map((f) => path.relative(d, f).split(path.sep).join('/')).sort(), ['Songs.db', 'sub/OpenSongFile', 'sub/y.sng', 'x.txt']);
});

// ---- VerseVIEW -------------------------------------------------------------
import { findVerseViewDbs, verseViewSong } from '../src/main/importers/verseview.js';

const VV_ML = {
  name: 'യേശുവേ നിൻ സ്നേഹം', title2: 'Yeshuve nin sneham', cat: 'Malayalam', copy: 'Traditional', key: 'G',
  lyrics: '1. യേശുവേ നിൻ സ്നേഹം<br>എത്ര വലിയത്<slide>എന്നെ നടത്തുന്ന<br>നല്ല ഇടയൻ<slide>2. ക്രൂശിൽ നീ ചിന്തിയ<br>രക്തം മതി<slide>എന്നെ നടത്തുന്ന<br>നല്ല ഇടയൻ<slide>',
  lyrics2: '1. Yeshuve nin sneham<br>ethra valiyathu<slide>Enne nadathunna<br>nalla idayan<slide>2. Krooshil nee chinthiya<br>raktham mathi<slide>Enne nadathunna<br>nalla idayan<slide>',
};

test('VerseVIEW: slides become sections, the repeated slide the chorus, lyrics2 the translation', () => {
  const s = verseViewSong(VV_ML);
  assert.equal(s.title, 'യേശുവേ നിൻ സ്നേഹം');
  assert.equal(s.altTitle, 'Yeshuve nin sneham');
  assert.deepEqual(s.sections.map((x) => x.id), ['v1', 'c', 'v2']);
  assert.deepEqual(s.order, ['v1', 'c', 'v2', 'c']);
  assert.deepEqual(s.sections[0].lines, ['യേശുവേ നിൻ സ്നേഹം', 'എത്ര വലിയത്'], 'stanza number removed');
  assert.deepEqual(s.translation.v1, ['Yeshuve nin sneham', 'ethra valiyathu']);
  assert.deepEqual(s.translation.c, ['Enne nadathunna', 'nalla idayan']);
  assert.ok(s.tags.includes('Malayalam'));
  assert.equal(verseViewSong({ name: 'Empty', lyrics: '<slide><slide>' }), null);
});

test('VerseVIEW song database (song/default.db) imports every song', async () => {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run('CREATE TABLE sm (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, cat TEXT, font TEXT, font2 TEXT, timestamp TEXT, yvideo TEXT, bkgndfname TEXT, key TEXT, copy TEXT, notes TEXT, lyrics TEXT, lyrics2 TEXT, title2 TEXT, tags TEXT, slideseq TEXT, rating INTEGER, chordsavailable Boolean, usagecount INTEGER, subcat TEXT)');
  const ins = db.prepare('INSERT INTO sm (name, cat, key, copy, lyrics, lyrics2, title2, tags, subcat) VALUES (?,?,?,?,?,?,?,?,?)');
  ins.run([VV_ML.name, 'Malayalam', 'G', 'Traditional', VV_ML.lyrics, VV_ML.lyrics2, VV_ML.title2, 'WORSHIP', '245']);
  ins.run(['Amazing Grace', 'English', 'G', 'Public domain', 'Amazing grace how sweet the sound<br>That saved a wretch like me<slide>Twas grace that taught my heart to fear<br>And grace my fears relieved<slide>', '', '', '', 'Hymns']);
  for (let i = 0; i < 300; i++) ins.run([`Song ${i}`, 'English', '', '', `Line one of song ${i}<br>Line two<slide>Second slide ${i}<slide>`, '', '', '', '']);
  ins.free();
  const dir = fs.mkdtempSync(path.join(tmp, 'vv-'));
  const file = path.join(dir, 'default.db');
  fs.writeFileSync(file, Buffer.from(db.export()));
  db.close();
  const r = await importFile(file);
  assert.equal(r.warnings.length, 0, r.warnings.join('; '));
  assert.equal(r.songs.length, 302);
  const ml = r.songs.find((s) => s.altTitle === 'Yeshuve nin sneham');
  assert.equal(ml.language, 'ml');
  assert.ok(ml.translation.c);
  assert.equal(ml.number, '245', 'the VerseVIEW song number');
  assert.ok(!ml.tags.includes('245'));
  assert.equal(r.songs.find((s) => s.title === 'Amazing Grace').sections.length, 2);
  assert.equal(r.songs.find((s) => s.title === 'Amazing Grace').number, '');
  assert.equal(searchSongs(r.songs, '245')[0], ml, 'found by its number');
  assert.equal(searchSongs(r.songs, '#245')[0], ml);
});

test('VerseVIEW XML song export imports every song', async () => {
  const x = `<?xml version="1.0" encoding="UTF-8"?>
<songDB>
<type>XMLsong</type>
<disclaimer>The copyrights to these songs belongs to person mentioned in the copyright tag of each song.</disclaimer>
<song>
  <category>Malayalam</category>
  <name>${VV_ML.name}</name>
  <font>Manjari</font>
  <font2>Arial</font2>
  <timestamp></timestamp>
  <yvideo></yvideo>
  <bkgnd></bkgnd>
  <key>G</key>
  <copyright>Traditional</copyright>
  <notes></notes>
  <slide><![CDATA[${VV_ML.lyrics}]]></slide>
  <slide2><![CDATA[${VV_ML.lyrics2}]]></slide2>
  <name2><![CDATA[${VV_ML.title2}]]></name2>
  <tags><![CDATA[WORSHIP]]></tags>
  <slideseq><![CDATA[]]></slideseq>
  <subcat><![CDATA[]]></subcat>
</song>
<song>
  <category>English</category>
  <name>Blessed Assurance</name>
  <font></font><key></key><copyright></copyright><notes></notes><bkgnd></bkgnd>
  <slide><![CDATA[Blessed assurance Jesus is mine<br>O what a foretaste of glory divine<slide>This is my story this is my song<br>Praising my Saviour all the day long<slide>]]></slide>
</song>
</songDB>`;
  const file = path.join(tmp, 'vvsongs_export.xml');
  fs.writeFileSync(file, x);
  const r = await importFile(file);
  assert.deepEqual(r.songs.map((s) => s.title), [VV_ML.name, 'Blessed Assurance']);
  assert.deepEqual(r.songs[0].order, ['v1', 'c', 'v2', 'c']);
  assert.deepEqual(r.songs[0].translation.v2, ['Krooshil nee chinthiya', 'raktham mathi']);
});

test('finds VerseVIEW song databases where the program keeps them', () => {
  const home = fs.mkdtempSync(path.join(tmp, 'home-'));
  const appdata = path.join(home, 'AppData', 'Roaming');
  const userDb = path.join(appdata, 'VerseVIEW.1A2B3C', 'Local Store', 'song', 'default.db');
  const progDb = path.join(home, 'Program Files', 'VerseVIEW', 'song', 'default.db');
  for (const [p, n] of [[userDb, 5000], [progDb, 100]]) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.alloc(n)); }
  const found = findVerseViewDbs({ home, platform: 'win32', env: { APPDATA: appdata, ProgramFiles: path.join(home, 'Program Files') } });
  assert.deepEqual(found.map((f) => f.path), [userDb, progDb], 'the user’s (bigger) database first');
  const mac = path.join(home, 'Library', 'Application Support', 'VerseVIEW', 'Local Store', 'song', 'default.db');
  fs.mkdirSync(path.dirname(mac), { recursive: true }); fs.writeFileSync(mac, 'x');
  assert.deepEqual(findVerseViewDbs({ home, platform: 'darwin', env: {} }).map((f) => f.path), [mac]);
});

test('newer VerseVIEW song database (song/songs.db, JSON lyrics) imports every song', async () => {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(`CREATE TABLE songs (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, title TEXT, serial INTEGER, category TEXT, tags TEXT, lyrics TEXT, youtube TEXT, author TEXT, notes TEXT, copyright TEXT, sequence TEXT, chords TEXT, key TEXT, bpm INTEGER, timestamp INTEGER)`);
  const ins = db.prepare('INSERT INTO songs (name, title, category, tags, lyrics, author, copyright, key, serial) VALUES (?,?,?,?,?,?,?,?,?)');
  ins.run(['Yeshuve ninte sneham', 'യേശുവേ നിൻ സ്നേഹം', 'Malayalam', JSON.stringify(['Worship', 'Love']),
    JSON.stringify([{ font: 'Noto Sans Malayalam', slides: ['1. യേശുവേ നിൻ സ്നേഹം\nഎത്ര വലിയത്', 'ഹല്ലേലൂയ്യാ പാടും\nഞാൻ എന്നും', '2. ക്രൂശിൽ നീ ചിന്തിയ\nരക്തം മതി', 'ഹല്ലേലൂയ്യാ പാടും\nഞാൻ എന്നും'] },
      { font: 'Arial', slides: ['Yeshuve nin sneham\nethra valiyathu', 'Halleluya paadum\nnjan ennum', 'Krooshil nee chinthiya\nraktham mathi', 'Halleluya paadum\nnjan ennum'] }]),
    'Traditional', 'Public domain', 'G', 1032]);
  ins.run(['Blessed Assurance', '', 'English', '[]', JSON.stringify([{ font: '', slides: ['Blessed assurance, Jesus is mine', 'This is my story, this is my song'] }, { font: '', slides: [] }]), 'Fanny Crosby', '', '', null]);
  ins.free();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vv2-'));
  const file = path.join(dir, 'songs.db');
  fs.writeFileSync(file, Buffer.from(db.export()));
  const r = await importFile(file);
  assert.deepEqual(r.songs.map((s) => s.title), ['Yeshuve ninte sneham', 'Blessed Assurance']);
  const s = r.songs[0];
  assert.equal(s.altTitle, 'യേശുവേ നിൻ സ്നേഹം');
  assert.deepEqual(s.order, ['v1', 'c', 'v2', 'c']);
  assert.deepEqual(s.sections.find((x) => x.id === 'c').lines, ['ഹല്ലേലൂയ്യാ പാടും', 'ഞാൻ എന്നും']);
  assert.deepEqual(s.translation.v2, ['Krooshil nee chinthiya', 'raktham mathi']);
  assert.equal(s.author, 'Traditional');
  assert.deepEqual(s.tags.slice(0, 3), ['Malayalam', 'Worship', 'Love']);
  assert.equal(r.songs[1].author, 'Fanny Crosby');
  assert.equal(s.number, '1032');
  assert.equal(r.songs[1].number, '');
  assert.equal(searchSongs(r.songs, '1032')[0], s);
});

test('finds the newer songs.db on a Mac, in the app’s storage or inside the .app', () => {
  const home = fs.mkdtempSync(path.join(tmp, 'mac-'));
  const store = path.join(home, 'Library', 'Application Support', 'com.verseview.VerseVIEW', 'Local Store', 'song', 'songs.db');
  const bundled = path.join(home, 'Applications', 'VerseVIEW.app', 'Contents', 'Resources', 'app', 'song', 'songs.db');
  for (const [p, n] of [[store, 10], [bundled, 9000]]) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.alloc(n)); }
  fs.writeFileSync(path.join(path.dirname(bundled), 'other.db'), 'x');
  assert.deepEqual(findVerseViewDbs({ home, platform: 'darwin', env: {} }).map((f) => f.path), [store, bundled], 'the user’s own songs first');
});

test('searches the whole home folder for VerseVIEW songs, skipping system folders', async () => {
  const { deepFindVerseView } = await import('../src/main/importers/verseview.js');
  const home = fs.mkdtempSync(path.join(tmp, 'deep-'));
  const put = (rel, data) => { const p = path.join(home, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); return p; };
  const usb = put('Documents/Church/backup from laptop/song/songs.db', 'x');
  const old = put('Downloads/default.db', 'x');
  const xml = put('Desktop/my songs export.xml', '<?xml version="1.0"?><songDB><type>XMLsong</type><song><name>A</name><slide>a</slide></song></songDB>');
  put('Desktop/other.xml', '<?xml version="1.0"?><plist></plist>');
  put('node_modules/pkg/songs.db', 'x');
  put('.hidden/songs.db', 'x');
  put('Library/Caches/VerseVIEW/song/songs.db', 'x');
  const keep = put('Library/Application Support/Something/data/songs.db', 'x');
  const seen = [];
  const r = await deepFindVerseView({ home, platform: 'darwin', env: {}, onProgress: (p) => seen.push(p) });
  assert.deepEqual(r.dbs.sort(), [usb, old, keep].sort());
  assert.deepEqual(r.xmls, [xml]);
  assert.ok(seen.at(-1).done && r.dirs > 5);
  const stop = await deepFindVerseView({ home, platform: 'darwin', env: {}, signal: { aborted: true } });
  assert.equal(stop.canceled, true);
});

test('a song is recognised from its words in either language (Malayalam lyrics, Manglish lines)', async () => {
  const { identifySong } = await import('../src/shared/songs.js');
  const ml = newSong({ title: 'Yeshuve', sections: [{ id: 'v1', type: 'verse', lines: ['യേശുവേ നിൻ സ്നേഹം', 'എത്ര വലിയത്'] }],
    translation: { v1: ['Krooshil nee chinthiya raktham mathi', 'ente paapam pokkuvan ninte raktham mathi'] } });
  const other = newSong({ title: 'Other', sections: [{ id: 'v1', type: 'verse', lines: ['Blessed assurance Jesus is mine'] }] });
  const [m] = identifySong([other, ml], 'krooshil nee chinthiya raktham mathi ente paapam pokkuvan');
  assert.equal(m?.song, ml);
});
