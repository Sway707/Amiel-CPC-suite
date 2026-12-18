import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bookIndex, parseBibleText, importBibleFile, listBibles, readBible, deleteBibleFile } from '../src/main/bibles.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deepam-bibles-'));

test('book names resolve in English, Malayalam and OSIS IDs', () => {
  assert.equal(bookIndex('Genesis'), 0);
  assert.equal(bookIndex('1 Corinthians'), 45);
  assert.equal(bookIndex('1cor'), 45);
  assert.equal(bookIndex('Song of Songs'), 21);
  assert.equal(bookIndex('Psalms'), 18);
  assert.equal(bookIndex('യോഹന്നാൻ'), 42);
  assert.equal(bookIndex('ഉല്പത്തി'), 0);
  assert.equal(bookIndex('Not a book'), -1);
});

test('Deepam JSON: 66 books and New Testament-only (27 books)', () => {
  const books = Array.from({ length: 66 }, () => []);
  books[0] = [['In the beginning', 'And the earth']];
  books[42] = [[], [], ['For God so loved the world']];
  const all = parseBibleText(JSON.stringify({ name: 'My Bible', books }), 'mybible.json');
  assert.equal(all.name, 'My Bible');
  assert.equal(all.verses, 3);
  assert.equal(all.lang, 'en');
  assert.equal(all.books[0][0][1], 'And the earth');
  assert.equal(all.books[42][2][0], 'For God so loved the world');

  const nt = Array.from({ length: 27 }, () => []);
  nt[3] = [['Matthew verse']]; // Matthew is the 4th NT book -> index 42 overall
  const onlyNt = parseBibleText(JSON.stringify(nt), '');
  assert.equal(onlyNt.books[42][0][0], 'Matthew verse');
  assert.equal(onlyNt.verses, 1);
});

test('JSON book list and object-keyed books, with Malayalam language detection', () => {
  const list = [
    { name: 'Genesis', chapters: [['ആദിയിൽ ദൈവം', 'ഭൂമി']] },
    { title: 'John', chapters: { 3: { 16: 'ദൈവം ലോകത്തെ അത്രയും സ്നേഹിച്ചു' } } },
  ];
  const r = parseBibleText(JSON.stringify(list), 'ml.json');
  assert.equal(r.name, 'ml');
  assert.equal(r.lang, 'ml');
  assert.equal(r.verses, 3);
  assert.equal(r.books[0][0][0], 'ആദിയിൽ ദൈവം');
  assert.equal(r.books[42][2][15], 'ദൈവം ലോകത്തെ അത്രയും സ്നേഹിച്ചു');

  const keyed = parseBibleText(JSON.stringify({ title: 'Keyed', books: { John: [['chapter one verse one'], [], ['For God so loved']] } }), '');
  assert.equal(keyed.name, 'Keyed');
  assert.equal(keyed.books[42][2][0], 'For God so loved');
});

