// Notes: the congregation companion. Members scan the QR code and follow along on their phones;
// scriptures, slides and quotes appear as they are shown, and the sermon summary is published afterwards.
import { ico } from '../icons.js';

export const id = 'notes';
export const icon = '👥';

let ctx, h, t, offs = [];

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const body = h('div', { class: 'scroll pad' });
  el.append(h('div', { class: 'view-head' }, h('h2', {}, 'Congregation notes'), h('span', { class: 'sp' }),
    h('button', { onclick: newSession }, '+ New service session')), h('div', { class: 'view-body' }, body));

  async function newSession() {
    const title = prompt('Sermon title for the new session:', '');
    if (title === null) return;
    await ctx.api.feed.new(title);
    ctx.transcript.length = 0;
    draw();
  }

  async function draw() {
    const feed = await ctx.api.feed.get();
    const u = ctx.info.urls;
    body.innerHTML = '';
    const title = h('input', { type: 'text', class: 'ml', value: feed.title || '', placeholder: 'Sermon title' });
    const outline = h('textarea', { class: 'ml', rows: 5, value: feed.outline || '', placeholder: 'Optional outline / fill-in-the-blanks members see at the top' });
    const summary = h('textarea', { class: 'ml', rows: 12, value: feed.summary || '', placeholder: 'Sermon summary (Markdown). Write it, or generate it from the live transcript.' });
    const lang = h('select', { style: { width: '170px' } }, h('option', { value: 'en' }, 'English'), h('option', { value: 'ml' }, 'മലയാളം'), h('option', { value: 'both' }, 'English + മലയാളം'));
    lang.value = ctx.settings.aiLanguage || 'en';
    const save = async () => { await ctx.api.feed.update({ title: title.value, outline: outline.value, summary: summary.value }); ctx.toast('Published to phones'); };
    const gen = async (btn) => {
      const transcript = ctx.transcript.map((s) => s.text).join('\n') || (await ctx.api.transcript.get(feed.id));
      if (!transcript.trim()) { ctx.toast('No transcript yet: start listening during the sermon first.', true); return; }
      btn.disabled = true; btn.textContent = 'Writing notes…';
      try {
        const scriptures = (feed.items || []).filter((i) => i.kind === 'scripture').map((i) => i.ref);
        summary.value = await ctx.api.ai.notes({ transcript, title: title.value, language: lang.value, scriptures });
        ctx.toast('Draft ready: review it, then Publish.');
      } catch (e) { ctx.toast(e.message, true); }
      btn.disabled = false; btn.replaceChildren(I('sparkle'), document.createTextNode('Draft summary from transcript'));
    };
    const excerpt = h('input', { type: 'text', class: 'ml', placeholder: 'Send a key line to phones without showing it on screen ⏎' });
    excerpt.onkeydown = async (e) => { if (e.key === 'Enter' && excerpt.value.trim()) { e.stopPropagation(); await ctx.api.feed.push({ kind: 'excerpt', key: `q:${excerpt.value}`, text: excerpt.value.trim() }); excerpt.value = ''; draw(); } };

    body.append(
      h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '18px' } },
        h('div', { class: 'qr' }, h('img', { src: `${u.local}/api/qr?text=${encodeURIComponent(u.notes)}` })),
        h('div', { class: 'grow' },
          h('h3', { style: { marginTop: 0 } }, 'Members open'),
          h('div', { style: { fontSize: '18px', fontWeight: 600 } }, u.notes),
          h('div', { class: 'muted' }, 'Phones must be on the same Wi-Fi as this computer. They can add it to their home screen like an app; notes are kept on their phone and can be shared or downloaded.'),
          h('div', { class: 'row', style: { marginTop: '10px' } },
            h('button', { onclick: () => showQrOnScreen(u.notes) }, 'Show QR code on the projector'),
            h('span', { class: 'muted' }, `${(feed.items || []).length} items in this session`)))),
      h('h3', {}, 'This service'), h('label', {}, 'Title'), title, h('label', {}, 'Outline'), outline,
      h('label', {}, 'Quick excerpt'), excerpt,
      h('h3', {}, 'After the sermon'),
      h('div', { class: 'row' }, h('button', { onclick: (e) => gen(e.currentTarget), title: 'Uses the AI service set up in Settings → Speech & AI' }, I('sparkle'), 'Draft summary from transcript'), lang, h('span', { class: 'sp' }), h('button', { class: 'primary', onclick: save }, 'Publish to phones')),
      summary,
      h('h3', {}, 'Live feed'),
      ...(feed.items || []).slice().reverse().map((it) => h('div', { class: 'card', style: { padding: '8px 12px', marginBottom: '6px' } },
        h('span', { class: 'badge' }, it.kind), ' ', h('span', { class: 'ml' }, it.ref || it.title || it.text || it.lemma || ''), h('span', { class: 'dim', style: { float: 'right', fontSize: '11px' } }, new Date(it.t).toLocaleTimeString()))),
    );
    const sessions = await ctx.api.sessions.list();
    if (sessions.length) {
      body.append(h('h3', {}, 'Earlier sessions'));
      for (const s of sessions.slice(0, 20)) body.append(h('div', { class: 'muted' }, `${new Date(s.date).toLocaleDateString()} · ${s.title || '(untitled)'} · ${s.items.length} items`));
    }
  }

  function showQrOnScreen(url) {
    // the QR image is served by the local server; the path is relative to the media folder
    const item = { kind: 'slide', content: { type: 'image', src: `../api/qr?text=${encodeURIComponent(url)}` }, label: 'Notes QR code', short: url };
    ctx.goLive(item, null);
  }

  offs = [ctx.api.feed.onChange(() => { if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') draw(); })];
  draw();
}
export function unmount() { offs.forEach((f) => f()); offs = []; }
export function onShow() {}
