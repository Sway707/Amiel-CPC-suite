// What the phone remote can do (after the PIN): find, add, edit and delete songs; put songs,
// Bible passages and overlays on the screen; create, edit and delete text overlays.
import { searchSongs, lyricsToText } from '../../shared/songs.js';
import { formatLyrics, guessTitle } from '../../shared/lyricsformat.js';
import { findReferences, formatRef, englishScripture } from '../../shared/bible.js';
import { OVERLAY_POSITIONS } from '../../shared/render.js';

const str = (v, max = 200) => String(v ?? '').slice(0, max).trim();
const ML = /[ഀ-ൿ]/;

export function serveRemote(ctx, { goLive, songItems, scriptureList, toggleOverlay, clearOverlays, sendLive }) {
  const api = ctx.api;
  const songSummary = (s) => ({ id: s.id, title: s.title, author: s.author || '', language: s.language, number: s.number || '', first: s.sections?.[0]?.lines?.[0] || '' });
  const findSong = (id) => { const s = ctx.songs.find((x) => x.id === id); if (!s) throw new Error('That song no longer exists'); return s; };
  const overlaySummary = (o) => ({ id: o.id, name: o.name || o.text || o.type, type: o.type, text: o.text || '', sub: o.sub || '', position: o.position || 'lower', on: ctx.live.overlayIds.includes(o.id) });
  const isLive = (source) => ctx.live.program && ctx.live.list?.source && JSON.stringify(ctx.live.list.source) === JSON.stringify(source);

  // The phone shows scripture in English (operators read English). Showing a verse on the screen
  // still uses scriptureList / the normal layout, so the projector keeps Malayalam and English together.
  const enBible = () => ctx.bibleForLang?.('en') || ctx.primaryBible();
  const enVerse = (ref, v, fallbackBible) => enBible().verse(ref.book, ref.chapter, v) || fallbackBible?.verse(ref.book, ref.chapter, v) || ctx.primaryBible().verse(ref.book, ref.chapter, v) || '';
  const scriptureOf = (x) => (x.kind === 'scripture' ? x.content : x.kind === 'slide' ? x.content?.resolved : null);

  // ---- run sheet (set list) helpers
  const sortedServices = async () => (await api.services.list()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const findService = async (id) => {
    let want = str(id, 60);
    if (!want) { try { want = localStorage.getItem('deepam-project') || ''; } catch { /* ignore */ } }
    const services = await sortedServices();
    const svc = services.find((p) => p.id === want) || services[0];
    if (!svc) throw new Error('No service was found');
    return svc;
  };
  const serviceSets = async () => (ctx.verseSets?.length ? ctx.verseSets : await api.verseSets?.list?.().catch(() => []) || []);
  const setlistTitle = (it) => {
    if (it.type === 'song') return ctx.songs.find((s) => s.id === it.songId)?.title || '(missing song)';
    if (it.type === 'scripture') return formatRef(it.ref, 'en');
    if (it.type === 'verseset') return (ctx.verseSets || []).find((s) => s.id === it.setId)?.name || it.name || 'Verse list';
    if (it.type === 'presentation') return it.title || 'Slides';
    if (it.type === 'media') return String(it.name || 'Media').replace(/\.[a-z0-9]+$/i, '');
    return it.text || '';
  };
  const SET_ICONS = { song: '♫', scripture: '✝', presentation: '▤', text: '✎', verseset: '📑', media: '▣' };
  const setlistItem = (it, index, sets) => {
    const type = it.type === 'section' ? 'section' : it.type;
    const base = { index, type, label: setlistTitle(it), icon: type === 'section' ? '' : SET_ICONS[type] || '•', sub: '', playable: true };
    if (type === 'section') return { ...base, label: it.text || '', playable: false };
    if (type === 'song') { const s = ctx.songs.find((x) => x.id === it.songId); return { ...base, sub: s?.sections?.[0]?.lines?.[0] || s?.author || '', playable: !!s }; }
    if (type === 'scripture') { const r = it.ref || {}; return { ...base, sub: enVerse(r, r.verse || 1).slice(0, 110), ref: r }; }
    if (type === 'verseset') { const set = sets.find((s) => s.id === it.setId); return { ...base, sub: set ? `${set.items?.length || 0} verses` : 'Verse list not found', playable: !!set }; }
    if (type === 'media') return { ...base, sub: 'Start media on the computer', playable: false };
    if (type === 'presentation') return { ...base, sub: 'Slides', playable: true };
    return { ...base, sub: '', playable: true };
  };
  const setlistList = async (it) => {
    if (it.type === 'song') { const s = ctx.songs.find((x) => x.id === it.songId); return s ? { ...songItems(s), song: s } : null; }
    if (it.type === 'scripture') return scriptureList(it.ref);
    if (it.type === 'verseset') { const set = (await serviceSets()).find((s) => s.id === it.setId); return set && ctx.verseSetItems ? ctx.verseSetItems(set) : null; }
    if (it.type === 'presentation') { const p = (await api.presentations.list()).find((x) => x.id === it.presId); return p ? ctx.presentationItems(p) : null; }
    if (it.type === 'text') return { items: [{ kind: 'text', content: { body: it.text }, label: String(it.text || '').slice(0, 40), short: it.text }], index: 0, source: { type: 'text' } };
    return null;
  };
  const slideRow = (x) => {
    const sc = scriptureOf(x);
    if (sc) { const en = englishScripture(sc); return { tag: en.ref, text: en.verses.map((v) => `${v.v}. ${v.text}`).join('\n') }; }
    return {
      tag: x.kind === 'song' ? (x.slide?.label || '') : (x.slide?.label || ''),
      text: x.kind === 'song' ? (x.content?.lines || []).join('\n') : (x.content?.body || x.short || x.label || ''),
    };
  };

  const ops = {
    // ---------------------------------------------------------------- songs
    // your songs (VerseVIEW imports included, found by title, words or song number) and the built-in hymns
    'songs.search': async ({ q, limit }) => {
      const text = str(q);
      const n = Math.max(20, Math.min(2000, +limit || 150));
      const songs = searchSongs(ctx.songs, text, ctx.songKeys, n).map(songSummary);
      let hymns = [];
      if (text.length >= 3 && !/^#?\s*\d+$/.test(text) && api.hymns?.search) {
        const have = new Set(ctx.songs.map((x) => (x.title || '').toLowerCase()));
        hymns = (await api.hymns.search(text, 25).catch(() => [])).filter((x) => !have.has((x.title || '').toLowerCase()))
          .map((x) => ({ i: x.i, title: x.title, author: x.author || '', first: x.first || '' }));
      }
      return { songs, total: ctx.songs.length, more: !text && ctx.songs.length > songs.length, hymns };
    },

    // add a built-in hymn to the songs (once) and open it
    'hymns.open': async ({ i }) => {
      if (!Number.isInteger(+i) || +i < 0) throw new Error('That hymn was not found');
      const r = await api.hymns.add(+i);
      await ctx.refreshSongs();
      const song = r.songs?.[0];
      if (!song) throw new Error('That hymn was not found');
      return songSummary(ctx.songs.find((x) => x.id === song.id) || song);
    },

    'songs.get': ({ id }) => {
      const s = findSong(id);
      const list = songItems(s);
      return {
        ...songSummary(s), ccli: s.ccli || '', key: s.key || '',
        lyrics: lyricsToText(s, ctx.settings.uiLang === 'ml' ? 'ml' : 'en'),
        slides: list.items.map((it) => ({ label: it.slide?.label || '', text: (it.content.lines || []).join('\n') })),
        liveIndex: isLive(list.source) ? ctx.live.list.index : -1,
      };
    },

    'songs.save': async ({ id, title, author, lyrics }) => {
      const text = String(lyrics ?? '').slice(0, 30000);
      const f = formatLyrics(text);
      if (!f.sections.length) throw new Error('Type the words of the song first');
      const old = id ? findSong(id) : null;
      const saved = await api.songs.save({
        ...(old || {}),
        title: str(title, 200) || old?.title || guessTitle(f.sections),
        author: str(author, 200),
        sections: f.sections, order: f.order,
        source: old?.source || 'remote',
      });
      await ctx.refreshSongs(); // tells the phones too
      // if this song is on screen, refresh what is showing
      const list = songItems(saved);
      if (isLive(list.source)) { list.index = Math.min(ctx.live.list.index, list.items.length - 1); goLive(list.items[list.index], list); }
      return songSummary(saved);
    },

    'songs.delete': async ({ id }) => {
      const s = findSong(id);
      await api.songs.delete(s.id);
      await ctx.refreshSongs();
      return { deleted: s.title };
    },

    'songs.present': ({ id, index = 0 }) => {
      const list = songItems(findSong(id));
      if (!list.items.length) throw new Error('This song has no words');
      list.index = Math.max(0, Math.min(list.items.length - 1, +index || 0));
      goLive(list.items[list.index], list);
      return { label: list.items[list.index].label };
    },

    // ---------------------------------------------------------------- run sheet (set list)
    'setlist.get': async ({ id } = {}) => {
      const services = await sortedServices();
      let want = str(id, 60);
      if (!want) { try { want = localStorage.getItem('deepam-project') || ''; } catch { /* ignore */ } }
      const svc = services.find((p) => p.id === want) || services[0] || null;
      const sets = await serviceSets();
      return {
        id: svc?.id || '', title: svc?.title || '', date: svc?.date || '',
        services: services.map((p) => ({ id: p.id, title: p.title, date: p.date || '' })),
        items: (svc?.items || []).map((it, index) => setlistItem(it, index, sets)),
      };
    },

    // show an item from the run sheet (first slide, or a chosen slide of it)
    'setlist.present': async ({ id, index, slide = 0 }) => {
      const svc = await findService(id);
      const it = svc.items[+index];
      if (!it) throw new Error('That item was not found');
      const list = await setlistList(it);
      if (!list || !list.items.length) throw new Error(it.type === 'media' || it.type === 'section' ? 'Start this item on the computer' : 'That item has nothing to show');
      const k = Math.max(0, Math.min(list.items.length - 1, +slide || 0));
      const item = list.items[k];
      goLive(item, list);
      // English label for the phone message (scripture, verse slides and text in verse lists)
      const sc = scriptureOf(item);
      const enRef = sc ? englishScripture(sc).ref : '';
      const label = enRef ? (it.type === 'presentation' ? `${it.title || 'Slides'} – ${enRef}` : enRef) : item.label;
      return { title: setlistTitle(it), label, index: k, slides: list.items.map(slideRow) };
    },

    // ---------------------------------------------------------------- Bible
    // the verses of one chapter in English, so the phone can show several verses together
    'bible.chapter': ({ book, chapter }) => {
      const b = enBible(), p = ctx.primaryBible();
      const bk = +book, ch = +chapter || 1;
      const n = b.verseCount(bk, ch) || p.verseCount(bk, ch);
      if (!n) throw new Error('That chapter was not found');
      const verses = [];
      for (let v = 1; v <= n; v++) verses.push({ v, text: enVerse({ book: bk, chapter: ch }, v, p) });
      return { book: bk, chapter: ch, chapters: b.chapterCount(bk) || p.chapterCount(bk), ref: formatRef({ book: bk, chapter: ch }, 'en'), verses };
    },

    'bible.search': ({ q }) => {
      const text = str(q, 300);
      if (!text) return [];
      const bible = ctx.primaryBible();
      const out = [];
      const seen = new Set();
      // English labels and English verse text, whatever language the main Bible is in
      const add = (ref, b) => {
        const key = `${ref.book}.${ref.chapter}.${ref.verse || ''}.${ref.verseEnd || ''}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({ ref, label: formatRef(ref, 'en'), text: enVerse(ref, ref.verse || 1, b).slice(0, 160) });
      };
      for (const r of findReferences(text, { bible }).slice(0, 5)) add({ book: r.book, chapter: r.chapter, verse: r.verse || null, verseEnd: r.verseEnd || null }, bible);
      // words from a verse
      const idx = ctx.verseIndex(ML.test(text) ? 'ml' : 'en');
      const b = ctx.bibleForLang(ML.test(text) ? 'ml' : 'en') || bible;
      if (idx && text.split(/\s+/).length >= 2) for (const r of idx.search(text, 10, 1)) add({ book: r.book, chapter: r.chapter, verse: r.verse, verseEnd: null }, b);
      return out.slice(0, 15);
    },

    // ref may carry a range (John 3:16-17) so several verses show on one slide
    'bible.present': ({ ref }) => {
      const p = ctx.primaryBible();
      const r = { book: +ref?.book, chapter: +ref?.chapter || 1, verse: ref?.verse ? +ref.verse : null, verseEnd: ref?.verseEnd ? +ref.verseEnd : null };
      const count = p.verseCount(r.book, r.chapter);
      if (!count) throw new Error('That passage was not found');
      if (r.verse && r.verse > count) r.verse = count;
      if (r.verseEnd && (!r.verse || r.verseEnd <= r.verse)) r.verseEnd = null;
      if (r.verseEnd) r.verseEnd = Math.min(r.verseEnd, count);
      const list = scriptureList(r);
      goLive(list.items[list.index || 0], list);
      // the phone gets an English label for its message; the screen itself keeps both languages
      return { label: formatRef(list.items[list.index || 0].ref || r, 'en'), native: list.items[list.index || 0].label, verses: list.items[0]?.content?.verses?.length || 0, slides: list.items.length };
    },

    // ---------------------------------------------------------------- overlays
    'overlays.list': () => ({ overlays: ctx.overlays.map(overlaySummary), positions: OVERLAY_POSITIONS }),

    'overlays.toggle': ({ id, on }) => {
      if (!ctx.overlays.some((o) => o.id === id)) throw new Error('That overlay no longer exists');
      toggleOverlay(id, on == null ? undefined : !!on);
      return overlaySummary(ctx.overlays.find((o) => o.id === id));
    },

    'overlays.clear': () => { clearOverlays(); return true; },

    'overlays.save': async ({ id, type, name, text, sub, position, show }) => {
      const old = id ? ctx.overlays.find((o) => o.id === id) : null;
      if (id && !old) throw new Error('That overlay no longer exists');
      const t = ['text', 'ticker', 'clock'].includes(type) ? type : old?.type || 'text';
      if (old && !['text', 'ticker', 'clock'].includes(old.type)) throw new Error('Edit this kind of overlay on the computer');
      if (t !== 'clock' && !str(text, 500)) throw new Error('Type the text first');
      const o = {
        ...(old || { color: '#ffffff', bg: t === 'clock' ? 'transparent' : 'rgba(8,12,28,0.85)', size: t === 'clock' ? 48 : undefined }),
        id: old?.id || `ov_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        type: t, name: str(name, 80) || str(text, 40) || t,
        text: str(text, 500), sub: str(sub, 200),
        position: OVERLAY_POSITIONS[position] ? position : old?.position || (t === 'ticker' ? 'top' : t === 'clock' ? 'tr' : 'lower'),
      };
      await api.overlays.save(o);
      await ctx.refreshOverlays();
      if (show) toggleOverlay(o.id, true); else sendLive();
      return overlaySummary(o);
    },

    'overlays.delete': async ({ id }) => {
      if (!ctx.overlays.some((o) => o.id === id)) throw new Error('That overlay no longer exists');
      toggleOverlay(id, false);
      await api.overlays.delete(id);
      await ctx.refreshOverlays();
      sendLive();
      return true;
    },
  };

  api.remoteApi.serve(async (op, args) => {
    const fn = ops[op];
    if (!fn) throw new Error(`Unknown request ${op}`);
    return fn(args && typeof args === 'object' ? args : {});
  });
  // keep every phone in step when something changes on the computer
  ctx.on('overlays', () => api.remoteApi.changed('overlays'));
  ctx.on('songs', () => api.remoteApi.changed('songs'));
  return ops;
}
