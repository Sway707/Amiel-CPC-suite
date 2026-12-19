// Quality-of-life extras for the operator's window:
//   - Quick search (Ctrl/⌘ K): songs, Bible references, screens and actions from one box
//   - Keyboard shortcuts sheet (?)
//   - "What's new" after an update, and a notice when a newer version is out
//   - A warning when the computer runs the download made for a different chip (slow)
//   - Undo after deleting things
import { CHANGELOG, compareVersions } from '../../shared/changelog.js';
import { searchSongs } from '../../shared/songs.js';
import { findReferences, formatRef } from '../../shared/bible.js';
import { hasMalayalam } from '../../shared/malayalam.js';

const SITE = 'https://sway707.github.io/deepam-suite-downloads/';
let ctx, h;

export function initQol(c, views) {
  ctx = c; h = c.h;
  ctx.undoable = undoable;
  // simple dialog: ctx.modal({ title, body, buttons, onClose }) → close()
  ctx.modal = ({ title, body, buttons = [], onClose, cls = '' }) => {
    let closed = false;
    const done = () => { if (closed) return; closed = true; onClose?.(); };
    const { m, close } = modal(`dialog ${cls}`,
      h('div', { class: 'modal-head' }, h('h2', {}, title), h('span', { class: 'sp' }), h('button', { class: 'small ghost', onclick: () => { close(); done(); } }, '✕')),
      h('div', { class: 'modal-body' }, body),
      buttons.length ? h('div', { class: 'modal-foot' }, ...buttons) : null);
    new MutationObserver((_, o) => { if (!m.isConnected) { o.disconnect(); done(); } }).observe(document.body, { childList: true });
    return () => { close(); done(); };
  };
  ctx.openPalette = () => palette(views);
  ctx.showShortcuts = shortcuts;
  ctx.showWhatsNew = (all) => whatsNew(all);
  ctx.checkForUpdate = (manual) => checkUpdate(manual);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(views); return; }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (!typing && e.key === '?' && !document.querySelector('.modal')) { e.preventDefault(); shortcuts(); }
  }, true);
  setTimeout(startupNotices, 1500);
}

// ------------------------------------------------------------------ modal helper
function modal(cls, ...kids) {
  document.querySelector('.modal')?.remove();
  const box = h('div', { class: `modal-box ${cls}` }, ...kids);
  const m = h('div', { class: 'modal', onmousedown: (e) => { if (e.target === m) close(); } }, box);
  const close = () => { m.remove(); document.removeEventListener('keydown', esc, true); };
  const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  document.addEventListener('keydown', esc, true);
  document.body.append(m);
  return { m, box, close };
}

// ------------------------------------------------------------------ undo
/** Show "Deleted …" with an Undo button that puts the object back. */
export function undoable(label, restore) {
  ctx.toast(`Deleted “${label}”`, false, { label: 'Undo', run: async () => { await restore(); ctx.toast(`“${label}” is back`); } });
}

