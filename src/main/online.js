// Online song search. Finds lyrics on the web and on free, key-less sources and returns plain
// text; the control window formats it into slides and the operator checks it before saving.
//   web        - the whole web through Google (Bing / DuckDuckGo if Google is unavailable), see websearch.js
//   lrclib     - LRCLIB, a free open lyrics database (many Malayalam film and Christian songs)
//   wsml       - Malayalam Wikisource (public-domain hymns and keerthanams)
//   wsen       - English Wikisource (public-domain hymns)
//   url        - any web page: paste a link to a lyrics page and the lyrics are lifted out
import { mozhi, hasMalayalam } from '../shared/malayalam.js';
import { wikitextToText, htmlToLyrics } from '../shared/lyricsformat.js';
// loaded on first use: it needs Electron's browser windows
const web = () => import('./websearch.js');

const UA = 'DeepamSuite/1.0 (church presentation app; lyrics search)';
const TIMEOUT = 12000;

async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}

export const PROVIDERS = {
  web: 'Web search (Google)',
  lrclib: 'LRCLIB (song lyrics)',
  wsml: 'Malayalam Wikisource',
  wsen: 'English Wikisource',
};

/** Queries to try: the text as typed, plus Malayalam script when it was typed in Manglish. */
export function queryVariants(q) {
  const out = [q.trim()];
  if (!hasMalayalam(q) && /[a-z]/i.test(q)) {
    const ml = mozhi(q.trim().toLowerCase());
    if (ml && ml !== q && hasMalayalam(ml)) out.push(ml);
  }
  return [...new Set(out.filter(Boolean))];
}

async function searchLrclib(q) {
  const res = [];
  for (const v of queryVariants(q)) {
    const list = await getJson(`https://lrclib.net/api/search?q=${encodeURIComponent(v)}`);
    for (const x of list || []) {
      const text = x.plainLyrics || (x.syncedLyrics || '').replace(/^\[[^\]]*\]\s?/gm, '');
      if (!text?.trim() || x.instrumental) continue;
      res.push({ provider: 'lrclib', id: String(x.id), title: x.trackName || x.name || 'Untitled', artist: x.artistName || '', album: x.albumName || '', text, snippet: text.split('\n').filter(Boolean).slice(0, 2).join(' / '), url: `https://lrclib.net/` });
    }
  }
  return res;
}

async function searchWikisource(lang, q) {
  const host = `https://${lang}.wikisource.org/w/api.php`;
  const res = [];
  for (const v of queryVariants(q)) {
    const d = await getJson(`${host}?action=query&list=search&srsearch=${encodeURIComponent(v)}&srlimit=12&srnamespace=0&format=json&formatversion=2`);
    for (const x of d?.query?.search || []) {
      res.push({ provider: lang === 'ml' ? 'wsml' : 'wsen', id: x.title, title: x.title.split('/').pop(), artist: x.title.includes('/') ? x.title.split('/')[0] : '', snippet: (x.snippet || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').slice(0, 140), url: `https://${lang}.wikisource.org/wiki/${encodeURIComponent(x.title.replace(/ /g, '_'))}` });
    }
  }
  return res;
}

async function fetchWikisource(lang, title) {
  const d = await getJson(`https://${lang}.wikisource.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&redirects=1&format=json&formatversion=2`);
  if (d?.error) throw new Error(d.error.info || 'Page not found');
  return { title: (d.parse?.title || title).split('/').pop(), text: wikitextToText(d.parse?.wikitext || ''), source: `https://${lang}.wikisource.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}` };
}

async function fetchUrl(url) {
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) throw new Error('Only web links (http/https) can be opened');
  const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'text/html,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT) });
  if (!r.ok) throw new Error(`${u.host} answered ${r.status}`);
  const type = r.headers.get('content-type') || '';
  const body = await r.text();
  if (/text\/plain/.test(type)) return { title: '', text: body.slice(0, 20000), source: url };
  const { title, text } = htmlToLyrics(body);
  return { title, text, source: url };
}

/** Search the chosen providers. Returns {results, errors}; one source failing does not stop the others. */
export async function searchOnline(query, providers = Object.keys(PROVIDERS)) {
  const q = String(query || '').trim();
  if (!q) return { results: [], errors: [] };
  if (/^https?:\/\//i.test(q)) {
    try { const page = await fetchUrl(q); return { results: [{ provider: 'url', id: q, title: page.title || new URL(q).host, artist: new URL(q).host, text: page.text, snippet: page.text.split('\n').filter(Boolean).slice(0, 2).join(' / '), url: q }], errors: [] }; } catch (e) { return { results: [], errors: [`${q}: ${e.message}`] }; }
  }
  const jobs = providers.map(async (p) => {
    if (p === 'web') { const w = await (await web()).webSearch(q); if (!w.results.length && w.errors.length) throw new Error(w.errors.join('; ')); return w.results; }
    if (p === 'lrclib') return searchLrclib(q);
    if (p === 'wsml') return searchWikisource('ml', q);
    if (p === 'wsen') return searchWikisource('en', q);
    return [];
  });
  const settled = await Promise.allSettled(jobs);
  const results = [], errors = [];
  const seen = new Set();
  settled.forEach((s, i) => {
    if (s.status === 'rejected') { errors.push(`${PROVIDERS[providers[i]] || providers[i]}: ${s.reason?.name === 'TimeoutError' ? 'timed out' : s.reason?.message || s.reason}`); return; }
    for (const r of s.value) {
      const key = `${r.provider}|${r.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(r);
    }
  });
  // Malayalam results first when the search was Malayalam or Manglish that converted
  const wantMl = hasMalayalam(q) || queryVariants(q).length > 1;
  // and results that already carry the words before pages that still need opening
  results.sort((a, b) => (wantMl ? hasMalayalam(b.title + b.snippet) - hasMalayalam(a.title + a.snippet) : 0) || (!!b.text - !!a.text));
  return { results: results.slice(0, 40), errors };
}

/** Get the full lyrics of one result. */
export async function fetchOnline(r) {
  if (r.text) return { title: r.title, author: r.artist || '', text: r.text, source: r.url || r.provider };
  if (r.provider === 'wsml' || r.provider === 'wsen') { const p = await fetchWikisource(r.provider === 'wsml' ? 'ml' : 'en', r.id); return { ...p, author: r.artist || '' }; }
  if (r.provider === 'url') return fetchUrl(r.id);
  if (r.provider === 'web') { const p = await (await web()).lyricsFromPage(r.url || r.id); return { ...p, title: p.title || r.title, author: '' }; }
  throw new Error('Unknown source');
}
