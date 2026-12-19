// Verse list screens: the quick picker (Simple mode and anywhere) and "add this verse to a list".
// Set lists are saved through api.verseSets (they sync with the other computer too).
import { findReferences, formatRef } from '../../shared/bible.js';
import { hasMalayalam } from '../../shared/malayalam.js';
import { newVerseSet, addVerse, removeVerse, moveVerse, cleanRef } from '../../shared/versesets.js';

let ctx, h;

async function loadSets() {
  ctx.verseSets = (await ctx.api.verseSets.list().catch(() => [])).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  return ctx.verseSets;
}
async function saveSet(set) {
  const saved = await ctx.api.verseSets.save({ ...set, updated: Date.now() });
  await loadSets();
  ctx.emit('verseSets', ctx.verseSets);
  return saved;
}
async function deleteSet(id) {
  await ctx.api.verseSets.delete(id);
  await loadSets();
  ctx.emit('verseSets', ctx.verseSets);
}

/** Put a verse list on the screen, starting at item `index`. Previous / Next then move through it. */
export function playVerseSet(c, set, index = 0) {
  const list = c.verseSetItems(set);
  if (!list.items.length) { c.toast('This verse list is empty. Add a verse first.', true); return null; }
  list.index = Math.max(0, Math.min(list.items.length - 1, index));
  c.goLive(list.items[list.index], list);
  return list;
}

function refLabel(ref) {
  const c = cleanRef(ref);
  if (!c) return '';
  try { return formatRef(c, ctx.primaryBible().lang); } catch { return ''; }
}
function refPreview(ref) {
  const c = cleanRef(ref);
  if (!c) return '';
  try {
    const b = ctx.primaryBible();
    return (b.verse(c.book, c.chapter, c.verse || 1) || '').slice(0, 120);
  } catch { return ''; }
}
function refFromInput(text) {
  const r = findReferences(String(text || '').trim(), { bible: ctx.primaryBible() })[0];
  if (!r) return null;
  const c = cleanRef({ book: r.book, chapter: r.chapter, verse: r.verse || null, verseEnd: r.verseEnd || null });
  return c ? { ref: c, key: formatRef(c, ctx.primaryBible().lang) } : null;
}

/** The quick verse list picker: choose a list, then click a verse to show it; Prev / Next walk the list. */
async function openVerseSetsDialog() {
  const body = h('div', {});
  const sets = await loadSets();
  let cur = sets[0] || null;
  const close = ctx.modal({ title: '📑 Verse list — verses for the sermon', body, buttons: [h('span', { class: 'sp' }), h('button', { onclick: () => close() }, 'Close')] });
  const draw = () => {
    body.innerHTML = '';
    body.append(h('p', { class: 'muted', style: { margin: '0 0 8px' } }, 'Pick a list, then click a verse to put it on the screen. After that, Previous and Next move through the list in order.'));
    const sel = h('select', { class: 'ml', onchange: () => { cur = sets.find((s) => s.id === sel.value) || null; draw(); } },
      ...sets.map((s) => h('option', { value: s.id, selected: cur && s.id === cur.id }, `${s.name} (${s.items?.length || 0})`)));
    const newName = h('input', { type: 'text', class: 'ml', placeholder: 'New list name, e.g. Sunday sermon', style: { flex: '1 1 160px' } });
    const addNew = async () => {
      const name = newName.value.trim();
      if (!name) { newName.focus(); return; }
      cur = await saveSet(newVerseSet({ name }));
      sets.splice(0, sets.length, ...ctx.verseSets);
      draw();
      ctx.toast(`List “${cur.name}” made. Add verses below.`);
    };
    newName.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); addNew(); } });
    body.append(h('div', { class: 'row wrap', style: { gap: '6px', marginBottom: '8px' } },
      sets.length ? sel : null, newName, h('button', { class: 'small', onclick: addNew }, '＋ New list')));
    if (!cur) { body.append(h('div', { class: 'empty' }, 'No verse lists yet. Type a name above and press “＋ New list”, then add the verses you will read in the sermon.')); return; }

    const input = h('input', { type: 'search', class: 'ml', placeholder: 'Add verse: John 3:16 · യോഹന്നാൻ 3:16 · Ps 23:1-4 · type words too ⏎', autocomplete: 'off' });
    const addRef = async (ref) => {
      const key = refLabel(ref);
      const before = cur.items?.length || 0;
      cur = await saveSet(addVerse(cur, ref));
      sets.splice(0, sets.length, ...ctx.verseSets);
      draw();
      ctx.toast((cur.items?.length || 0) > before ? `Added ${key || 'verse'}` : `${key || 'That verse'} is already in the list`);
    };
    input.addEventListener('keydown', async (e) => {
      e.stopPropagation();
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      const hit = refFromInput(q);
      if (hit) { await addRef(hit.ref); return; }
      // words from a verse: show the best matches to add
      const lang = hasMalayalam(q) ? 'ml' : 'en';
      const idx = ctx.verseIndex(lang);
      const bib = ctx.bibleForLang(lang);
      const res = idx ? idx.search(q, 5, 1) : [];
      if (!res.length) { ctx.toast('Reference not recognised. Try John 3:16 or യോഹന്നാൻ 3:16.', true); return; }
      const pick = ctx.modal({ title: `Add a verse with “${q}”`, body: h('div', {}, ...res.map((r) => {
        const ref = { book: r.book, chapter: r.chapter, verse: r.verse };
        return h('div', { class: 'row', style: { margin: '6px 0', gap: '10px' } },
          h('span', { class: 'grow' }, h('b', {}, formatRef(ref, bib.lang)), h('div', { class: 'muted ml' }, (bib.verse(ref.book, ref.chapter, ref.verse) || '').slice(0, 110))),
          h('button', { class: 'primary small', onclick: async () => { pick(); await addRef(ref); } }, 'Add'));
      })) });
    });
    body.append(input);
    if (!(cur.items || []).length) { body.append(h('div', { class: 'empty' }, 'This list is empty. Type a reference above and press Enter.')); return; }
    body.append(h('div', { class: 'row', style: { margin: '10px 0 4px' } },
      h('button', { class: 'primary', onclick: () => { playVerseSet(ctx, cur, 0); close(); } }, '▶ Show from the first verse'),
      h('span', { class: 'dim small' }, `${cur.items.length} verse${cur.items.length === 1 ? '' : 's'} · Prev / Next move through them`)));
    const rows = h('div', { style: { maxHeight: '46vh', overflow: 'auto' } });
    cur.items.forEach((it, i) => {
      rows.append(h('div', { class: 'row vs-row', style: { gap: '8px' } },
        h('span', { class: 'dim', style: { width: '20px', textAlign: 'right' } }, i + 1),
        h('div', { class: 'grow vs-pick', title: 'Show this verse (then use Next for the rest)', onclick: () => { playVerseSet(ctx, cur, i); close(); } },
          h('b', { class: 'ml' }, refLabel(it.ref)), h('div', { class: 'muted small ml' }, refPreview(it.ref))),
        h('button', { class: 'small ghost', title: 'Move up', onclick: async () => { cur = await saveSet(moveVerse(cur, it.id, -1)); sets.splice(0, sets.length, ...ctx.verseSets); draw(); } }, '↑'),
        h('button', { class: 'small ghost', title: 'Move down', onclick: async () => { cur = await saveSet(moveVerse(cur, it.id, 1)); sets.splice(0, sets.length, ...ctx.verseSets); draw(); } }, '↓'),
        h('button', { class: 'small ghost', title: 'Remove from list', onclick: async () => { cur = await saveSet(removeVerse(cur, it.id)); sets.splice(0, sets.length, ...ctx.verseSets); draw(); } }, '✕'),
        h('button', { class: 'small primary', onclick: () => { playVerseSet(ctx, cur, i); close(); } }, 'Show')));
    });
    body.append(rows);
  };
  draw();
}

