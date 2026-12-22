// Lexicon: Strong's Greek & Hebrew dictionary. Search by English word, transliteration or Strong's number.
import { debounce } from './util.js';
import { ico } from '../icons.js';

export const id = 'lexicon';
export const icon = 'α';

let ctx, h, t, offs = [];

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const q = h('input', { type: 'search', placeholder: 'love · agape · G26 · shalom · H7965 · grace' });
  const res = h('div', { class: 'list scroll' });
  const detail = h('div', { class: 'scroll pad' });
  el.append(
    h('div', { class: 'view-head' }, h('h2', {}, t('lexicon')), h('div', { class: 'grow' }, q), h('span', { class: 'muted', style: { fontSize: '12px' } }, "Strong's Concordance · 14,000+ Greek & Hebrew words")),
    h('div', { class: 'view-body' }, h('div', { class: 'pane', style: { width: '330px', flex: 'none' } }, res), h('div', { class: 'pane', style: { flex: '1' } }, detail)),
  );
  const run = debounce(() => {
    if (!ctx.lexicon) { res.innerHTML = '<div class="empty">Loading lexicon…</div>'; return; }
    const out = ctx.lexicon.search(q.value, 60);
    res.innerHTML = '';
    if (!q.value.trim()) res.append(h('div', { class: 'empty' }, 'Search for a word. While listening, phrases like “the Greek word agape” or “ഗ്രീക്കിൽ അഗാപ്പെ” are detected automatically.'));
    for (const e of out) res.append(h('div', { class: 'it', onclick: () => showEntry(e), ondblclick: () => ctx.goLive(item(e), null) },
      h('div', { class: 'grow' }, h('div', { class: 't1' }, `${e.l}  ·  ${e.t}`), h('div', { class: 't2' }, e.d)), h('span', { class: 'badge' }, e.id)));
  }, 150);
  const item = (e) => ({ kind: 'lexicon', content: e, label: `${e.l} (${e.id})`, short: e.d });
  function showEntry(e) {
    ctx.setPreview(item(e), null);
    detail.innerHTML = '';
    const deriv = (e.r || '').replace(/([GH]\d+)/g, '<a data-id="$1" style="color:var(--accent-soft);cursor:pointer">$1</a>');
    detail.append(h('div', { class: 'card lex-entry' },
      h('div', { class: 'row' }, h('span', { class: 'lemma' }, e.l), h('span', { class: 'badge' }, e.lang === 'greek' ? 'Greek' : 'Hebrew'), h('span', { class: 'badge' }, e.id)),
      h('div', { style: { fontSize: '18px', color: 'var(--accent-soft)', margin: '6px 0' } }, e.t, e.p ? h('span', { class: 'muted' }, `  ·  ${e.p}`) : null),
      h('h3', {}, 'Definition'), h('div', {}, e.d),
      e.k ? [h('h3', {}, 'KJV translates it as'), h('div', {}, e.k)] : null,
      e.r ? [h('h3', {}, 'Derivation'), h('div', { html: deriv, onclick: (ev) => { const id2 = ev.target.dataset?.id; if (id2) { const x = ctx.lexicon.get(id2); if (x) showEntry(x); } } })] : null,
      h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'primary', onclick: () => ctx.goLive(item(e), null) }, I('play'), 'Show on screen'))));
  }
  q.addEventListener('input', run);
  offs = [ctx.on('lexicon', run)];
  run();
}
export function unmount() { offs.forEach((f) => f()); offs = []; }
export function onShow() {}
