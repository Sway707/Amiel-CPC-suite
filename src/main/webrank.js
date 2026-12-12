// Ranking helpers for the web lyrics search (no Electron here, so they can be tested on their own).
import { hasMalayalam, mozhi } from '../shared/malayalam.js';

// Sites that never hold usable lyrics text.
export const SKIP = /(^|\.)(youtube\.com|youtu\.be|facebook\.com|instagram\.com|tiktok\.com|spotify\.com|music\.apple\.com|apple\.com|amazon\.[a-z.]+|jiosaavn\.com|gaana\.com|wynk\.in|soundcloud\.com|pinterest\.[a-z.]+|twitter\.com|x\.com|google\.[a-z.]+|bing\.com|duckduckgo\.com|microsoft\.com|shazam\.com|deezer\.com|wikipedia\.org|imdb\.com)$/i;

/** Turn engine redirect links into the real page address. */
export function decodeLink(href) {
  try {
    const u = new URL(href);
    if (/google\./.test(u.hostname) && u.pathname === '/url') return u.searchParams.get('q') || u.searchParams.get('url') || href;
    if (/duckduckgo\.com$/.test(u.hostname) && u.searchParams.get('uddg')) return u.searchParams.get('uddg');
    if (/bing\.com$/.test(u.hostname) && u.pathname.startsWith('/ck/')) {
      const p = u.searchParams.get('u');
      if (p && p.startsWith('a1')) return Buffer.from(p.slice(2).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    }
    return href;
  } catch { return href; }
}

const EN = new Set(('a an the of in on to for and or but is are was be been am i me my mine you your thou thee thy thine he him his she her it its we us our they them their this that these those there here what who whom how why when where which with without from by at as into unto upon over under above below all every each no not nor so then than too very can will shall may might must do does did have has had o oh lord god jesus christ christs saviour savior holy spirit father son king love loves loved grace amazing great greatest glory glorious praise praises worship blessed blessing bless assurance rock ages friend well soul peace joy faith hope light life living word way truth heart hearts hand hands name names day days night morning sweet sound come came go went stand rise sing sang song songs hymn psalm cross blood lamb throne heaven heavens earth world power mighty strong fire river sea mountain shepherd good mercy mercies everlasting forever ever never more still near nearer closer walk walking take give given gave make made know known see seen hear heard call called one two three first last new old just only now again yes amen hallelujah alleluia hosanna wonderful beautiful how great thou art lyrics').split(' '));
const ML_MARKERS = /^(yesu|yeshu|yeshuve|eesho|isho|ente|ende|ninte|nin|njan|naan|njaan|nee|neeye|ningal|daivam|daivame|deivam|karthav|karthave|karthaave|sthuthi|sthothram|sthothra|appa|appaa|amma|enikku|enikk|ennum|ennil|ennile|ninnil|ninne|avan|avide|ivide|ithu|athu|onnum|onnu|aaru|aarum|ellam|ellaam|mathram|maathram|snehame|sneham|snehathin|kripa|krupa|kripayal|krupayal|aathmave|athmave|parishudha|parishudhan|rakshakan|rakshaka|unarvu|varika|varikal|vazhthum|vazhthi|paadum|padum|paduka|keerthanam|thirunamam|thiru|kristhu|kristhuvin|maranam|jeevan|jeevante|jeevitham|swargam|bhoomi|aaradhana|aradhana)$/;
/** Whether Latin-letter text is Malayalam typed in English letters (rather than English). */
export function looksManglish(q) {
  const ws = String(q || '').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  if (!ws.length) return false;
  if (ws.some((w) => ML_MARKERS.test(w))) return true;
  const en = ws.filter((w) => EN.has(w)).length;
  return en / ws.length < 0.5;
}

/** What to type into the search engine for a song name in English, Malayalam or Manglish. */
export function buildQueries(q) {
  q = String(q || '').trim().replace(/\s+/g, ' ');
  if (!q) return [];
  if (hasMalayalam(q)) return [`${q} വരികൾ`, `${q} lyrics`];
  const ml = /[a-z]/i.test(q) && looksManglish(q) ? mozhi(q.toLowerCase()) : '';
  const out = [`${q} lyrics`];
  if (ml && hasMalayalam(ml)) out.push(`${ml} വരികൾ`, `${q} malayalam christian song lyrics`);
  return [...new Set(out)];
}

export const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
export const tokens = (s) => String(s || '').toLowerCase().normalize('NFC').split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 1);

/** How likely a search result is a lyrics page for this song (higher is better). */
export function scoreResult(r, query) {
  const host = hostOf(r.url);
  const hay = `${r.title} ${r.url} ${r.snippet}`.toLowerCase();
  let s = 0;
  if (/lyric|വരികൾ|varikal|song|keerthan|കീർത്തന|hymn|geethangal|ഗാനം|paattu|christian/i.test(hay)) s += 2;
  if (/lyric|keerthan|hymn|song/i.test(host)) s += 1.5;
  const q = new Set(tokens(query).filter((w) => !['lyrics', 'malayalam', 'christian', 'song', 'വരികൾ'].includes(w)));
  if (q.size) { const t = new Set(tokens(`${r.title} ${r.snippet}`)); let hit = 0; for (const w of q) if (t.has(w)) hit++; s += 3 * (hit / q.size); }
  if (hasMalayalam(query) && hasMalayalam(r.title + r.snippet)) s += 1;
  if (/chord|tab|karaoke|mp3|download|ringtone|video/i.test(hay)) s -= 1;
  return s;
}

/** How much a block of text looks like song lyrics (0 = not at all). */
export function lyricScore(text) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 4) return 0;
  const short = lines.filter((l) => l.length >= 3 && l.length <= 90).length / lines.length;
  const avg = lines.reduce((a, l) => a + l.length, 0) / lines.length;
  return short < 0.7 || avg > 80 ? 0 : Math.min(1, lines.length / 16) * short;
}

