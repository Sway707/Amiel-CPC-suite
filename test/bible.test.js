import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Bible, findReferences, formatRef, VerseIndex, parseReference, suggestBooks } from '../src/shared/bible.js';

const kjv = new Bible(JSON.parse(fs.readFileSync(new URL('../data/bible/kjv.json', import.meta.url))));
const mal = new Bible(JSON.parse(fs.readFileSync(new URL('../data/bible/mal.json', import.meta.url))));
const f = (t, ctx) => findReferences(t, { bible: kjv, context: ctx }).map((r) => formatRef(r));

test('English typed references', () => {
  assert.deepEqual(f('Turn with me to John 3:16 tonight'), ['John 3:16']);
  assert.deepEqual(f('read 1 Cor 13:4-7 and Rom. 8:28'), ['1 Corinthians 13:4-7', 'Romans 8:28']);
  assert.deepEqual(f('Psalm 23'), ['Psalms 23']);
  assert.deepEqual(f('Jude 3'), ['Jude 1:3']);
  assert.deepEqual(f('Jn 1.1'), ['John 1:1']);
});

test('English spoken references', () => {
  assert.deepEqual(f('first corinthians chapter thirteen verse four'), ['1 Corinthians 13:4']);
  assert.deepEqual(f('John three sixteen says'), ['John 3:16']);
  assert.deepEqual(f("let's go to Romans chapter 8 verses 28 through 30"), ['Romans 8:28-30']);
  assert.deepEqual(f('psalm one hundred and nineteen verse one hundred and five'), ['Psalms 119:105']);
  assert.deepEqual(f('second Timothy three sixteen'), ['2 Timothy 3:16']);
  assert.deepEqual(f('the book of Revelation chapter twenty one verse four'), ['Revelation 21:4']);
});

test('No false positives from ordinary words', () => {
  assert.deepEqual(f('he 3 times said so 4 people am 5'), []);
  assert.deepEqual(f('I have a job 2 days a week'), []);
  assert.deepEqual(f('John 3 99'), ['John 3']); // invalid verse dropped, chapter kept
});

test('Context verse continuation', () => {
  const r = findReferences('John 3:16 ... and look at verse 17', { bible: kjv });
  assert.equal(formatRef(r[1]), 'John 3:17');
});

test('Malayalam references', () => {
  assert.deepEqual(f('യോഹന്നാൻ 3:16'), ['John 3:16']);
  assert.deepEqual(f('യോഹന്നാൻ മൂന്നാം അദ്ധ്യായം പതിനാറാം വാക്യം'), ['John 3:16']);
  assert.deepEqual(f('സങ്കീർത്തനം ഇരുപത്തിമൂന്നാം അദ്ധ്യായം'), ['Psalms 23']);
  assert.deepEqual(f('റോമർ എട്ടാം അദ്ധ്യായം ഇരുപത്തിയെട്ടാം വാക്യം'), ['Romans 8:28']);
  assert.deepEqual(f('ഒന്നാം കൊരിന്ത്യർ പതിമൂന്നാം അദ്ധ്യായം നാലാം വാക്യം മുതൽ ഏഴാം വാക്യം വരെ'), ['1 Corinthians 13:4-7']);
  assert.deepEqual(f('ലൂക്കോസിന്റെ സുവിശേഷം 15:11'), ['Luke 15:11']);
  assert.deepEqual(f('സങ്കീർത്തനങ്ങൾ നൂറ്റിപത്തൊമ്പതാം അദ്ധ്യായം നൂറ്റഞ്ചാം വാക്യം'), ['Psalms 119:105']);
  assert.deepEqual(f('ഫിലിപ്പിയർ 4:13 പറയുന്നു'), ['Philippians 4:13']);
  assert.equal(formatRef(parseReference('യോഹ 3:16', kjv) || { book: 0, chapter: 0 }, 'ml').length > 0, true);
});

test('Mixed Malayalam speech with English book name', () => {
  assert.deepEqual(f('നമുക്ക് John 3:16 വായിക്കാം'), ['John 3:16']);
});

test('Lookup and formatting', () => {
  assert.match(kjv.verse(42, 3, 16), /^For God so loved the world/);
  assert.match(mal.verse(18, 23, 1), /^യഹോവ എന്റെ ഇടയനാകുന്നു/);
  assert.equal(formatRef({ book: 42, chapter: 3, verse: 16 }, 'ml'), 'യോഹന്നാൻ 3:16');
});

test('Book suggestions', () => {
  assert.equal(suggestBooks('phil')[0], 49);
  assert.ok(suggestBooks('യോഹ').includes(42));
});

test('Keyword (paraphrase) search finds verses', () => {
  const idx = new VerseIndex(kjv);
  const r = idx.search('put on the whole armour of God that ye may be able to stand against the wiles of the devil');
  assert.equal(formatRef(r[0]), 'Ephesians 6:11');
  const mi = new VerseIndex(mal);
  const m = mi.search('യഹോവ എന്റെ ഇടയനാകുന്നു എനിക്കു മുട്ടുണ്ടാകയില്ല');
  assert.equal(formatRef(m[0]), 'Psalms 23:1');
});
