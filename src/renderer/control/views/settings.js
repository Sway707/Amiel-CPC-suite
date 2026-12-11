// Settings: displays & outputs, theme, speech, detection, songs, remote, AI, language, backup.
import { THEME_PRESETS, FONT_STACKS, DEFAULT_THEME } from '../../../shared/render.js';
import { debounce } from './util.js';

export const id = 'settings';
export const icon = '⚙';

let ctx, h, t, offs = [];

const ASR_MODELS = [
  ['onnx-community/whisper-small', 'Whisper Small · built in · good balance (recommended)'],
  ['onnx-community/whisper-base', 'Whisper Base · built in · fastest, weaker Malayalam'],
  ['onnx-community/whisper-large-v3-turbo', 'Whisper Large v3 Turbo · downloads once (~1.6 GB) · best Malayalam, needs a GPU'],
];

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t;
  const body = h('div', { class: 'scroll pad', style: { maxWidth: '980px' } });
  el.append(h('div', { class: 'view-head' }, h('h2', {}, t('settings'))), h('div', { class: 'view-body' }, body));
  draw();

  async function set(patch, redraw = false) {
    await ctx.api.settings.set(patch);
    await ctx.reloadSettings();
    if (patch.theme || patch.songTheme) ctx.sendLive();
    if (redraw) draw();
  }

  function check(label, key, help) {
    const cb = h('input', { type: 'checkbox', checked: !!ctx.settings[key], onchange: () => set({ [key]: cb.checked }) });
    return h('div', {}, h('label', { class: 'inline' }, cb, label), help ? h('div', { class: 'dim', style: { fontSize: '12px', marginLeft: '24px' } }, help) : null);
  }
  function select(label, key, options, after) {
    const s = h('select', { onchange: () => set({ [key]: s.value }, !!after).then(() => after?.()) }, ...options.map(([v, l]) => h('option', { value: v }, l)));
    s.value = ctx.settings[key] ?? '';
    return h('div', {}, h('label', {}, label), s);
  }
  function text(label, key, opts = {}) {
    const i = h('input', { type: opts.type || 'text', value: ctx.settings[key] ?? '', placeholder: opts.placeholder || '' });
    i.addEventListener('input', debounce(() => set({ [key]: opts.type === 'number' ? +i.value : i.value }), 500));
    return h('div', {}, h('label', {}, label), i);
  }

  async function draw() {
    const s = ctx.settings;
    const displays = await ctx.api.displays.list();
    const u = ctx.info.urls;
    body.innerHTML = '';
    const dispOpts = [['', 'Automatic (second screen)'], ...displays.map((d) => [String(d.id), `${d.label} · ${d.size}${d.primary ? ' · main' : ''}`])];

    // ---- Outputs
    body.append(h('h3', { style: { marginTop: 0 } }, 'Screens & outputs'),
      h('div', { class: 'split' },
        h('div', {}, select('Projector / TV screen', 'projectorDisplayId', dispOpts), h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { onclick: () => ctx.api.output.open('main', ctx.settings.projectorDisplayId) }, 'Open projector'), h('button', { onclick: () => ctx.api.output.close('main') }, 'Close'))),
        h('div', {}, select('Stage display (confidence monitor)', 'stageDisplayId', dispOpts), h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { onclick: () => ctx.api.output.open('stage', ctx.settings.stageDisplayId) }, 'Open stage display'), h('button', { onclick: () => ctx.api.output.close('stage') }, 'Close')))),
      h('div', { class: 'card', style: { marginTop: '10px' } },
        h('b', {}, 'Live streaming (OBS, vMix, Wirecast, Zoom via OBS)'),
        h('div', { class: 'muted', style: { margin: '4px 0 8px' } }, 'Add a “Browser source” at 1920×1080 with one of these addresses. Lower third has a transparent background; stage shows clock, timer and next slide. Any computer or TV browser on the network can also open them.'),
        ...[['Full screen', u.output], ['Lower third (transparent)', u.lower], ['Stage display', u.stage]].map(([l, url]) => h('div', { class: 'row', style: { margin: '3px 0' } }, h('span', { style: { width: '190px' } }, l), h('code', { class: 'grow' }, url), h('button', { class: 'small', onclick: () => { navigator.clipboard.writeText(url); ctx.toast('Copied'); } }, 'Copy'))),
        h('div', { class: 'dim', style: { fontSize: '12px', marginTop: '6px' } }, `On this computer use http://127.0.0.1:${u.local.split(':').pop()}/… instead. NDI: use OBS with the obs-ndi plugin to send any of these sources over NDI.`)));

    // ---- Theme
    const th = { ...DEFAULT_THEME, ...s.theme };
    const preset = h('select', { onchange: () => { if (preset.value !== '') set({ theme: THEME_PRESETS[+preset.value] }, true); } }, h('option', { value: '' }, 'Apply a preset…'), ...THEME_PRESETS.map((p, i) => h('option', { value: i }, p.name)));
    const setTheme = (patch) => set({ theme: { ...ctx.settings.theme, ...patch } });
    const font = (key) => { const f = h('select', { onchange: () => setTheme({ [key]: f.value }) }, ...Object.keys(FONT_STACKS).map((k) => h('option', { value: k }, k))); f.value = th[key]; return f; };
    const color = (key, val) => { const i = h('input', { type: 'color', value: val }); i.addEventListener('input', debounce(() => setTheme({ [key]: i.value }), 200)); return i; };
    const bgColor = (key) => { const i = h('input', { type: 'color', value: th.bg[key] || '#000000' }); i.addEventListener('input', debounce(() => setTheme({ bg: { ...ctx.settings.theme.bg, [key]: i.value } }), 200)); return i; };
    const bgType = h('select', { onchange: () => setTheme({ bg: { ...ctx.settings.theme.bg, type: bgType.value } }) }, ...['color', 'gradient', 'image', 'video'].map((x) => h('option', { value: x }, x)));
    bgType.value = th.bg.type;
    const range = (key, min, max, step = 1) => { const r = h('input', { type: 'range', min, max, step, value: th[key] }); const v = h('span', { class: 'muted' }, th[key]); r.addEventListener('input', debounce(() => { v.textContent = r.value; setTheme({ [key]: +r.value }); }, 120)); return h('div', { class: 'row' }, r, v); };
    const align = h('select', { onchange: () => setTheme({ align: align.value }) }, ...['center', 'left', 'right'].map((x) => h('option', { value: x }, x)));
    align.value = th.align;
    const refPos = h('select', { onchange: () => setTheme({ refPosition: refPos.value }) }, h('option', { value: 'bottom' }, 'Reference below'), h('option', { value: 'top' }, 'Reference above'));
    refPos.value = th.refPosition;
    const media = h('div', { class: 'row wrap' });
    const loadMedia = async () => {
      media.innerHTML = '';
      for (const m of await ctx.api.media.list()) {
        const isVid = /\.(mp4|webm|mov)$/i.test(m);
        media.append(h('div', { style: { position: 'relative' } },
          isVid ? h('video', { src: ctx.mediaBase + m, muted: true, style: { width: '120px', height: '68px', objectFit: 'cover', borderRadius: '6px', cursor: 'pointer', border: th.bg.src === m ? '2px solid #4c8dff' : '2px solid transparent' }, onclick: () => setTheme({ bg: { ...ctx.settings.theme.bg, type: 'video', src: m } }).then(draw) })
            : h('img', { src: ctx.mediaBase + m, style: { width: '120px', height: '68px', objectFit: 'cover', borderRadius: '6px', cursor: 'pointer', border: th.bg.src === m ? '2px solid #4c8dff' : '2px solid transparent' }, onclick: () => setTheme({ bg: { ...ctx.settings.theme.bg, type: 'image', src: m } }).then(draw) }),
          h('button', { class: 'small ghost', style: { position: 'absolute', top: '0', right: '0' }, onclick: async () => { await ctx.api.media.delete(m); loadMedia(); } }, '✕')));
      }
      media.append(h('button', { onclick: async () => { await ctx.api.media.add(); loadMedia(); } }, '+ Add image/video'));
    };
    loadMedia();
    body.append(h('h3', {}, 'Look (theme)'),
      h('div', { class: 'card' },
        h('div', { class: 'row' }, preset, h('span', { class: 'muted' }, `Current: ${th.name || 'custom'}`)),
        h('div', { class: 'split' },
          h('div', {}, h('label', {}, 'English font'), font('fontFamily')),
          h('div', {}, h('label', {}, 'Malayalam font'), font('mlFontFamily'))),
        h('div', { class: 'split' },
          h('div', {}, h('label', {}, 'Largest text size'), range('maxFontSize', 40, 140)),
          h('div', {}, h('label', {}, 'Margin'), range('padding', 30, 240, 5))),
        h('div', { class: 'row wrap', style: { marginTop: '8px' } },
          h('span', {}, 'Text'), color('color', th.color), h('span', {}, 'Accent'), color('accent', th.accent),
          h('span', {}, 'Background'), bgType, bgColor('color'), bgColor('color2'),
          h('span', {}, 'Dim media'), (() => { const r = h('input', { type: 'range', min: 0, max: 0.9, step: 0.05, value: th.bg.dim, style: { width: '100px' } }); r.addEventListener('input', debounce(() => setTheme({ bg: { ...ctx.settings.theme.bg, dim: +r.value } }), 120)); return r; })(),
          align, refPos),
        h('div', { class: 'row wrap' },
          (() => { const cb = h('input', { type: 'checkbox', checked: th.shadow, onchange: () => setTheme({ shadow: cb.checked }) }); return h('label', { class: 'inline' }, cb, 'Text shadow'); })(),
          (() => { const cb = h('input', { type: 'checkbox', checked: th.uppercase, onchange: () => setTheme({ uppercase: cb.checked }) }); return h('label', { class: 'inline' }, cb, 'UPPERCASE English'); })()),
        h('label', {}, 'Background media (click to use)'), media));

    // ---- Speech
    body.append(h('h3', {}, 'Speech (live listening)'),
      h('div', { class: 'card' },
        h('div', { class: 'split' },
          select('Sermon language', 'speechLang', [['ml', 'മലയാളം (Malayalam)'], ['en', 'English'], ['auto', 'Auto-detect / mixed Malayalam-English']]),
          select('Speech model', 'asrModel', ASR_MODELS)),
        h('div', { class: 'split' },
          select('Run on', 'asrDevice', [['auto', 'Automatic (graphics card if available)'], ['webgpu', 'Graphics card (WebGPU)'], ['wasm', 'Processor (CPU)']]),
          select('Live captions on lower third', 'captions', [['off', 'Off'], ['original', 'What is said (same language)'], ['english', 'Translate Malayalam speech to English']])),
        h('div', { class: 'dim', style: { fontSize: '12px', marginTop: '8px' } }, 'Speech is processed on this computer; audio never leaves it. Small and Base are built into the app and work offline from the start; Large v3 Turbo downloads once (internet needed the first time) and then works offline too. For best Malayalam accuracy use Large v3 Turbo on a computer with a dedicated graphics card or Apple Silicon. Use a direct feed from the sound desk or a mic near the pulpit.')));

    // ---- Detection
    body.append(h('h3', {}, 'Scripture detection'),
      h('div', { class: 'card' },
        check('Find verses that are quoted or paraphrased without a reference', 'paraphraseDetect', 'Matches the spoken words against the Bible text (Malayalam and English).'),
        check('Find verses by meaning (semantic search)', 'semanticDetect', 'Catches loose paraphrases such as “the passage about the armour of God”. Needs a one-time index build below.'),
        h('div', { class: 'row', style: { marginLeft: '24px' } }, (() => {
          const st = h('span', { class: 'muted' });
          const upd = (x = ctx.semantic.status()) => { st.textContent = x.building ? `Building… ${x.progress}%` : x.ready ? `Index ready (${x.bible})` : 'No index yet'; };
          offs.push(ctx.on('semantic', upd)); upd();
          return h('span', {}, h('button', { class: 'small', onclick: () => ctx.semantic.build(ctx.settings.primaryBible).catch((e) => ctx.toast(e.message, true)) }, 'Build index for primary Bible'), ' ', st);
        })()),
        check('Detect Greek/Hebrew word studies', 'lexiconDetect', '“The Greek word agape…” shows the Strong’s entry in the detections list.'),
        check(t('autoBeam'), 'autoBeam', 'When on, references spoken with chapter and verse go straight to the screen.'),
        h('div', { class: 'split' }, select('Primary Bible', 'primaryBible', [['MAL1910', 'മലയാളം – സത്യവേദപുസ്തകം 1910'], ['KJV', 'English – King James Version']]),
          select('Second Bible (shown underneath)', 'secondaryBible', [['', 'None'], ['KJV', 'English – King James Version'], ['MAL1910', 'മലയാളം – സത്യവേദപുസ്തകം 1910']])),
        check('Show both versions together', 'showParallel')));

    // ---- Songs
    body.append(h('h3', {}, 'Songs'),
      h('div', { class: 'card' },
        check('Follow the singing and turn lyric slides automatically', 'songFollow'),
        check('Show song credits footer (title, author, CCLI)', 'songFooter'),
        h('div', { class: 'split' }, text('CCLI licence number', 'ccliLicense'), select('Default lines per slide', 'linesPerSlide', [['0', 'Automatic'], ['2', '2'], ['4', '4'], ['6', '6']]))));

    // ---- Church & remote
    body.append(h('h3', { id: 'remote' }, 'Church, remote & network'),
      h('div', { class: 'card' },
        h('div', { class: 'split' }, text('Church name', 'churchName'), text('Logo text (shown with the Logo button)', 'logoText')),
        h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { onclick: async () => { const n = await ctx.api.media.add(); if (n[0]) set({ logoImage: n[0] }, true); } }, s.logoImage ? 'Change logo image' : 'Choose logo image'), s.logoImage ? h('button', { onclick: () => set({ logoImage: '' }, true) }, 'Remove logo image') : null),
        h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '18px', marginTop: '12px' } },
          h('div', { class: 'qr' }, h('img', { src: `${u.local}/api/qr?text=${encodeURIComponent(u.remote)}` })),
          h('div', { class: 'grow' }, h('b', {}, 'Phone remote'), h('div', {}, u.remote), h('div', { class: 'muted' }, 'Scan with a phone on the same Wi-Fi. Next/previous, black, clear, detected verses, stage messages and timers.'),
            text('Remote PIN', 'remotePin'),
            h('div', { class: 'dim', style: { fontSize: '12px', marginTop: '6px' } }, `Network addresses: ${u.ips.join(', ') || 'none (offline)'}. If phones cannot connect, allow Deepam Suite through the Windows Defender firewall / macOS firewall when asked.`)))));

    // ---- AI
    const key = h('input', { type: 'password', placeholder: s.hasAnthropicKey ? 'Saved (type to replace)' : 'sk-ant-…' });
    body.append(h('h3', {}, 'AI features (optional)'),
      h('div', { class: 'card' },
        h('div', { class: 'muted' }, 'AI slide design, sermon summaries for the congregation and song translation use Claude. Everything else works without it. Create a key at console.anthropic.com → API keys. The key is stored encrypted on this computer.'),
        h('div', { class: 'row', style: { marginTop: '8px' } }, h('div', { class: 'grow' }, key),
          h('button', { onclick: async () => { await set({ anthropicKey: key.value.trim() }, true); ctx.toast('Saved'); } }, 'Save key'),
          s.hasAnthropicKey ? h('button', { onclick: () => set({ anthropicKey: '' }, true) }, 'Remove') : null),
        select('Language for AI slides & summaries', 'aiLanguage', [['en', 'English'], ['ml', 'മലയാളം'], ['both', 'English + മലയാളം']])));

    // ---- Interface & data
    body.append(h('h3', {}, 'Interface & data'),
      h('div', { class: 'card' },
        h('div', { class: 'split' }, select('Interface language', 'uiLang', [['en', 'English'], ['ml', 'മലയാളം']], () => location.reload()), h('div')),
        h('div', { class: 'row wrap', style: { marginTop: '10px' } },
          h('button', { onclick: async () => { const p = await ctx.api.backup.export(); if (p) ctx.toast(`Backup saved: ${p}`); } }, 'Back up everything…'),
          h('button', { onclick: async () => { try { if (await ctx.api.backup.import()) { ctx.toast('Restored'); setTimeout(() => location.reload(), 800); } } catch (e) { ctx.toast(e.message, true); } } }, 'Restore backup…'),
          h('button', { onclick: () => ctx.api.app.openDataFolder() }, 'Open data folder')),
        h('div', { class: 'dim', style: { fontSize: '12px', marginTop: '10px' } }, `Deepam Suite ${ctx.info.version} · ${ctx.info.platform}/${ctx.info.arch} · data: ${ctx.info.userData}`),
        h('div', { class: 'dim', style: { fontSize: '12px' } }, 'Keyboard: → / Space next · ← previous · Enter show preview · B black · Esc clear · L logo · 1–8 switch tabs · Ctrl+Space converts Manglish in reference boxes')));
  }
}
export function unmount() { offs.forEach((f) => f()); offs = []; }
export function onShow(arg) { if (arg === 'remote') setTimeout(() => document.getElementById('remote')?.scrollIntoView(), 100); }
