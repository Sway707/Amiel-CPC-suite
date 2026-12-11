import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatLyrics, cleanLyricsText, titleFromText, wikitextToText, htmlToLyrics } from '../src/shared/lyricsformat.js';
import { searchOnline, fetchOnline, queryVariants } from '../src/main/online.js';

const ML = `യേശു എൻ്റെ ഇടയൻ - Lyrics
Singer: Test
പല്ലവി
യേശുവേ നിൻ സ്നേഹം എത്ര അത്ഭുതം
എന്നെ നടത്തും നല്ലിടയൻ

1. പച്ചപ്പുൽ പുറങ്ങളിൽ കിടത്തുന്നു
സ്വച്ഛജലത്തിൻ അരികെ നടത്തുന്നു
C          G        Am
യേശുവേ നിൻ സ്നേഹം എത്ര അത്ഭുതം
എന്നെ നടത്തും നല്ലിടയൻ

2. കൂരിരുൾ താഴ്‌വരയിൽ നടന്നാലും
ഞാൻ ഒരു ദോഷവും ഭയപ്പെടുകയില്ല (x2)

യേശുവേ നിൻ സ്നേഹം എത്ര അത്ഭുതം
എന്നെ നടത്തും നല്ലിടയൻ`;

test('Malayalam web lyrics: title, labels, chords, x2 and an embedded chorus', () => {
  assert.equal(titleFromText(ML), 'യേശു എൻ്റെ ഇടയൻ');
  const f = formatLyrics(ML);
  assert.deepEqual(f.sections.map((s) => [s.id, s.type, s.lines.length]), [['c', 'c', 2], ['v1', 'v', 2], ['v2', 'v', 2]]);
  assert.deepEqual(f.order, ['c', 'v1', 'c', 'v2', 'c']);
  assert.ok(!cleanLyricsText(ML).includes('Singer'));
  assert.ok(!cleanLyricsText(ML).includes('(x2)'));
});

test('inline labels and repeated blocks become a chorus', () => {
  const a = formatLyrics('Amazing grace how sweet\nThat saved a wretch\n\nChorus: My chains are gone\nI have been set free\n\nTwas grace that taught\nmy heart to fear\n\nMy chains are gone\nI have been set free');
  assert.deepEqual(a.order, ['v1', 'c', 'v2', 'c']);
  const b = formatLyrics('Line a one\nLine a two\n\nRepeat me one\nRepeat me two\n\nLine b one\nLine b two\n\nRepeat me one\nRepeat me two');
  assert.deepEqual(b.sections.map((s) => s.type), ['v', 'c', 'v']);
  assert.deepEqual(b.order, ['v1', 'c', 'v2', 'c']);
  const c = formatLyrics('അനുപല്ലവി: ഒന്ന്\nരണ്ട്\n\nചരണം 2\nമൂന്ന്');
  assert.deepEqual(c.sections.map((s) => s.type), ['p', 'v']);
});

test('Wikisource wikitext and web pages to text', () => {
  assert.equal(wikitextToText("{{header|title=x}}\n<poem>\n'''പല്ലവി'''\nവരി ഒന്ന് [[ദൈവം|ദൈവമേ]]\n</poem>\n[[വർഗ്ഗം:കീർത്തനങ്ങൾ]]"), 'പല്ലവി\nവരി ഒന്ന് ദൈവമേ');
  const p = htmlToLyrics('<html><head><title>Song X Lyrics | Site</title><script>x()</script></head><body><nav>Home About</nav><div class="entry-content"><p>Line one here<br>Line two here<br>Line three<br>Line four</p><p>Chorus<br>Sing it</p></div><footer>(c)</footer></body></html>');
  assert.equal(p.title, 'Song X');
  assert.equal(p.text, 'Line one here\nLine two here\nLine three\nLine four\n\nChorus\nSing it');
});

test('Manglish queries also search in Malayalam script', () => {
  const v = queryVariants('yeshu ente idayan');
  assert.equal(v.length, 2);
  assert.match(v[1], /[ഀ-ൿ]/);
  assert.deepEqual(queryVariants('യേശു'), ['യേശു']);
});

test('online search parses LRCLIB and Wikisource answers (network mocked)', async () => {
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    calls.push(u);
    const json = (d) => ({ ok: true, status: 200, json: async () => d, headers: new Map() });
    if (u.startsWith('https://lrclib.net/api/search')) return json([{ id: 7, trackName: 'Yeshu Ente', artistName: 'Choir', plainLyrics: 'പല്ലവി\nവരി ഒന്ന്\nവരി രണ്ട്' }, { id: 8, trackName: 'Inst', instrumental: true, plainLyrics: null }]);
    if (u.includes('wikisource.org') && u.includes('list=search')) return json({ query: { search: [{ title: 'ക്രിസ്തീയ കീർത്തനങ്ങൾ/യേശു എന്റെ ഇടയൻ', snippet: '<span>യേശു</span> എന്റെ' }] } });
    if (u.includes('wikisource.org') && u.includes('action=parse')) return json({ parse: { title: 'ക്രിസ്തീയ കീർത്തനങ്ങൾ/യേശു എന്റെ ഇടയൻ', wikitext: '<poem>\nപല്ലവി\nയേശു എന്റെ ഇടയൻ\n</poem>' } });
    return { ok: false, status: 404 };
  };
  try {
    const { results, errors } = await searchOnline('yeshu ente', ['lrclib', 'wsml']);
    assert.deepEqual(errors, []);
    assert.ok(results.some((r) => r.provider === 'lrclib' && r.title === 'Yeshu Ente'));
    assert.ok(!results.some((r) => r.title === 'Inst'));
    const ws = results.find((r) => r.provider === 'wsml');
    assert.equal(ws.title, 'യേശു എന്റെ ഇടയൻ');
    assert.ok(calls.some((u) => u.includes(encodeURIComponent('എന്റെ'))), 'searched in Malayalam script too');
    const page = await fetchOnline(ws);
    assert.equal(page.text, 'പല്ലവി\nയേശു എന്റെ ഇടയൻ');
    // a failing source is reported without hiding the others
    globalThis.fetch = async (u) => { if (String(u).includes('lrclib')) throw new Error('offline'); return { ok: true, json: async () => ({ query: { search: [] } }) }; };
    const r2 = await searchOnline('x', ['lrclib', 'wsen']);
    assert.equal(r2.errors.length, 1);
  } finally { globalThis.fetch = real; }
});