/** Add one verse to a verse list (or a new list). Used from the Bible page. */
async function chooseVerseSet(ref) {
  const c = cleanRef(ref);
  if (!c) { ctx.toast('Choose a verse first', true); return; }
  const label = refLabel(c);
  const sets = await loadSets();
  const body = h('div', {});
  const close = ctx.modal({ title: `📑 Add ${label} to a verse list`, body, buttons: [h('span', { class: 'sp' }), h('button', { onclick: () => close() }, 'Close')] });
  for (const s of sets) {
    body.append(h('div', { class: 'row', style: { margin: '6px 0', gap: '10px' } },
      h('span', { class: 'grow' }, h('b', { class: 'ml' }, s.name), h('span', { class: 'muted' }, ` · ${s.items?.length || 0} verses`)),
      h('button', { class: 'small primary', onclick: async () => {
        const before = s.items?.length || 0;
        await saveSet(addVerse(s, c));
        close();
        ctx.toast((s.items?.length || 0) > before ? `Added ${label} to “${s.name}”` : `${label} is already in “${s.name}”`);
      } }, 'Add')));
  }
  const nameIn = h('input', { type: 'text', class: 'ml', placeholder: 'New list name, e.g. Sunday sermon', style: { flex: '1' } });
  const make = async () => {
    const name = nameIn.value.trim();
    if (!name) { nameIn.focus(); return; }
    const s = await saveSet(newVerseSet({ name, refs: [c] }));
    close();
    ctx.toast(`Added ${label} to new list “${s.name}”`);
  };
  nameIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); make(); } });
  body.append(h('div', { class: 'row', style: { marginTop: '10px', gap: '6px' } }, nameIn, h('button', { onclick: make }, '＋ New list with this verse')));
  if (!sets.length) body.prepend(h('div', { class: 'muted', style: { marginBottom: '6px' } }, 'No verse lists yet. Make one below.'));
}

export function initVerseSetUI(c) {
  ctx = c; h = c.h;
  ctx.verseSets = [];
  ctx.refreshVerseSets = loadSets;
  ctx.saveVerseSet = saveSet;
  ctx.deleteVerseSet = deleteSet;
  ctx.verseSetsDialog = openVerseSetsDialog;
  ctx.chooseVerseSet = chooseVerseSet;
  if (ctx.api?.verseSets?.onChange) { /* lists refresh when the screen redraws */ }
}