// ------------------------------------------------------------------ quick search
function palette(views) {
  const input = h('input', { type: 'search', class: 'ml pal-in', placeholder: 'Search songs, verses (John 3:16, യോഹന്നാൻ 3:16), screens or actions…', autocomplete: 'off' });
  const list = h('div', { class: 'pal-list' });
  const foot = h('div', { class: 'pal-foot dim' }, h('span', {}, '↑↓ choose'), h('span', {}, '⏎ open'), h('span', {}, '⇧⏎ straight to the screen'), h('span', {}, 'Esc close'));
  const { close } = modal('pal', input, list, foot);
  let items = [], sel = 0;
  const actions = () => [
    ...views.map((v) => ({ icon: v.icon, title: ctx.t(v.id), sub: 'Go to screen', run: () => ctx.show(v.id) })),
    { icon: '⏎', title: 'Go live with the preview', run: () => ctx.goLive() },
    { icon: '■', title: 'Black screen', run: () => ctx.black() },
    { icon: '✕', title: 'Clear everything on the screen', run: () => ctx.clearAll() },
    { icon: '🖥', title: 'Open the projector', run: () => ctx.api.output.open('main', ctx.settings.projectorDisplayId) },
    { icon: '🐢', title: ctx.settings.ui?.lite ? 'Turn off smooth mode' : 'Turn on smooth mode (slower computers)', run: async () => { await ctx.api.settings.set({ ui: { ...(ctx.settings.ui || {}), lite: !ctx.settings.ui?.lite } }); await ctx.reloadSettings(); } },
    { icon: '📣', title: 'Alert on the screen (nursery, car, message)', run: () => ctx.alertDialog() },
    { icon: '⏵', title: ctx.auto?.on ? 'Stop moving the slides on by themselves' : 'Move the slides on by themselves (loop)', run: () => (ctx.auto?.on ? ctx.stopAuto() : ctx.startAuto()) },
    { icon: '▦', title: 'Test pattern on the screens', sub: 'Line up the projector', run: () => ctx.testPattern() },
    { icon: '📊', title: 'Song usage report (CCLI)', run: () => ctx.usageDialog() },
    { icon: '⌨', title: 'Keyboard shortcuts', run: shortcuts },
    { icon: '✨', title: 'What’s new', run: () => whatsNew(true) },
    { icon: '⬇', title: 'Check for a new version', run: () => checkUpdate(true) },
  ];
  const draw = () => {
    const q = input.value.trim();
    items = [];
    if (q) {
      const bible = ctx.primaryBible?.();
      if (bible) {
        for (const r of findReferences(q, { bible }).slice(0, 3)) {
          const ref = { book: r.book, chapter: r.chapter, verse: r.verse, verseEnd: r.verseEnd };
          items.push({ icon: '✝', title: formatRef(ref, bible.lang), sub: (bible.verse(ref.book, ref.chapter, ref.verse || 1) || '').slice(0, 90), open: (live) => openIn({ id: `ref:${JSON.stringify(ref)}`, type: 'scripture', ref }, live) });
        }
      }
      for (const s of searchSongs(ctx.songs, q, ctx.songKeys, 7)) {
        items.push({ icon: '♫', title: s.title, sub: s.author || (s.language === 'ml' ? 'മലയാളം' : 'Song'), open: (live) => openIn({ id: `song:${s.id}`, type: 'song', songId: s.id }, live) });
      }
      const ql = q.toLowerCase();
      items.push(...actions().filter((a) => a.title.toLowerCase().includes(ql) || (a.sub || '').toLowerCase().includes(ql)));
      if (!hasMalayalam(q) && !items.some((x) => x.icon === '✝')) items.push({ icon: '🌐', title: `Search the internet for “${q}” lyrics`, run: () => { ctx.show('show'); ctx.emit('open-online', q); } });
    } else items = actions();
    sel = Math.min(sel, Math.max(0, items.length - 1));
    list.innerHTML = '';
    items.forEach((it, i) => list.append(h('div', { class: 'pal-it' + (i === sel ? ' on' : ''), onmousemove: () => { if (sel !== i) { sel = i; mark(); } }, onclick: (e) => choose(it, e.shiftKey) },
      h('span', { class: 'pal-ic' }, it.icon), h('span', { class: 'pal-tx' }, h('b', { class: 'ml' }, it.title), it.sub ? h('span', { class: 'dim ml' }, it.sub) : null))));
    if (!items.length) list.append(h('div', { class: 'empty' }, 'Nothing found'));
  };
  const mark = () => [...list.children].forEach((c, i) => { c.classList.toggle('on', i === sel); if (i === sel) c.scrollIntoView({ block: 'nearest' }); });
  const choose = (it, live) => { close(); if (it.open) it.open(live); else it.run?.(); };
  input.addEventListener('input', () => { sel = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // keep ← → Enter here from also moving the slides
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (items[sel]) choose(items[sel], e.shiftKey); }
  });
  draw();
  input.focus();
}
function openIn(it, live) { ctx.show('show'); ctx.emit('open-item', { it, live }); }

// ------------------------------------------------------------------ shortcuts
const KEYS = [
  ['Running the service', [['→  Space  PageDown', 'Next slide'], ['←  PageUp', 'Previous slide'], ['Enter', 'Put the preview on the screen'], ['B', 'Black screen'], ['L', 'Logo'], ['A', 'Annotate on the live verse or slide'], ['Esc', 'Clear the words'], ['Shift Esc', 'Clear everything']]],
  ['Jump in the song on screen', [['C', 'Chorus'], ['V', 'Next verse'], ['P', 'Pre-chorus'], ['Shift B', 'Bridge'], ['T', 'Tag'], ['E', 'Ending'], ['I', 'Intro']]],
  ['Layers', [['F1', 'Clear the background'], ['F2', 'Clear the words'], ['F3', 'Turn overlays off'], ['F4', 'Stop the audio']]],
  ['Finding things', [['Ctrl/⌘ K', 'Quick search: songs, verses, screens, actions'], ['Ctrl/⌘ F', 'Search the library'], ['1 – 9', 'Switch screens'], ['Ctrl Space', 'Manglish → മലയാളം in reference boxes'], ['?', 'This list']]],
];
function shortcuts() {
  const { close } = modal('keys', h('div', { class: 'modal-head' }, h('h2', {}, 'Keyboard shortcuts'), h('span', { class: 'sp' }), h('button', { class: 'small ghost', onclick: () => close() }, '✕')),
    h('div', { class: 'keys-grid' }, ...KEYS.map(([title, rows]) => h('div', {}, h('h3', {}, title), ...rows.map(([k, d]) => h('div', { class: 'key-row' }, h('span', { class: 'keys' }, ...k.split(/\s{2}/).map((x) => h('kbd', {}, x))), h('span', {}, d)))))));
}

