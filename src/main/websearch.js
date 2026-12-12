// Web search for song lyrics, through a real (hidden) browser: Google first, then Bing and DuckDuckGo
// if Google is unavailable or asks for a captcha. The best-looking lyrics pages are opened and their
// lyrics lifted out, so results come from the whole web rather than one library. Malayalam works:
// a Manglish search is also run in Malayalam script with "വരികൾ" (lyrics), and Malayalam pages are
// ranked first when the search was Malayalam.
//
// There is also a visible built-in browser: the operator can look around freely and press
// "Use these lyrics" on any page (or on selected text) to bring the words into Deepam.
import { BrowserWindow, session } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasMalayalam } from '../shared/malayalam.js';
import { htmlToLyrics } from '../shared/lyricsformat.js';
import { SKIP, decodeLink, buildQueries, scoreResult, lyricScore, hostOf, looksManglish, tokens } from './webrank.js';
export { buildQueries, scoreResult, lyricScore, decodeLink };

const here = path.dirname(fileURLToPath(import.meta.url));
const PARTITION = 'persist:websearch';
const UA = () => session.fromPartition(PARTITION).getUserAgent().replace(/\s(Electron|deepam-suite|Deepam Suite)\/[\d.]+/gi, '');

// Engine addresses; DEEPAM_SEARCH_BASE replaces the hosts so tests can run against a local mock.
const base = (real) => process.env.DEEPAM_SEARCH_BASE ? `${process.env.DEEPAM_SEARCH_BASE}/${real.replace(/^https?:\/\//, '').split('/')[0]}` : real;
export const ENGINES = {
  google: { label: 'Google', url: (q) => `${base('https://www.google.com')}/search?q=${encodeURIComponent(q)}&hl=en&num=12&pws=0` },
  bing: { label: 'Bing', url: (q) => `${base('https://www.bing.com')}/search?q=${encodeURIComponent(q)}&count=15` },
  ddg: { label: 'DuckDuckGo', url: (q) => `${base('https://html.duckduckgo.com')}/html/?q=${encodeURIComponent(q)}` },
};

// Runs inside the search page: collects result links for whichever engine is showing.
const EXTRACT = `(() => {
  const out = [];
  const add = (a, title, snip) => { if (a && a.href && title) out.push({ url: a.href, title: title.trim(), snippet: (snip || '').trim().slice(0, 300) }); };
  const host = location.hostname + location.pathname;
  if (/bing\\./.test(host)) document.querySelectorAll('li.b_algo').forEach((li) => { const a = li.querySelector('h2 a'); add(a, a && a.innerText, (li.querySelector('.b_caption p, .b_lineclamp2, .b_algoSlug') || {}).innerText); });
  else if (/duckduckgo\\./.test(host)) document.querySelectorAll('.result, .web-result').forEach((r) => { const a = r.querySelector('a.result__a'); add(a, a && a.innerText, (r.querySelector('.result__snippet') || {}).innerText); });
  else document.querySelectorAll('a[href] h3').forEach((h3) => { const a = h3.closest('a'); const box = a.closest('div.g, div.MjjYud, div[data-hveid], div[data-sokoban-container]') || a.parentElement; const sn = box && box.querySelector('.VwiC3b, [data-sncf], .IsZvec, span.st'); add(a, h3.innerText, sn ? sn.innerText : ''); });
  const blocked = /\\/sorry\\/|captcha|unusual traffic/i.test(location.href + ' ' + document.body.innerText.slice(0, 2000));
  return { results: out, blocked, url: location.href };
})()`;

// ---------------------------------------------------------------------------------- hidden browser
let blocking = false;
const hiddenIds = new Set();
function prepareSession() {
  if (blocking) return;
  blocking = true;
  const ses = session.fromPartition(PARTITION);
  ses.setUserAgent(UA());
  // pictures, video and fonts are not needed to read text: skip them so pages load fast
  ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: hiddenIds.has(d.webContentsId) && ['image', 'media', 'font'].includes(d.resourceType) && !/^(data|blob):/.test(d.url) }));
}

