// Service plan: the order of worship (songs, readings, slides, announcements) for a date.
import { uid } from '../../../shared/songs.js';
import { findReferences, formatRef } from '../../../shared/bible.js';
import { ico } from '../icons.js';

export const id = 'service';
export const icon = '🗓';

let ctx, h, t;
let plan = null, plans = [];

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const left = h('div', { class: 'list scroll' });
  const body = h('div', { class: 'scroll' });
  el.append(
    h('div', { class: 'view-head' }, h('h2', {}, t('service')), h('span', { class: 'sp' }), h('button', { onclick: () => open({ id: uid('svc'), title: `Sunday service`, date: new Date().toISOString().slice(0, 10), items: [] }) }, '+ New service')),
    h('div', { class: 'view-body' }, h('div', { class: 'pane', style: { width: '240px', flex: 'none' } }, left), h('div', { class: 'pane', style: { flex: '1' } }, body)),
  );

  async function load() {
    plans = (await ctx.api.services.list()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    left.innerHTML = '';
    if (!plans.length) left.append(h('div', { class: 'empty' }, 'No services planned.'));
    for (const p of plans) left.append(h('div', { class: 'it' + (plan?.id === p.id ? ' sel' : ''), onclick: () => open(p) }, h('div', { class: 'grow' }, h('div', { class: 't1 ml' }, p.title), h('div', { class: 't2' }, `${p.date} · ${p.items.length} items`))));
  }
  async function save() { plan = await ctx.api.services.save(plan); load(); }
  function open(p) { plan = JSON.parse(JSON.stringify(p)); draw(); load(); }

  function itemLabel(it) {
    if (it.type === 'song') return ctx.songs.find((s) => s.id === it.songId)?.title || '(missing song)';
    if (it.type === 'scripture') return formatRef(it.ref, ctx.primaryBible().lang);
    if (it.type === 'presentation') return it.title || 'Slides';
    return it.text || '';
  }
  async function activate(it, live = false) {
    let l = null;
    if (it.type === 'song') { const s = ctx.songs.find((x) => x.id === it.songId); if (s) l = ctx.songItems(s); }
    else if (it.type === 'scripture') l = ctx.scriptureList(it.ref);
    else if (it.type === 'presentation') { const p = (await ctx.api.presentations.list()).find((x) => x.id === it.presId); if (p) l = ctx.presentationItems(p); }
    else l = { items: [{ kind: 'text', content: { body: it.text }, label: it.text.slice(0, 40), short: it.text }], index: 0, source: { type: 'text' } };
    if (!l || !l.items.length) { ctx.toast('Item not found', true); return; }
    const first = l.items[l.index || 0];
    if (live) ctx.goLive(first, l); else ctx.setPreview(first, l);
  }

  function draw() {
    body.innerHTML = '';
    if (!plan) { body.append(h('div', { class: 'empty' }, 'Plan the order of service ahead of time, then click through it on Sunday.')); return; }
    const title = h('input', { type: 'text', class: 'ml', value: plan.title, oninput: () => { plan.title = title.value; save(); } });
    const date = h('input', { type: 'text', value: plan.date, style: { width: '130px' }, oninput: () => { plan.date = date.value; save(); } });
    // adders
    const songSel = h('select', {}, h('option', { value: '' }, '+ Song…'), ...ctx.songs.slice().sort((a, b) => a.title.localeCompare(b.title)).map((s) => h('option', { value: s.id }, s.title)));
    songSel.onchange = () => { if (songSel.value) { plan.items.push({ id: uid('i'), type: 'song', songId: songSel.value }); save(); draw(); } };
    const ref = h('input', { type: 'text', class: 'ml', placeholder: '+ Reading (John 3:16-21 / യോഹന്നാൻ 3:16) ⏎', style: { width: '260px' } });
    ref.onkeydown = (e) => { if (e.key !== 'Enter') return; e.stopPropagation(); const r = findReferences(ref.value, { bible: ctx.primaryBible() })[0]; if (!r) { ctx.toast('Reference not recognised', true); return; } plan.items.push({ id: uid('i'), type: 'scripture', ref: { book: r.book, chapter: r.chapter, verse: r.verse, verseEnd: r.verseEnd } }); save(); draw(); };
    const presSel = h('select', {}, h('option', { value: '' }, '+ Slides…'));
    ctx.api.presentations.list().then((ps) => ps.forEach((p) => presSel.append(h('option', { value: p.id }, p.title))));
    presSel.onchange = () => { const o = presSel.selectedOptions[0]; if (presSel.value) { plan.items.push({ id: uid('i'), type: 'presentation', presId: presSel.value, title: o.textContent }); save(); draw(); } };
    const note = h('input', { type: 'text', class: 'ml', placeholder: '+ Announcement / text ⏎', style: { width: '220px' } });
    note.onkeydown = (e) => { if (e.key !== 'Enter' || !note.value.trim()) return; e.stopPropagation(); plan.items.push({ id: uid('i'), type: 'text', text: note.value.trim() }); save(); draw(); };

    body.append(h('div', { class: 'pad' },
      h('div', { class: 'row' }, h('div', { class: 'grow' }, title), date, h('button', { class: 'danger', onclick: async () => { if (confirm('Delete this service plan?')) { await ctx.api.services.delete(plan.id); plan = null; draw(); load(); } } }, t('delete'))),
      h('div', { class: 'row wrap', style: { marginTop: '10px' } }, songSel, ref, presSel, note)));
    const list = h('div', { class: 'list' });
    const icons = { song: 'songs', scripture: 'bible', presentation: 'slides', text: 'edit' };
    plan.items.forEach((it, i) => {
      list.append(h('div', { class: 'it', onclick: () => activate(it), ondblclick: () => activate(it, true) },
        h('span', { class: 'dim', style: { width: '20px' } }, i + 1), h('span', { class: 'ic', html: ico(icons[it.type] || 'dot') }), h('div', { class: 'grow t1 ml' }, itemLabel(it)),
        h('button', { class: 'small primary', title: 'Show', 'aria-label': 'Show', onclick: (e) => { e.stopPropagation(); activate(it, true); } }, I('play')),
        h('button', { class: 'small ghost', title: 'Move up', 'aria-label': 'Move up', onclick: (e) => { e.stopPropagation(); if (i > 0) { [plan.items[i - 1], plan.items[i]] = [plan.items[i], plan.items[i - 1]]; save(); draw(); } } }, I('up')),
        h('button', { class: 'small ghost', title: 'Move down', 'aria-label': 'Move down', onclick: (e) => { e.stopPropagation(); if (i < plan.items.length - 1) { [plan.items[i + 1], plan.items[i]] = [plan.items[i], plan.items[i + 1]]; save(); draw(); } } }, I('down')),
        h('button', { class: 'small ghost', title: 'Remove', 'aria-label': 'Remove', onclick: (e) => { e.stopPropagation(); plan.items.splice(i, 1); save(); draw(); } }, I('x'))));
    });
    if (!plan.items.length) list.append(h('div', { class: 'empty' }, 'Add songs, readings, slides and announcements above.'));
    body.append(list);
  }
  load().then(() => { if (plans[0]) open(plans[0]); else draw(); });
}
export function unmount() {}
export function onShow() {}