// ------------------------------------------------------------------ what's new and updates
function whatsNew(all = false) {
  const seen = ctx.settings.lastSeenVersion;
  const entries = all || !seen ? CHANGELOG.slice(0, all ? CHANGELOG.length : 1) : CHANGELOG.filter((c) => compareVersions(c.version, seen) > 0);
  if (!entries.length) return;
  const { close } = modal('news', h('div', { class: 'modal-head' }, h('h2', {}, all ? 'Version history' : `What’s new in Deepam Suite ${ctx.info.version}`), h('span', { class: 'sp' }), h('button', { class: 'small ghost', onclick: () => close() }, '✕')),
    h('div', { class: 'news-list' }, ...entries.map((c) => h('div', { class: 'news-item' },
      h('div', { class: 'news-v' }, h('b', {}, `${c.kind === 'minor' ? 'Update' : 'Version'} ${c.version}`), c.kind === 'minor' ? h('span', { class: 'pill soft' }, 'small') : null, h('span', { class: 'dim' }, new Date(c.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }))),
      h('div', { class: 'news-t' }, c.title),
      h('ul', {}, ...c.notes.map((n) => h('li', {}, n)))))),
    h('div', { class: 'row', style: { marginTop: '12px' } }, h('span', { class: 'sp' }), h('button', { class: 'primary', onclick: () => close() }, 'Got it')));
}

async function checkUpdate(manual = false) {
  if (!manual) {
    if (ctx.settings.updateCheck === false) return;
    const last = +localStorage.getItem('deepam-update-checked') || 0;
    if (Date.now() - last < 20 * 3600e3) return; // at most once a day
  }
  localStorage.setItem('deepam-update-checked', String(Date.now()));
  let r;
  try { r = await ctx.api.app.latestVersion(); } catch (e) { r = { error: e.message }; }
  if (r?.error || !r?.version) { if (manual) ctx.toast(`Could not check for a new version${r?.error ? `: ${r.error}` : ''}`, true); return; }
  if (compareVersions(r.version, ctx.info.version) > 0) {
    const canInstall = ctx.info.platform === 'win32' || ctx.info.platform === 'darwin';
    banner(`Deepam Suite ${r.version} is available — you have ${ctx.info.version}.`,
      canInstall ? 'Download & install' : 'Download',
      canInstall ? () => downloadUpdate(r.version) : () => ctx.api.app.openExternal(SITE), 'update');
  } else if (manual) ctx.toast(`You have the newest version (${ctx.info.version})`);
}

// Fetch the matching installer in the background, then launch it — no website trip.
let updating = false;
async function downloadUpdate(version) {
  if (updating) return;
  updating = true;
  const mac = ctx.info.platform === 'darwin';
  banner(`Downloading Deepam Suite ${version}… 0%`, 'Cancel', () => ctx.api.app.cancelUpdate(), 'update');
  const off = ctx.api.app.onUpdateProgress(({ pct }) => {
    const span = document.querySelector('.banner[data-id="update"] span');
    if (span) span.textContent = `Downloading Deepam Suite ${version}… ${pct}%`;
  });
  try {
    const res = await ctx.api.app.downloadUpdate();
    off(); updating = false;
    banner(`Deepam Suite ${version} is ready to install.`, mac ? 'Open installer' : 'Install now', async () => {
      try {
        await ctx.api.app.installUpdate(res.file);
        banner(mac ? `Opening the installer — drag Deepam Suite to Applications to finish, then reopen it.` : `Starting the installer… Deepam Suite will close so it can update.`, null, null, 'update');
      } catch (e) { ctx.toast(`Could not start the installer: ${e.message}`, true); }
    }, 'update');
  } catch (e) {
    off(); updating = false;
    if (/cancel/i.test(e.message || '')) { banner('Update canceled.', 'Try again', () => downloadUpdate(version), 'update'); return; }
    banner(`Couldn’t download the update: ${e.message}. You can get it from the website instead.`, 'Open the website', () => ctx.api.app.openExternal(SITE), 'update');
  }
}

export function banner(text, label, run, id) {
  document.querySelector(`.banner[data-id="${id}"]`)?.remove();
  const b = h('div', { class: 'banner', 'data-id': id }, h('span', {}, text), h('span', { class: 'sp' }),
    label ? h('button', { class: 'small primary', onclick: run }, label) : null,
    h('button', { class: 'small ghost', title: 'Hide', onclick: () => b.remove() }, '✕'));
  document.getElementById('view').prepend(b);
}

function startupNotices() {
  const info = ctx.info || {};
  if (info.translated) {
    const mac = info.platform === 'darwin';
    banner(mac ? 'This Mac has an Apple chip but is running the Intel download, which makes Deepam Suite much slower. Download the “Mac · Apple chip” version.'
      : 'This PC has an ARM chip and is running the standard Windows download through translation, so it may be slower.', mac ? 'Get the right download' : null, () => ctx.api.app.openExternal(SITE), 'chip');
  }
  const seen = ctx.settings.lastSeenVersion;
  if (seen !== info.version) {
    if (!seen || compareVersions(info.version, seen) > 0) whatsNew(false);
    ctx.api.settings.set({ lastSeenVersion: info.version }).then(() => ctx.reloadSettings());
  }
  setTimeout(() => checkUpdate(false), 4000);
}
