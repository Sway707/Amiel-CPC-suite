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

// ---- messy real-world pages -------------------------------------------------
const BLOG = `<html><head><title>Goodness Of God Lyrics - Bethel Music | Worship Lyrics Hub</title></head><body>
<header class="site-header"><a>Home</a><a>Christian Songs</a><a>Contact</a></header>
<div class="post"><h1 class="entry-title">Goodness Of God Lyrics</h1>
<div class="entry-meta">Posted by admin on March 4, 2023 · 12 Comments</div>
<div class="entry-content">
<p>Song: Goodness Of God<br>Artist: Bethel Music<br>Album: Victory<br>Written by: Ed Cash, Jason Ingram</p>
<p>Goodness of God is one of the most loved worship songs of the last few years, and in this post we share the full lyrics so that you can sing along with your church family this Sunday.</p>
<p>Verse 1<br>I love You Lord<br>Oh Your mercy never fails me<br>All my days<br>I've been held in Your hands</p>
<p>Chorus<br>All my life You have been faithful<br>All my life You have been so so good<br>With every breath that I am able<br>I will sing of the goodness of God</p>
<p>Verse 2<br>I love Your voice<br>You have led me through the fire</p>
<p>Chorus<br>All my life You have been faithful<br>All my life You have been so so good<br>With every breath that I am able<br>I will sing of the goodness of God</p>
<div class="sharedaddy"><h3>Share this:</h3><a>Facebook</a><a>WhatsApp</a></div>
<p>Lyrics licensed and provided by LyricFind</p>
<p>© 2018 Bethel Music Publishing. All rights reserved. CCLI Song # 7117726</p>
<p>Watch the official video: https://www.youtube.com/watch?v=xyz</p>
</div>
<div id="jp-relatedposts"><h3>Related</h3><p>Way Maker Lyrics<br>Build My Life Lyrics<br>Graves Into Gardens Lyrics<br>Same God Lyrics</p></div>
<div id="comments"><h3>12 Comments</h3><p>John says:<br>Beautiful song, blessed me so much<br>Reply</p></div>
</div><footer class="site-footer">Copyright 2023 Worship Lyrics Hub<br>Privacy Policy<br>Terms</footer></body></html>`;

test('an English lyrics blog: only the song is kept', () => {
  const p = htmlToLyrics(BLOG);
  const f = formatLyrics(p.text);
  const all = f.sections.flatMap((s) => s.lines).join('\n');
  assert.equal(p.title, 'Goodness Of God');
  for (const junk of ['Artist', 'Album', 'Written by', 'Song:', 'most loved worship', 'Share', 'Facebook', 'LyricFind', 'rights reserved', 'CCLI', 'youtube', 'Related', 'Way Maker', 'Comments', 'Beautiful song', 'Privacy', 'Posted by']) assert.ok(!all.includes(junk), `kept “${junk}”:\n${all}`);
  assert.deepEqual(f.sections.map((s) => s.id), ['v1', 'c', 'v2']);
  assert.deepEqual(f.order, ['v1', 'c', 'v2', 'c']);
  assert.equal(f.sections[0].lines[0], 'I love You Lord');
});

const ML_PAGE = `Yeshuve Ninte Sneham | Malayalam Christian Song Lyrics
ഗാനരചന: പാസ്റ്റർ ജോൺ
സംഗീതം: റെജി
ആലാപനം: സുജ

യേശുവേ നിന്റെ സ്നേഹം എത്ര അത്ഭുതം
എന്നെ നടത്തും നല്ലിടയൻ

ക്രൂശിൽ ചിന്തിയ രക്തം എനിക്കായ്
പാപം പോക്കി എന്നെ രക്ഷിച്ചു

Manglish Lyrics
Yeshuve ninte sneham ethra athbhutham
Enne nadathum nallidayan

Krooshil chinthiya raktham enikkay
Paapam pokki enne rakshichu

English Translation
Jesus how wonderful is your love
The good shepherd who leads me
The blood shed on the cross for me
Took away my sin and saved me

Related Songs
Ente Daivam
Nanni Yeshuve`;

test('a Malayalam lyrics page: the Manglish copy, translation and credits are left out', () => {
  const f = formatLyrics(ML_PAGE);
  const all = f.sections.flatMap((s) => s.lines).join('\n');
  assert.equal(f.sections.length, 2, all);
  assert.ok(f.sections.every((s) => s.lines.every((l) => /[ഀ-ൿ]/.test(l))), all);
  assert.ok(!/ഗാനരചന|സംഗീതം|ആലാപനം/.test(all));
});

test('the same song written only in Manglish is kept', () => {
  const f = formatLyrics('Yeshuve ninte sneham ethra athbhutham\nEnne nadathum nallidayan\n\nKrooshil chinthiya raktham enikkay\nPaapam pokki enne rakshichu');
  assert.equal(f.sections.length, 2);
});

test('chord sheets: inline [G] chords, chord lines and guitar tabs are removed', () => {
  const f = formatLyrics('Key: G  Capo 2\nIntro: G D Em C\n\n[G]Amazing [D]grace how [G]sweet the sound\nG          D\nThat saved a wretch like me\ne|-----3-----2-----0---|\nB|---3-----3-----1-----|');
  assert.deepEqual(f.sections.flatMap((s) => s.lines), ['Amazing grace how sweet the sound', 'That saved a wretch like me']);
});

test('ordinary lyric lines that start like credits are not dropped', () => {
  const lines = ['Holy, holy, holy', 'Words cannot express my thanks', 'Music fills the air tonight', 'Time is running out', 'Jesus Christ', 'Sing hallelujah'];
  assert.deepEqual(formatLyrics(lines.join('\n')).sections.flatMap((s) => s.lines), lines);
});
