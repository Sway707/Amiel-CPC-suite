// Live Beam: listen to the preacher, show detected scriptures, beam quotes, type references fast.
import { Listener } from '../listen.js';
import { findReferences, formatRef, suggestBooks, BOOKS } from '../../../shared/bible.js';
import { mozhi } from '../../../shared/malayalam.js';
import { ico } from '../icons.js';

export const id = 'live';
export const icon = '📡';

let ctx, h, t, root, offs = [];

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const s = ctx.settings;
  root = h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%' } });
  el.append(root);

  const quick = h('input', { type: 'text', class: 'ml', placeholder: t('quickRef'), style: { maxWidth: '420px' } });
  const sugg = h('div', { class: 'row muted', style: { fontSize: '12px' } });
  quick.addEventListener('input', () => {
    const r = findReferences(quick.value, { bible: ctx.primaryBible() });
    sugg.textContent = r.length ? `→ ${r.map((x) => formatRef(x, ctx.primaryBible().lang)).join(', ')}` : (suggestBooks(quick.value.replace(/\s*\d.*$/, '')).slice(0, 4).map((b) => (ctx.primaryBible().lang === 'ml' ? BOOKS[b].ml : BOOKS[b].en)).join(' · '));
  });
  quick.addEventListener('keydown', (e) => {
    if (e.key === ' ' && e.ctrlKey) { e.preventDefault(); quick.value = mozhi(quick.value); quick.dispatchEvent(new Event('input')); }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    const r = findReferences(quick.value, { bible: ctx.primaryBible() })[0];
    if (!r) { ctx.toast('Reference not recognised', true); return; }
    const list = ctx.scriptureList(r);
    const item = list.items[list.index];
    if (e.shiftKey) ctx.setPreview(item, list); else ctx.goLive(item, list);
    quick.select();
  });

  // ---- listening controls
  const micSel = h('select', { style: { width: '170px' } });
  const langSel = h('select', { style: { width: '120px' }, onchange: async () => { await ctx.api.settings.set({ speechLang: langSel.value }); await ctx.reloadSettings(); } },
    h('option', { value: 'ml' }, 'മലയാളം'), h('option', { value: 'en' }, 'English'), h('option', { value: 'auto' }, 'Auto / mixed'));
  langSel.value = s.speechLang;
  const btn = h('button', { class: 'primary', onclick: toggleListen }, I('mic'), t('listen'));
  const meter = h('div', { class: 'meter' }, h('i'));
  const stat = h('span', { class: 'muted', style: { fontSize: '12px' } });
  // small sign that mains hum was heard and is being removed (Live Beam AI)
  const humChip = h('span', { class: 'badge', style: { display: 'none' }, title: 'Mains hum from the speakers or power is heard and removed' }, 'Hum filter on');
  const prog = h('div', { class: 'progress', style: { width: '160px', display: 'none' } }, h('i'));
  let partialEl = null;
  Listener.devices().then((ds) => { micSel.innerHTML = ''; micSel.append(h('option', { value: '' }, 'Default microphone'), ...ds.map((d) => h('option', { value: d.id }, d.label))); micSel.value = localStorage.getItem('deepam-mic') || ''; });
  micSel.onchange = () => localStorage.setItem('deepam-mic', micSel.value);

  async function toggleListen() {
    try {
      if (ctx.listening.running) await ctx.listening.stop();
      else await ctx.listening.start(micSel.value);
    } catch (e) { ctx.toast(`Microphone: ${e.message}`, true); }
    drawStatus();
  }
  function drawStatus() {
    const L = ctx.listening;
    btn.replaceChildren(I(L.running ? 'stop' : 'mic'), document.createTextNode(L.running ? t('stopListen') : t('listen')));
    btn.className = L.running ? 'danger' : 'primary';
    const st = { stopped: 'Not listening', loading: L.live ? 'Loading Live Beam AI…' : 'Loading speech model…', downloading: `Downloading ${L.live ? 'Live Beam AI' : 'speech model'} ${L.progress}%${L.mb ? ` of ${L.mb} MB (one time only)` : ''}`, ready: 'Ready', listening: L.device === 'cloud' ? `Listening · Cloud (${L.provider || 'Groq'})${L.lastMs ? ` · ${L.lastMs} ms` : ''}` : L.device === 'live' ? `Listening · Live Beam AI (${L.model || 'CPU'})${L.lastMs ? ` · ${L.lastMs} ms` : ''}` : `Listening · ${L.device === 'webgpu' ? 'GPU' : 'CPU'}` }[L.state] || L.state;
    stat.textContent = st;
    humChip.style.display = L.hum && L.state === 'listening' ? '' : 'none';
    prog.style.display = L.state === 'downloading' ? '' : 'none';
    prog.firstChild.style.width = `${L.progress}%`;
  }

  const autoBeam = h('input', { type: 'checkbox', checked: s.autoBeam, onchange: async () => { await ctx.api.settings.set({ autoBeam: autoBeam.checked }); await ctx.reloadSettings(); } });
  const follow = h('input', { type: 'checkbox', checked: s.songFollow, onchange: async () => { await ctx.api.settings.set({ songFollow: follow.checked }); await ctx.reloadSettings(); } });

  root.append(
    h('div', { class: 'view-head' }, h('h2', {}, t('live')), quick, sugg),
    h('div', { class: 'view-head sub' }, btn, micSel, langSel, meter, h('div', {}, h('div', { class: 'row', style: { gap: '6px' } }, stat, humChip), prog),
      h('span', { class: 'sp' }),
      h('label', { class: 'inline' }, autoBeam, t('autoBeam')),
      h('label', { class: 'inline' }, follow, t('follow'))),
  );

  // ---- panes
  const transcriptEl = h('div', { class: 'transcript scroll' });
  const detEl = h('div', { class: 'scroll', style: { paddingTop: '10px' } });
  const sugEl = h('div', { class: 'row wrap', style: { padding: '0 12px 8px' } });
  const quoteBtn = h('button', { class: 'small', onclick: beamSelection, title: 'Select words in the transcript, then click' }, I('caption'), t('beamQuote'));
  const clearBtn = h('button', { class: 'small ghost', onclick: () => { ctx.transcript.length = 0; transcriptEl.innerHTML = ''; } }, 'Clear');
  const typed = h('input', { type: 'text', class: 'ml', placeholder: 'Type or paste what is being said (works without a microphone) ⏎', style: { margin: '8px 12px', width: 'calc(100% - 24px)' } });
  typed.addEventListener('keydown', (e) => { if (e.key === 'Enter' && typed.value.trim()) { e.stopPropagation(); ctx.injectTranscript(typed.value.trim()); typed.value = ''; } });
  root.append(h('div', { class: 'view-body' },
    h('div', { class: 'pane', style: { flex: '1.1' } }, h('div', { class: 'pane-head' }, h('h2', {}, t('transcript')), h('span', { class: 'sp' }), quoteBtn, clearBtn), transcriptEl, typed),
    h('div', { class: 'pane', style: { flex: '1' } }, h('div', { class: 'pane-head' }, h('h2', {}, t('detections')), h('span', { class: 'sp' }), h('button', { class: 'small ghost', onclick: () => { ctx.detections.length = 0; drawDetections(); } }, 'Clear')), sugEl, detEl),
  ));

  function segHtml(seg) {
    const el = h('div', { class: 'seg' }, h('span', { class: 'tm' }, new Date(seg.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })));
    // highlight references
    let text = seg.text;
    const marks = findReferences(text, { bible: ctx.primaryBible() });
    let pos = 0;
    for (const m of marks) {
      el.append(text.slice(pos, m.start));
      el.append(h('mark', { title: formatRef(m), onclick: () => { const l = ctx.scriptureList(m); ctx.setPreview(l.items[l.index], l); } }, text.slice(m.start, m.end)));
      pos = m.end;
    }
    el.append(text.slice(pos));
    if (seg.translation) el.append(h('div', { style: { fontSize: '12px', opacity: '0.78', marginTop: '3px' } }, seg.translation));
    return el;
  }
  // live partial words while the preacher is still speaking (Live Beam AI)
  function drawPartial(p) {
    if (!p || !p.text) { partialEl?.remove(); partialEl = null; return; }
    const nearBottom = transcriptEl.scrollHeight - transcriptEl.scrollTop - transcriptEl.clientHeight < 100;
    transcriptEl.querySelector('.empty')?.remove();
    if (!partialEl) { partialEl = h('div', { class: 'seg live-partial', style: { opacity: '0.85' } }); transcriptEl.append(partialEl); }
    partialEl.replaceChildren(h('span', { class: 'tm' }, 'now'), p.lang === 'en' ? 'EN · ' : 'ML · ', p.text);
    if (p.translation) partialEl.append(h('div', { style: { fontSize: '12px', opacity: '0.8', marginTop: '3px' } }, p.translation));
    if (nearBottom) transcriptEl.scrollTop = transcriptEl.scrollHeight;
  }
  function drawTranscript() {
    transcriptEl.innerHTML = ''; partialEl = null;
    if (!ctx.transcript.length) transcriptEl.append(h('div', { class: 'empty' }, 'Press “Start listening”. Live Beam AI writes the words as they are spoken (Malayalam, English or both), finds every Bible reference, and can translate the lower-third caption live.'));
    for (const seg of ctx.transcript.slice(-150)) transcriptEl.append(segHtml(seg));
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
    if (ctx.listening?.partial) drawPartial(ctx.listening.partial);
  }
  function addSeg(seg) {
    transcriptEl.querySelector('.empty')?.remove();
    partialEl?.remove(); partialEl = null;
    const nearBottom = transcriptEl.scrollHeight - transcriptEl.scrollTop - transcriptEl.clientHeight < 80;
    transcriptEl.append(segHtml(seg));
    if (nearBottom) transcriptEl.scrollTop = transcriptEl.scrollHeight;
  }

  function confClass(c) { return c >= 0.9 ? 'hi' : c >= 0.65 ? 'mid' : 'lo'; }
  const KIND = { direct: 'quoted reference', context: 'verse in same chapter', keyword: 'matched words', semantic: 'matched meaning', lexicon: 'word study' };
  function detCard(d, isNew) {
    const card = h('div', { class: 'det-card' + (isNew ? ' new' : ''), onclick: () => ctx.setPreview(d.item, d.list || null), ondblclick: () => ctx.goLive(d.item, d.list || null) });
    if (d.lexicon) {
      card.append(h('div', { class: 'row' }, h('span', { class: 'ref' }, `${d.lexicon.l}  ${d.lexicon.t}`), h('span', { class: 'badge' }, d.lexicon.id), h('span', { class: 'sp' }), h('span', { class: 'badge' }, KIND.lexicon)),
        h('div', { class: 'txt' }, d.lexicon.d));
    } else {
      const c = d.item.content;
      card.append(h('div', { class: 'row' }, h('span', { class: 'ref' }, c.ref), h('span', { class: 'muted' }, c.refAlt), h('span', { class: 'sp' }), h('span', { class: `conf ${confClass(d.confidence)}` }, `${Math.round(d.confidence * 100)}%`), h('span', { class: 'badge' }, KIND[d.kind] || d.kind)),
        h('div', { class: 'txt' }, c.verses.map((v) => v.text).join(' ').slice(0, 260)),
        c.parallel ? h('div', { class: 'par' }, c.parallel.map((v) => v.text).join(' ').slice(0, 200)) : null);
    }
    card.append(h('div', { class: 'acts' },
      h('button', { class: 'primary small', onclick: (e) => { e.stopPropagation(); ctx.goLive(d.item, d.list || null); } }, I('play'), t('goLive')),
      h('button', { class: 'small', onclick: (e) => { e.stopPropagation(); ctx.setPreview(d.item, d.list || null); } }, t('preview')),
      h('span', { class: 'sp' }),
      h('span', { class: 'dim', style: { fontSize: '11px' } }, new Date(d.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
      h('button', { class: 'small ghost', title: 'Remove from the list', 'aria-label': 'Remove from the list', onclick: (e) => { e.stopPropagation(); ctx.detections.splice(ctx.detections.indexOf(d), 1); drawDetections(); } }, I('x'))));
    return card;
  }
  function drawDetections() {
    detEl.innerHTML = '';
    if (!ctx.detections.length) detEl.append(h('div', { class: 'empty' }, 'Scriptures the preacher mentions show up here: click to preview, double-click or ▶ to show. Paraphrased verses and Greek/Hebrew words are found too.'));
    ctx.detections.forEach((d, i) => detEl.append(detCard(d, i === 0 && Date.now() - d.t < 1500)));
  }
  function drawSuggestions(list) {
    sugEl.innerHTML = '';
    for (const { song, hymn, score } of list || []) {
      const pct = `${Math.round(score * 100)}%`;
      if (song) {
        const no = song.number ? ` #${song.number}` : '';
        sugEl.append(h('button', { class: 'small', onclick: () => { const l = ctx.songItems(song); ctx.setPreview(l.items[0], l); } }, I('songs'), `Sounds like “${song.title}”${no} (${pct}) – load`));
      } else if (hymn) {
        sugEl.append(h('button', { class: 'small', title: [hymn.first, hymn.author].filter(Boolean).join(' · '), onclick: async () => {
          const r = await ctx.api.hymns.add(hymn.i);
          await ctx.refreshSongs();
          const s2 = r.songs?.[0] || ctx.songs.find((x) => x.title === hymn.title);
          if (!s2) return;
          if (r.added) ctx.toast(`Added “${s2.title}” to your songs`);
          const l = ctx.songItems(s2); ctx.setPreview(l.items[0], l);
        } }, I('songs'), `Sounds like hymn “${hymn.title}” (${pct}) – load`));
      }
    }
  }

  function beamSelection() {
    const sel = window.getSelection().toString().trim();
    if (!sel) { ctx.toast('Select some words in the transcript first'); return; }
    ctx.goLive({ kind: 'slide', content: { type: 'quote', body: sel, attribution: '' }, label: 'Quote', short: sel }, null);
  }

  offs = [
    ctx.on('transcript', addSeg),
    ctx.on('detection', drawDetections),
    ctx.on('listening', drawStatus),
    ctx.on('partial', drawPartial),
    ctx.on('suggestions', drawSuggestions),
    ctx.on('level', (L) => { meter.firstChild.style.width = `${Math.round(L.level * 100)}%`; meter.classList.toggle('voice', L.voiced); humChip.style.display = L.hum && L.state === 'listening' ? '' : 'none'; }),
  ];
  drawTranscript();
  drawDetections();
  drawStatus();
  drawSuggestions(ctx.suggestions);
}

export function unmount() { offs.forEach((f) => f()); offs = []; }
export function onShow() {}