/** Open a page in a hidden browser window and run a script in it once it has loaded. */
export async function browse(url, script, { timeout = 15000, settle = 700 } = {}) {
  prepareSession();
  const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, images: false, spellcheck: false, backgroundThrottling: false } });
  const wcId = win.webContents.id;
  hiddenIds.add(wcId);
  win.webContents.setAudioMuted(true);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  try {
    const loaded = new Promise((res, rej) => {
      win.webContents.once('did-finish-load', res);
      win.webContents.once('did-fail-load', (_e, code, desc, _u, main) => { if (main !== false && code !== -3) rej(new Error(desc || `load failed (${code})`)); });
    });
    win.loadURL(url, { userAgent: UA() }).catch(() => {});
    await Promise.race([loaded, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timed out'), { name: 'TimeoutError' })), timeout))]);
    // Google's cookie question in some countries: decline and carry on to the results
    if (/consent\./.test(win.webContents.getURL())) {
      await win.webContents.executeJavaScript(`(() => { const b = [...document.querySelectorAll('button, input[type=submit]')]; const r = b.find((x) => /reject|decline|ablehnen|refuser/i.test(x.innerText || x.value)) || b.find((x) => /accept|agree/i.test(x.innerText || x.value)); r && r.click(); })()`);
      await new Promise((res) => { win.webContents.once('did-finish-load', res); setTimeout(res, 6000); });
    }
    await new Promise((r) => setTimeout(r, settle));
    return await win.webContents.executeJavaScript(script, true);
  } finally {
    hiddenIds.delete(wcId);
    if (!win.isDestroyed()) win.destroy();
  }
}

async function engineSearch(engine, query) {
  const r = await browse(ENGINES[engine].url(query), EXTRACT);
  if (r.blocked) throw new Error(`${ENGINES[engine].label} asked to prove you are human`);
  return r.results.map((x) => ({ ...x, url: decodeLink(x.url), engine }));
}

async function pageText(url, viaBrowser) {
  if (!viaBrowser) {
    const res = await fetch(url, { headers: { 'User-Agent': UA(), Accept: 'text/html,*/*', 'Accept-Language': 'en,ml;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(9000) });
    if (!res.ok) throw new Error(`${hostOf(url)} answered ${res.status}`);
    return htmlToLyrics(await res.text());
  }
  const html = await browse(url, 'document.documentElement.outerHTML', { timeout: 12000, settle: 900 });
  return htmlToLyrics(html);
}

/** Read the lyrics from one page: a quick download first, then a full browser for pages built by scripts. */
export async function lyricsFromPage(url) {
  let page = null;
  try { page = await pageText(url, false); } catch { /* try the browser */ }
  if (!page || lyricScore(page.text) < 0.25) { try { page = await pageText(url, true); } catch (e) { if (!page) throw e; } }
  return { title: page.title, text: page.text, source: url };
}

/**
 * Search the web for a song. Returns results like the other online sources:
 * {provider:'web', id:url, title, artist:host, snippet, text?, url, engine}.
 * Pages that look most like lyrics are opened straight away so their words can be previewed.
 */
export async function webSearch(query, { engines = ['google', 'bing', 'ddg'], open = 6 } = {}) {
  const queries = buildQueries(query);
  const errors = [];
  let found = [];
  for (const engine of engines) {
    const lists = await Promise.allSettled(queries.map((q) => engineSearch(engine, q)));
    lists.forEach((l) => { if (l.status === 'fulfilled') found.push(...l.value); else errors.push(`${ENGINES[engine].label}: ${l.reason?.message || l.reason}`); });
    if (found.length) break; // this engine worked; no need to ask the next one
  }
  // one result per page, skip video/shop/social sites, best first
  const seen = new Set();
  found = found.filter((r) => {
    const host = hostOf(r.url);
    const key = r.url.replace(/[#?].*$/, '').replace(/\/$/, '');
    if (!host || SKIP.test(host) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((r) => ({ ...r, score: scoreResult(r, query) })).sort((a, b) => b.score - a.score);

  // open the most promising pages now (in parallel) to lift their lyrics out
  const top = found.slice(0, open);
  const pages = await Promise.allSettled(top.map((r) => lyricsFromPage(r.url)));
  const wantMl = hasMalayalam(query) || looksManglish(query);
  const results = found.map((r, i) => {
    const p = i < top.length && pages[i].status === 'fulfilled' ? pages[i].value : null;
    const ls = p ? lyricScore(p.text) : 0;
    const text = ls >= 0.25 ? p.text : '';
    const firstLines = text ? text.split('\n').filter((l) => l.trim()).slice(0, 2).join(' / ') : '';
    return {
      provider: 'web', id: r.url, url: r.url, engine: r.engine,
      title: bestTitle(p?.title, r.title, query),
      artist: hostOf(r.url), snippet: firstLines || r.snippet, text,
      rank: r.score + (text ? 4 + ls * 2 : 0) + (wantMl && hasMalayalam(text || r.title) ? 2 : 0),
    };
  }).sort((a, b) => b.rank - a.rank);
  return { results, errors: results.length ? [] : errors };
}

// The page's own title when it names the song, else the search result's title, without "lyrics" and site names.
function bestTitle(pageTitle, resultTitle, query) {
  const clean = (t) => String(t || '').replace(/\s+[-|–—:]\s+[^-|–—:]*$/, '').replace(/\s*(song\s+)?(lyrics|വരികൾ)(\s+(and|&)\s+chords)?\s*$/i, '').replace(/\s+/g, ' ').trim();
  const q = new Set(tokens(query));
  const overlap = (t) => tokens(t).filter((w) => q.has(w)).length;
  const p = clean(pageTitle), r = clean(resultTitle);
  if (p && p.length < 90 && (overlap(p) >= overlap(r) || !r)) return p;
  return r || p || 'Untitled';
}

// ---------------------------------------------------------------------------------- built-in browser
let browserWin = null;
/** Open the built-in browser on a search or a page. onUse receives {title,text,source} when the operator presses the button. */
export function openBrowser(target, onUse) {
  prepareSession();
  const url = /^https?:\/\//i.test(target) ? target : ENGINES.google.url(buildQueries(target)[0] || target || 'christian song lyrics');
  if (!browserWin || browserWin.isDestroyed()) {
    browserWin = new BrowserWindow({
      width: 1180, height: 860, title: 'Deepam — find lyrics',
      autoHideMenuBar: true,
      webPreferences: { partition: PARTITION, preload: path.join(here, 'webpreload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    browserWin.webContents.setWindowOpenHandler(({ url: u }) => { browserWin.loadURL(u, { userAgent: UA() }); return { action: 'deny' }; });
    browserWin.webContents.ipc.on('web:use', (_e, d) => {
      const fromSel = String(d?.selection || '').trim();
      const page = htmlToLyrics(d?.html || '');
      const text = fromSel.split('\n').filter((l) => l.trim()).length >= 2 ? fromSel : page.text;
      onUse({ title: page.title || d?.title || '', text, source: d?.url || '' });
    });
    browserWin.on('closed', () => { browserWin = null; });
  }
  browserWin.loadURL(url, { userAgent: UA() });
  browserWin.show();
  browserWin.focus();
  return { url };
}
