// Bible: browse by book/chapter in Malayalam and English side by side, search words, show any verse.
import { BOOKS, findReferences, formatRef } from '../../../shared/bible.js';
import { mozhi, hasMalayalam } from '../../../shared/malayalam.js';
import { debounce } from './util.js';
import { ico } from '../icons.js';

export const id = 'bible';
export const icon = '📖';

let ctx, h, t;
let book = 42, chapter = 3, selVerse = 0, selEnd = 0; // selEnd > 0: a range of verses (Shift-click)

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const s = ctx.settings;
  const prim = h('select', { style: { width: '200px' } });
  const sec = h('select', { style: { width: '200px' } });
  const shortName = (b) => (b.id === 'MAL1910' ? 'മലയാളം (1910)' : b.id === 'KJV' ? 'English (KJV)' : b.name);
  let rmBtn = null;
  const fillVersions = () => {
    const list = ctx.bibleInfo?.length ? ctx.bibleInfo : [{ id: 'MAL1910', name: 'മലയാളം (1910)' }, { id: 'KJV', name: 'English (KJV)' }];
    prim.innerHTML = ''; sec.innerHTML = '';
    for (const b of list) prim.append(h('option', { value: b.id }, shortName(b)));
    sec.append(h('option', { value: '' }, 'No second version'));
    for (const b of list) sec.append(h('option', { value: b.id }, shortName(b)));
    prim.value = ctx.settings.primaryBible; sec.value = ctx.settings.secondaryBible || '';
    if (rmBtn) rmBtn.hidden = !list.some((b) => b.custom || !['MAL1910', 'KJV'].includes(b.id));
  };
  const vsBtn = h('button', { title: 'Add the chosen verse (or the open chapter) to a verse list for the sermon' }, I('verseList'), 'Verse list');
  vsBtn.onclick = () => {
    const lo = Math.min(selVerse, selEnd || selVerse), hi = Math.max(selVerse, selEnd || selVerse);
    const ref = selVerse ? { book, chapter, verse: lo, ...(hi > lo ? { verseEnd: hi } : {}) } : { book, chapter };
    ctx.chooseVerseSet?.(ref);
  };
  fillVersions();
  const impBtn = h('button', { title: 'Import another Bible version (JSON, Zefania XML, OSIS XML, or a text/CSV/TSV table)' }, I('download'), 'Import Bible');
  impBtn.onclick = async () => {
    try {
      const r = await ctx.importBible();
      if (r) { fillVersions(); drawBooks(); drawChapter(); ctx.toast(`Added “${r.name}” — choose it in the version menu`); }
    } catch (e) { ctx.toast(String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); }
  };
  rmBtn = h('button', { title: 'Remove an imported Bible version' }, I('trash'), 'Remove imported');
  rmBtn.onclick = () => {
    const custom = (ctx.bibleInfo || []).filter((b) => b.custom || !['MAL1910', 'KJV'].includes(b.id));
    const langName = (code) => ({ ml: 'Malayalam', en: 'English', ta: 'Tamil', hi: 'Hindi' }[code] || String(code || '').toUpperCase() || 'Other');
    const body = h('div', {});
    const close = ctx.modal({ title: 'Remove an imported Bible version', body, buttons: [h('span', { class: 'sp' }), h('button', { onclick: () => close() }, 'Close')] });
    if (!custom.length) { body.append(h('div', { class: 'empty' }, 'No imported Bible versions. The built-in Malayalam (1910) and English (KJV) Bibles always stay.')); return; }
    for (const b of custom) {
      body.append(h('div', { class: 'row', style: { margin: '6px 0', gap: '10px' } },
        h('span', { class: 'grow ml' }, h('b', {}, b.name), h('span', { class: 'muted', style: { fontSize: '12px' } }, ` · ${langName(b.lang)}${b.verses ? ` · ${b.verses.toLocaleString()} verses` : ''}`)),
        h('button', { class: 'small danger', onclick: async () => {
          if (!confirm(`Remove “${b.name}”? The built-in Bibles are not touched.`)) return;
          try {
            await ctx.deleteBible(b.id);
            fillVersions(); drawBooks(); drawChapter();
            close();
            ctx.toast(`Removed “${b.name}”`);
          } catch (e) { ctx.toast(String(e?.message || e), true); }
        } }, 'Remove')));
    }
  };
  fillVersions();
  const par = h('input', { type: 'checkbox', checked: s.showParallel });
  const saveVersions = async () => { await ctx.api.settings.set({ primaryBible: prim.value, secondaryBible: sec.value, showParallel: par.checked }); await ctx.reloadSettings(); drawBooks(); drawChapter(); };
  prim.onchange = sec.onchange = par.onchange = saveVersions;

  const search = h('input', { type: 'search', class: 'ml', placeholder: 'Reference or words: John 3:16 · സ്നേഹം · love one another · (Ctrl+Space converts Manglish)' });
  const books = h('div', { class: 'list scroll' });
  const chapters = h('div', { class: 'chips pad' });
  const verses = h('div', { class: 'verse-list scroll' });
  const results = h('div', { class: 'scroll', style: { display: 'none' } });

  el.append(
    h('div', { class: 'view-head' }, h('h2', {}, t('bible')), h('div', { class: 'grow' }, search), prim, sec, h('label', { class: 'inline' }, par, 'Show both'), vsBtn, impBtn, rmBtn),
    h('div', { class: 'view-body' },
      h('div', { class: 'pane', style: { width: '210px', flex: 'none' } }, books),
      h('div', { class: 'pane', style: { flex: '1' } }, chapters, verses, results)),
  );

  function drawBooks() {
    books.innerHTML = '';
    const ml = ctx.primaryBible().lang === 'ml';
    BOOKS.forEach((b, i) => {
      if (i === 39) books.append(h('div', { class: 'pane-head muted', style: { minHeight: '26px', fontSize: '11px' } }, 'NEW TESTAMENT'));
      if (i === 0) books.append(h('div', { class: 'pane-head muted', style: { minHeight: '26px', fontSize: '11px' } }, 'OLD TESTAMENT'));
      books.append(h('div', { class: 'it' + (i === book ? ' sel' : ''), onclick: () => { book = i; chapter = 1; selVerse = 0; selEnd = 0; drawBooks(); drawChapter(); } },
        h('div', { class: 'grow' }, h('div', { class: 't1 ml' }, ml ? b.ml : b.en), h('div', { class: 't2 ml' }, ml ? b.en : b.ml))));
    });
    books.querySelector('.sel')?.scrollIntoView({ block: 'center' });
  }

  function listFor(v) {
    return ctx.scriptureList({ book, chapter, verse: v });
  }
  // A range of verses (for example 16 and 17) becomes one slide when it is short enough.
  function rangeFor(a, b) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    return ctx.scriptureList({ book, chapter, verse: lo, verseEnd: hi > lo ? hi : null });
  }
  function showSel(live) {
    if (!selVerse) return;
    const l = rangeFor(selVerse, selEnd || selVerse);
    if (live) ctx.goLive(l.items[l.index], l); else ctx.setPreview(l.items[l.index], l);
  }

  function drawChapter() {
    results.style.display = 'none'; verses.style.display = ''; chapters.style.display = '';
    const p = ctx.primaryBible(), s2 = ctx.secondaryBible();
    chapters.innerHTML = '';
    for (let c2 = 1; c2 <= p.chapterCount(book); c2++) chapters.append(h('button', { class: c2 === chapter ? 'on' : '', onclick: () => { chapter = c2; selVerse = 0; selEnd = 0; drawChapter(); } }, c2));
    verses.innerHTML = '';
    const n = p.verseCount(book, chapter);
    verses.append(h('div', { class: 'pane-head' }, h('h2', { class: 'ml' }, formatRef({ book, chapter }, p.lang)), h('span', { class: 'sp' }),
      h('span', { class: 'muted', style: { fontSize: '12px' } }, 'Click: preview · Shift-click: pick a range (e.g. 16–17) · Double-click or Enter: show'),
      h('button', { class: 'small primary', title: 'Show the selected verse, or the selected range, on the projector', onclick: () => showSel(true) }, I('play'), 'Show')));
    for (let v = 1; v <= n; v++) {
      const tp = p.verse(book, chapter, v) || (s2 ? s2.verse(book, chapter, v) : '');
      const ts = s2 && ctx.settings.showParallel ? s2.verse(book, chapter, v) : '';
      verses.append(h('div', { class: 'v' + (v === selVerse ? ' sel' : ''), onclick: (e) => {
        if (e.shiftKey && selVerse) { selEnd = v; showSel(false); }
        else { selVerse = v; selEnd = 0; const l = listFor(v); ctx.setPreview(l.items[l.index], l); }
        mark();
      }, ondblclick: () => { selEnd = 0; showSel(true); } },
        h('span', { class: 'n' }, v), h('span', {}, tp, ts ? h('span', { class: 'p' }, ts) : null)));
    }
  }
  function mark() {
    const lo = selEnd ? Math.min(selVerse, selEnd) : selVerse, hi = selEnd ? Math.max(selVerse, selEnd) : selVerse;
    verses.querySelectorAll('.v').forEach((el2, i) => el2.classList.toggle('sel', i + 1 >= lo && i + 1 <= hi));
  }

  const runSearch = debounce(() => {
    const q = search.value.trim();
    if (!q) { drawChapter(); return; }
    const ref = findReferences(q, { bible: ctx.primaryBible() })[0];
    if (ref) { book = ref.book; chapter = ref.chapter; selVerse = ref.verse || 0; drawBooks(); drawChapter(); verses.querySelector('.v.sel')?.scrollIntoView({ block: 'center' }); return; }
    const lang = hasMalayalam(q) ? 'ml' : 'en';
    const idx = ctx.verseIndex(lang);
    if (!idx) return;
    const bib = ctx.bibleForLang(lang);
    const res = idx.search(q, 40, 1);
    verses.style.display = 'none'; chapters.style.display = 'none'; results.style.display = '';
    results.innerHTML = '';
    results.append(h('div', { class: 'pane-head' }, h('h2', {}, `${res.length} matches`)));
    for (const r of res) {
      results.append(h('div', { class: 'verse-list' }, h('div', { class: 'v', onclick: () => { const l = ctx.scriptureList(r); ctx.setPreview(l.items[l.index], l); }, ondblclick: () => { const l = ctx.scriptureList(r); ctx.goLive(l.items[l.index], l); } },
        h('span', { class: 'n', style: { minWidth: '120px', textAlign: 'left', color: '#ffcf6b' } }, formatRef(r, bib.lang)), h('span', {}, bib.verse(r.book, r.chapter, r.verse)))));
    }
  }, 250);
  search.addEventListener('input', runSearch);
  search.addEventListener('keydown', (e) => {
    if (e.key === ' ' && e.ctrlKey) { e.preventDefault(); search.value = mozhi(search.value); runSearch(); }
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const r = findReferences(search.value, { bible: ctx.primaryBible() })[0]; if (r) { const l = ctx.scriptureList(r); ctx.goLive(l.items[l.index], l); } }
  });
  verses.tabIndex = 0;
  verses.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && selVerse) { e.stopPropagation(); showSel(true); }
  });
  drawBooks();
  drawChapter();
}
export function unmount() {}
export function onShow() {}