test('Zefania XML with entities and Malayalam', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<XMLBIBLE>
  <INFORMATION><title>സത്യവേദപുസ്തകം പുതിയ പരിഭാഷ</title></INFORMATION>
  <BIBLEBOOK bnumber="1" bname="Genesis">
    <CHAPTER cnumber="1">
      <VERS vnumber="1">In the beginning &amp; God</VERS>
      <VERS vnumber="2"><![CDATA[<b>And</b> the earth]]></VERS>
    </CHAPTER>
  </BIBLEBOOK>
  <BIBLEBOOK bnumber="43" bname="John">
    <CHAPTER cnumber="3"><VERS vnumber="16">അവൻ സ്നേഹിച്ചു</VERS></CHAPTER>
  </BIBLEBOOK>
</XMLBIBLE>`;
  const r = parseBibleText(xml, '');
  assert.equal(r.name, 'സത്യവേദപുസ്തകം പുതിയ പരിഭാഷ');
  assert.equal(r.books[0][0][0], 'In the beginning & God');
  assert.equal(r.books[0][0][1], '<b>And</b> the earth');
  assert.equal(r.books[42][2][15], 'അവൻ സ്നേഹിച്ചു');
});

test('OSIS XML with paired verses, milestones and notes', () => {
  const xml = `<?xml version="1.0"?>
<osis><osisText osisIDWork="Test">
  <work><title>OSIS Test</title></work>
  <bookGroup><book osisID="John"><chapter osisID="John.3">
    <verse osisID="John.3.16">For God so loved <note>footnote</note>the world</verse>
    <verse osisID="John.3.17" sID="v17"/>The Father sent <verse osisID="John.3.17" eID="v17"/><verse osisID="John.3.18">He that believes</verse>
  </chapter></book></bookGroup>
</osisText></osis>`;
  const r = parseBibleText(xml, '');
  assert.equal(r.name, 'OSIS Test');
  assert.equal(r.books[42][2][15], 'For God so loved the world');
  assert.equal(r.books[42][2][16], 'The Father sent');
  assert.equal(r.books[42][2][17], 'He that believes');
});

test('generic book/chapter/verse XML with named or numbered books', () => {
  const xml = `<bible><title>Simple XML</title>
  <book name="Psalms"><chapter number="23">
    <verse number="1">The LORD is my shepherd</verse>
    <verse number="2">He makes me lie down</verse>
  </chapter></book>
  <book number="43"><chapter n="1"><verse n="1">In the beginning was the Word</verse></chapter></book>
</bible>`;
  const r = parseBibleText(xml, '');
  assert.equal(r.name, 'Simple XML');
  assert.equal(r.books[18][22][0], 'The LORD is my shepherd');
  assert.equal(r.books[18][22][1], 'He makes me lie down');
  assert.equal(r.books[42][0][0], 'In the beginning was the Word');
});

test('plain text, CSV, TSV and pipe tables', () => {
  const text = parseBibleText('Genesis 1:1 In the beginning\nJohn 3:16 For God so loved the world\n', 'plain.txt');
  assert.equal(text.verses, 2);
  assert.equal(text.books[42][2][15], 'For God so loved the world');
  assert.equal(text.name, 'plain');

  const csv = parseBibleText('Book,Chapter,Verse,Text\nGenesis,1,1,"In the beginning, with a comma"\nയോഹന്നാൻ,3,16,ദൈവം ലോകത്തെ സ്നേഹിച്ചു\n', 'csv.txt');
  assert.equal(csv.books[0][0][0], 'In the beginning, with a comma');
  assert.equal(csv.books[42][2][15], 'ദൈവം ലോകത്തെ സ്നേഹിച്ചു');
  assert.equal(csv.lang, 'en');

  const tsv = parseBibleText('Genesis\t1\t1\tCreation\n', 'tsv.txt');
  assert.equal(tsv.books[0][0][0], 'Creation');

  const pipe = parseBibleText('John | 3 | 16 | For God so loved\n', 'pipe.txt');
  assert.equal(pipe.books[42][2][15], 'For God so loved');
});

test('UTF-16 files with a byte order mark are read', () => {
  const utf16le = Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from('John 3:16 ദൈവം ലോകത്തെ സ്നേഹിച്ചു\n', 'utf16le')]);
  assert.equal(parseBibleText(utf16le, 'u16.txt').books[42][2][15], 'ദൈവം ലോകത്തെ സ്നേഹിച്ചു');
  const le = Buffer.from('Genesis 1:1 In the beginning\n', 'utf16le');
  const be = Buffer.alloc(le.length + 2);
  be[0] = 0xFE; be[1] = 0xFF;
  for (let i = 0; i < le.length; i += 2) { be[i + 2] = le[i + 1]; be[i + 3] = le[i]; }
  assert.equal(parseBibleText(be, 'be.txt').books[0][0][0], 'In the beginning');
});

test('files with no Bible data are rejected with a clear error', () => {
  assert.throws(() => parseBibleText('', 'x.txt'), /empty/i);
  assert.throws(() => parseBibleText('<html><body>nothing</body></html>', 'x.html'), /XML/i);
  assert.throws(() => parseBibleText('{"hello": 1}', 'x.json'), /JSON/i);
  assert.throws(() => parseBibleText('random text with no verses', 'x.txt'), /text/i);
});

test('importBibleFile saves, lists, reads and deletes a custom version', () => {
  const dir = path.join(tmp, 'bibles');
  const file = path.join(tmp, 'Malayalam Bible.txt');
  fs.writeFileSync(file, 'John 3:16 ദൈവം ലോകത്തെ അത്രയും സ്നേഹിച്ചു\n');
  const meta = importBibleFile(dir, file);
  assert.equal(meta.name, 'Malayalam Bible');
  assert.equal(meta.lang, 'ml');
  assert.equal(meta.verses, 1);
  assert.equal(meta.custom, true);
  assert.match(meta.id, /^C_/);

  assert.deepEqual(listBibles(dir).map((m) => m.id), [meta.id]);
  const saved = readBible(dir, meta.id);
  assert.equal(saved.id, meta.id);
  assert.equal(saved.books[42][2][15], 'ദൈവം ലോകത്തെ അത്രയും സ്നേഹിച്ചു');

  // importing the same name again gets a new id and does not overwrite
  const second = importBibleFile(dir, file);
  assert.notEqual(second.id, meta.id);
  assert.equal(listBibles(dir).length, 2);

  assert.equal(deleteBibleFile(dir, meta.id), true);
  assert.equal(readBible(dir, meta.id), null);
  assert.deepEqual(listBibles(dir).map((m) => m.id), [second.id]);

  // unsafe ids are refused
  assert.equal(readBible(dir, '../secret'), null);
  assert.equal(deleteBibleFile(dir, '../secret'), false);
});
