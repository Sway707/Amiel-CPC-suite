import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQueries, looksManglish, decodeLink, scoreResult, lyricScore } from '../src/main/webrank.js';

test('web search queries: English, Manglish and Malayalam', () => {
  assert.deepEqual(buildQueries('amazing grace'), ['amazing grace lyrics']);
  const mg = buildQueries('yeshu ente idayan');
  assert.equal(mg[0], 'yeshu ente idayan lyrics');
  assert.ok(mg.some((q) => /[ഀ-ൿ].*വരികൾ$/.test(q)), 'Manglish is also searched in Malayalam script');
  assert.ok(mg.some((q) => /malayalam christian song lyrics/.test(q)));
  assert.deepEqual(buildQueries('യേശു എന്റെ ഇടയൻ'), ['യേശു എന്റെ ഇടയൻ വരികൾ', 'യേശു എന്റെ ഇടയൻ lyrics']);
  for (const en of ['How great thou art', 'It is well with my soul', 'Blessed assurance']) assert.equal(looksManglish(en), false, en);
  for (const ml of ['karthavin snehame', 'nanni chollan', 'ente rakshakan']) assert.equal(looksManglish(ml), true, ml);
});

test('engine redirect links are decoded', () => {
  assert.equal(decodeLink('https://www.google.com/url?q=https://x.org/a&sa=U'), 'https://x.org/a');
  assert.equal(decodeLink('https://duckduckgo.com/l/?uddg=https%3A%2F%2Fy.org%2Fb'), 'https://y.org/b');
  assert.equal(decodeLink('https://www.bing.com/ck/a?!&&p=1&u=a1' + Buffer.from('https://z.org/c').toString('base64url')), 'https://z.org/c');
  assert.equal(decodeLink('https://plain.org/p'), 'https://plain.org/p');
});

test('lyrics pages rank above blogs; lyric text is told apart from prose', () => {
  const q = 'yeshu ente idayan';
  const lyr = scoreResult({ title: 'Yeshu Ente Idayan Lyrics', url: 'https://songs.example/yeshu-ente-idayan', snippet: '' }, q);
  const blog = scoreResult({ title: 'Church news', url: 'https://blog.example/news', snippet: 'Our Sunday' }, q);
  assert.ok(lyr > blog);
  assert.ok(lyricScore('യഹോവ എന്റെ ഇടയനാകുന്നു\nഎനിക്കു മുട്ടുണ്ടാകയില്ല\nപച്ചയായ പുല്‍പുറങ്ങളില്‍\nഎന്നെ നടത്തുന്നു\nഎന്റെ പ്രാണനെ തണുപ്പിക്കുന്നു') > 0.25);
  assert.equal(lyricScore('This is a long paragraph of prose that goes on and on about the church picnic and the weather and many other things that are not lyrics at all.\n'.repeat(5)), 0);
});
