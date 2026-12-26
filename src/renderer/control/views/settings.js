// Settings: one calm page at a time, grouped like a phone's settings — Look & feel, Screens & streaming,
// Speech & AI, Bible & songs, Church & remote, Data & about. A quiet list on the left keeps the number of
// choices on screen small, so nothing feels like a wall of switches.
import { THEME_PRESETS, FONT_STACKS, DEFAULT_THEME, TRANSITIONS, TRANSITION_PRESETS, cleanTransition } from '../../../shared/render.js';
import { debounce } from './util.js';
import { ACCENTS, WALLPAPERS, UI_DEFAULTS, uiOf, THEMES, LAYOUTS, themePatch, colorsPatch } from '../appearance.js';
import { ico } from '../icons.js';

export const id = 'settings';
export const icon = '⚙';

let ctx, h, t, offs = [], active = 'look', goto = null;

const ASR_MODELS = [
  ['onnx-community/whisper-small', 'Whisper Small · built in · good balance (recommended)'],
  ['onnx-community/whisper-base', 'Whisper Base · built in · fastest, weaker Malayalam'],
  ['onnx-community/whisper-large-v3-turbo', 'Whisper Large v3 Turbo · downloads once (~1.6 GB) · best Malayalam, needs a GPU'],
  ['onnx-community/moonshine-base-ONNX', 'Moonshine Base · English only · very fast even without a GPU · downloads once (~250 MB)'],
];

const SECTIONS = [
  ['look', 'Look & feel', 'sparkle'],
  ['screens', 'Screens & streaming', 'monitor'],
  ['speech', 'Speech & AI', 'mic'],
  ['bible', 'Bible & songs', 'bible'],
  ['church', 'Church & remote', 'users'],
  ['data', 'Data & about', 'info'],
];
const SECTION_OF = { remote: 'church', about: 'data', ai: 'speech' };

export function mount(el, c) {
  ctx = c; h = c.h; t = c.t;
  const I = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
  const nav = h('nav', { class: 'set-nav', 'aria-label': 'Settings sections' });
  const body = h('div', { class: 'set-body' });
  el.append(h('div', { class: 'view-head' }, h('h2', {}, t('settings'))), h('div', { class: 'view-body' }, h('div', { class: 'set-wrap' }, nav, h('div', { class: 'set-content' }, body))));

  function drawNav() {
    nav.innerHTML = '';
    for (const [sid, label, ic] of SECTIONS) nav.append(h('button', { class: active === sid ? 'on' : '', 'aria-current': active === sid ? 'true' : null, onclick: () => { active = sid; draw(); nav.parentElement.querySelector('.set-content').scrollTop = 0; } }, I(ic), label));
  }

  async function set(patch, redraw = false) {
    await ctx.api.settings.set(patch);
    await ctx.reloadSettings();
    if (patch.theme || patch.songTheme) ctx.sendLive();
    if ('minTextOn' in patch || 'minTextSize' in patch) { ctx.sendLive(); ctx.setPreview(ctx.live.preview, ctx.live.pvList); }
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

  // ------------------------------------------------------------------ Look & feel
  // The operator's own window: the look, its colours, size and spacing, and simple mode.
  function appearance() {
    const ui = uiOf(ctx.settings);
    const setUi = (patch, redraw = true) => set({ ui: { ...uiOf(ctx.settings), ...patch } }, redraw);
    const setUiSoon = debounce((patch) => setUi(patch, false), 120);
    const seg = (opts, value, on) => h('div', { class: 'seg' }, ...opts.map(([k, l]) => h('button', { class: value === k ? 'on' : '', onclick: () => on(k) }, l)));
    const slider = (min, max, step, value, fmt, on) => {
      const out = h('span', { class: 'rv' }, fmt(value));
      const r = h('input', { type: 'range', min, max, step, value });
      r.addEventListener('input', () => { out.textContent = fmt(+r.value); on(+r.value); });
      return h('div', { class: 'rng' }, r, out);
    };
    const custom = h('input', { type: 'color', value: ui.accent, title: 'Any colour' });
    custom.addEventListener('input', () => setUiSoon({ accent: custom.value }));
    // a small picture of each look: menu, panels, a card and the lamp colour
    const themeCard = (id) => {
      const th = THEMES[id], v = { bg: '#0e0d17', panel: '#15141f', panel2: '#1d1b2b', line: '#2a2738', ink: '#ece8f4', muted: '#9a93ad', 'nav-bg': '#110f1c', ...th.vars };
      const glassBg = id === 'glass' ? WALLPAPERS.dusk.css : v.bg;
      const isDesign = ui.theme === id && !ui.colors, isColors = ui.colors === id && ui.theme !== id;
      return h('div', { class: 'th-card' + (isDesign || (ui.theme === id && ui.colors === id) ? ' on' : '') + (isColors ? ' colors-on' : ''), title: th.about, tabindex: 0, role: 'button', onclick: () => setUi(themePatch(id, true)), onkeydown: (e) => { if (e.key === 'Enter') setUi(themePatch(id, true)); } },
        h('div', { class: 'th-pic', style: { background: glassBg, borderColor: v.line } },
          h('i', { class: 'th-nav', style: { background: id === 'glass' ? 'rgba(16,15,26,.55)' : v['nav-bg'], borderColor: v.line } }, h('b', { style: { background: th.accent } }), h('b', { style: { background: v.muted } }), h('b', { style: { background: v.muted } })),
          h('i', { class: 'th-main' }, h('s', { style: { background: id === 'glass' ? 'rgba(255,255,255,.07)' : v.panel2, borderColor: v.line } }), h('s', { style: { background: id === 'glass' ? 'rgba(255,255,255,.07)' : v.panel2, borderColor: v.line } }), h('u', { style: { background: th.accent } })),
          h('i', { class: 'th-mon', style: { background: id === 'glass' ? 'rgba(16,15,26,.55)' : v.panel, borderColor: v.line } }, h('s'), h('s', { style: { outline: '1.5px solid #e5534b' } }))),
        h('div', { class: 'th-name' }, th.label, h('span', { class: 'th-ver' }, th.since === '21' ? 'new' : `v${th.since}`)),
        h('div', { class: 'th-about' }, th.about),
        h('div', { class: 'th-acts' },
          h('button', { class: 'small' + (isDesign ? ' primary' : ''), title: 'Colours, design and layout', onclick: (e) => { e.stopPropagation(); setUi(themePatch(id, true)); } }, isDesign ? 'In use' : 'Use this look'),
          h('button', { class: 'small ghost' + (isColors ? ' on' : ''), title: 'Only these colours; keep your current design and layout', onclick: (e) => { e.stopPropagation(); setUi(colorsPatch(id)); } }, isColors ? 'Colours only' : 'Colours')));
    };
    const layoutCard = (id) => {
      const l = LAYOUTS[id];
      const pic = {
        guided: [h('i', { class: 'ly-side wide' }, h('b'), h('b'), h('b'), h('b'), h('b')), h('i', { class: 'ly-body' })],
        top: [h('i', { class: 'ly-top' }, h('b'), h('b'), h('b'), h('b')), h('i', { class: 'ly-body' })],
        icons: [h('i', { class: 'ly-side thin' }, h('b'), h('b'), h('b'), h('b'), h('b')), h('i', { class: 'ly-body' })],
        rail: [h('i', { class: 'ly-side' }, h('b'), h('b'), h('b'), h('b'), h('b')), h('i', { class: 'ly-body' })],
      }[id];
      return h('button', { class: 'th-card ly' + (ui.layout === id ? ' on' : ''), title: l.about, onclick: () => setUi({ layout: id }) },
        h('div', { class: 'ly-pic ' + id }, ...pic),
        h('div', { class: 'th-name' }, l.label, h('span', { class: 'th-ver' }, l.since === '11' ? 'new' : `v${l.since}`)),
        h('div', { class: 'th-about' }, l.about));
    };
    const main = ['deepam', 'lumen', 'stillwater', 'daylight'];
    const more = Object.keys(THEMES).filter((k) => !main.includes(k));
    return h('div', { class: 'appearance' },
      h('h3', { style: { marginTop: 0 } }, 'Look of this window'),
      h('p', { class: 'set-lead' }, 'Only changes this window and the remote on your phone. The projector look is in Design.'),
      h('div', { class: 'card' },
        h('div', { class: 'th-grid' }, ...main.map(themeCard)),
        h('details', { class: 'set-more' }, h('summary', {}, `More looks (${more.length})`), h('div', { class: 'th-grid' }, ...more.map(themeCard))),
        h('details', { class: 'set-more' }, h('summary', {}, `Menu layout — ${LAYOUTS[ui.layout]?.label || 'Guided'}`), h('div', { class: 'th-grid' }, ...Object.keys(LAYOUTS).map(layoutCard))),
        h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '8px' } }, '“Use this look” sets the colours, the design and the menu layout. “Colours” keeps your current design.')),
      h('h3', {}, 'Colour, size & spacing'),
      h('div', { class: 'card' },
        h('div', { class: 'ap-grid' },
          h('div', {}, h('label', {}, 'Accent colour'),
            h('div', { class: 'row wrap' }, ...Object.entries(ACCENTS).map(([n, c]) => h('button', { class: 'acc-dot' + (ui.accent.toLowerCase() === c ? ' on' : ''), title: n, 'aria-label': n, style: { '--c': c }, onclick: () => setUi({ accent: c }) })), custom)),
          h('div', {}, h('label', {}, 'Spacing'), seg([['compact', 'Compact'], ['cosy', 'Comfortable']], ui.density, (v) => setUi({ density: v }))),
          h('div', {}, h('label', {}, 'Size of everything'), slider(0.8, 1.3, 0.05, ui.zoom, (v) => `${Math.round(v * 100)}%`, (v) => setUiSoon({ zoom: v }))),
          h('div', {}, h('label', {}, 'Corner roundness'), slider(0, 18, 1, ui.radius, (v) => `${v}px`, (v) => setUiSoon({ radius: v }))),
          h('div', {}, h('label', {}, 'Preview / live panel width'), slider(280, 620, 10, ui.monitorsWidth, (v) => `${v}px`, (v) => setUiSoon({ monitorsWidth: v }))),
          ui.layout === 'top' ? null : h('div', {}, h('label', {}, 'Menu bar'), seg([['left', 'Left'], ['right', 'Right']], ui.rail, (v) => setUi({ rail: v }))),
          h('div', {}, h('label', {}, 'Preview / live panel'), seg([['right', 'Right'], ['left', 'Left']], ui.monitorsSide, (v) => setUi({ monitorsSide: v }))),
          h('div', {}, h('label', { class: 'inline', title: 'For older or slower computers. The projector still shows everything as designed.' }, h('input', { type: 'checkbox', checked: !!ui.lite, onchange: (e) => setUi({ lite: e.target.checked }) }), 'Smooth mode for slower computers')),
            h('div', { class: 'dim', style: { fontSize: '11.5px' } }, 'Still previews, no glass, no animation here. The projector is not affected.')),
          h('div', {}, h('label', {}, 'Wallpaper behind the panels'),
            h('div', { class: 'row wrap' }, ...Object.entries(WALLPAPERS).map(([k, w]) => h('button', { class: 'wall-sw' + (ui.wallpaper === k ? ' on' : ''), title: w.label, style: { background: w.css }, onclick: () => setUi({ wallpaper: k }) }, w.label))),
          h('div', {}, h('label', { class: 'inline', title: THEMES[ui.theme]?.light ? 'Glass is for the dark looks' : '' }, h('input', { type: 'checkbox', checked: ui.glass, disabled: !!THEMES[ui.theme]?.light, onchange: (e) => setUi({ glass: e.target.checked, wallpaper: e.target.checked && ui.wallpaper === 'theme' ? 'dusk' : ui.wallpaper }) }), 'Frosted glass panels'),
            slider(0, 1, 0.05, ui.glassStrength, (v) => (v < 0.3 ? 'subtle' : v < 0.7 ? 'medium' : 'clear'), (v) => setUiSoon({ glassStrength: v })))),
        h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'dim', style: { fontSize: '11.5px' } }, 'Wallpaper and glass work best with Lumen and older looks.'), h('span', { class: 'sp' }),
          h('button', { class: 'small ghost', onclick: () => set({ ui: { ...UI_DEFAULTS } }, true) }, 'Reset appearance'))));
  }

  function simpleModeCard() {
    return h('div', { class: 'card' },
      check('Simple mode — large Previous / Next buttons, fewer controls', 'simpleMode', 'Hides the other screens and the library. Use the run sheet and cue list to choose what to show, then the big Previous and Next buttons. Press “Exit simple mode” in the corner to return to the full controls.'),
      check('Never shrink slide text below a set size', 'minTextOn', 'Keeps the words on the projector large enough to read. Long lines wrap onto more lines instead of getting smaller.'),
      select('Smallest slide text (on a 1920-wide screen)', 'minTextSize', [[40, '40 px – small'], [50, '50 px'], [60, '60 px – recommended'], [70, '70 px'], [80, '80 px – large'], [100, '100 px – very large'], [120, '120 px – huge']]));
  }

  // ------------------------------------------------------------------ Screens & streaming
  async function screensSection() {
    const s = ctx.settings;
    const displays = await ctx.api.displays.list();
    const u = ctx.info.urls;
    const dispOpts = [['', 'Automatic (second screen)'], ...displays.map((d) => [String(d.id), `${d.label} · ${d.size}${d.primary ? ' · main' : ''}`])];
    body.append(
      h('h3', { style: { marginTop: 0 } }, 'Screens'),
      h('div', { class: 'card' },
        h('div', { class: 'split' },
          h('div', {}, select('Projector / TV screen', 'projectorDisplayId', dispOpts), h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { onclick: () => ctx.api.output.open('main', ctx.settings.projectorDisplayId) }, 'Open projector'), h('button', { onclick: () => ctx.api.output.close('main') }, 'Close'))),
          h('div', {}, select('Stage display (confidence monitor)', 'stageDisplayId', dispOpts), h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { onclick: () => ctx.api.output.open('stage', ctx.settings.stageDisplayId) }, 'Open stage display'), h('button', { onclick: () => ctx.api.output.close('stage') }, 'Close')))),
        h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('button', { onclick: () => ctx.testPattern(), title: 'Shows a grid, circles and colour bars on the projector and lower third, to line up and focus the projector' }, h('span', { class: 'ic', html: ico('grid') }), 'Test pattern on the screens'), h('span', { class: 'muted', style: { fontSize: '12px' } }, 'Line up and focus: the red line should just touch every edge.'))),
      h('h3', {}, 'Live streaming (OBS, vMix, Wirecast, Zoom via OBS)'),
      h('div', { class: 'card' },
        h('div', { class: 'muted', style: { margin: '0 0 8px', fontSize: '12px' } }, 'Add a “Browser source” at 1920×1080 with one of these addresses. The lower third is transparent; the stage view shows the clock, timer and next slide. Any browser on the network can open them too.'),
        ...[['Full screen', u.output], ['Lower third (transparent)', u.lower], ['Stage display', u.stage]].map(([l, url]) => h('div', { class: 'row', style: { margin: '3px 0' } }, h('span', { style: { width: '170px' } }, l), h('code', { class: 'grow' }, url), h('button', { class: 'small', onclick: () => { navigator.clipboard.writeText(url); ctx.toast('Copied'); } }, 'Copy'))),
        h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '6px' } }, `On this computer use http://127.0.0.1:${u.local.split(':').pop()}/… instead. NDI: use OBS with the obs-ndi plugin to send any of these sources over NDI.`)));
    // transition
    const tr = cleanTransition(s.transition);
    const trType = h('select', {}, ...Object.entries(TRANSITIONS).map(([v, l]) => h('option', { value: v, selected: tr.type === v }, l)));
    const trMs = h('input', { type: 'range', min: 0, max: 2000, step: 50, value: tr.ms, style: { width: '200px' }, title: 'Transition length in milliseconds' });
    const trOut = h('span', { class: 'muted mono', style: { minWidth: '60px' } }, `${tr.ms} ms`);
    const saveTr = async (ms) => { trOut.textContent = `${ms} ms`; await set({ transition: { type: trType.value, ms } }); ctx.sendLive(); };
    const saveTrSoon = debounce((ms) => saveTr(ms), 120);
    trMs.addEventListener('input', () => { trOut.textContent = `${trMs.value} ms`; saveTrSoon(+trMs.value); });
    trMs.addEventListener('change', () => saveTr(+trMs.value));
    trType.addEventListener('change', () => saveTr(+trMs.value));
    const trQuick = h('div', { class: 'row wrap', style: { gap: '5px', marginTop: '6px' } }, ...Object.entries(TRANSITION_PRESETS).map(([name, ms]) => h('button', { class: 'small', onclick: async () => { trMs.value = ms; await saveTr(ms); } }, `${name[0].toUpperCase() + name.slice(1)} · ${ms} ms`)));
    body.append(h('h3', {}, 'Transition between slides'),
      h('div', { class: 'card' },
        h('div', { class: 'split' }, h('div', {}, h('label', {}, 'Style'), trType), h('div', {}, h('label', {}, 'Length'), h('div', { class: 'row' }, trMs, trOut), trQuick)),
        h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '6px' } }, 'How the next slide comes in on the projector, stage display and OBS output. Choose Cut to change at once. The same control is in Show → Looks.')));
  }

  // ------------------------------------------------------------------ Speech & AI
  function speechSection() {
    const s = ctx.settings;
    const liveLocal = (s.asrLocal || 'live') !== 'whisper';
    // English → Malayalam captions exist only in Live Beam AI while it runs on this computer
    // (Whisper and the cloud engine have no Malayalam output).
    const cloudSpeech = s.asrEngine === 'cloud' || (s.asrEngine === 'auto' && !!s.speechCloudReady);
    const CAPTIONS = [['off', 'Off'], ['original', 'What is said (same language)'], ['english', 'Translate Malayalam speech to English'], ['malayalam', 'Translate English speech to Malayalam']];
    const captionOpts = liveLocal && !cloudSpeech ? CAPTIONS : CAPTIONS.filter(([v]) => v !== 'malayalam');
    // ---- Speech
    body.append(h('h3', { style: { marginTop: 0 } }, 'Speech (live listening)'),
      h('div', { class: 'card' },
        h('div', { class: 'split' },
          select('Sermon language', 'speechLang', [['ml', 'മലയാളം (Malayalam)'], ['en', 'English'], ['auto', 'Auto-detect / mixed Malayalam-English']]),
          select('Speech engine on this computer', 'asrLocal', [['live', 'Live Beam AI · streaming, works on any CPU (recommended)'], ['whisper', 'Whisper · older built-in model']], async () => {
            // English → Malayalam captions exist only in Live Beam AI; Whisper has no Malayalam output.
            if (ctx.settings.asrLocal === 'whisper' && ctx.settings.captions === 'malayalam') await set({ captions: 'off' }, true);
          })),
        liveLocal
          ? h('div', { class: 'split' },
            select('Live captions on lower third', 'captions', captionOpts),
            select('Hum & room noise', 'liveDenoise', [['auto', 'Automatic · removes hum, denoise only when hum is heard'], ['off', 'Off · hum filter stays on'], ['on', 'Always denoise · loudspeaker rooms']]))
          : h('div', { class: 'split' },
            select('Speech model', 'asrModel', ASR_MODELS),
            select('Run on', 'asrDevice', [['auto', 'Automatic (graphics card if available)'], ['webgpu', 'Graphics card (WebGPU)'], ['wasm', 'Processor (CPU)']])),
        !liveLocal ? select('Live captions on lower third', 'captions', captionOpts) : null,
        h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '8px' } }, s.asrEngine !== 'local' && s.speechCloudReady
          ? 'The engine chosen above is used automatically whenever the internet or the cloud service is unavailable.'
          : liveLocal
            ? 'Live Beam AI runs on the processor — no graphics card needed. Malayalam, English and caption models download once (about 200 MB for Malayalam with captions, about 870 MB with English or auto) and then work offline; audio never leaves this computer. Words appear while the preacher speaks, without waiting for a pause. English speech in Auto / mixed mode takes a moment longer on the first words of a phrase.'
            : 'Speech is processed on this computer; audio never leaves it. Small and Base are built in and work offline; Large v3 Turbo and Moonshine download once. For the best Malayalam without a strong graphics card, try Live Beam AI or the free cloud engine below.')),
      h('h3', {}, 'Faster, stronger recognition (free cloud engine)'),
      h('div', { class: 'card' },
        select('Speech engine', 'asrEngine', [['auto', 'Automatic · cloud when a speech key is saved, otherwise this computer'], ['cloud', 'Cloud · better Malayalam; starts after a pause; Malayalam → English captions only'], ['local', 'This computer only · Live Beam AI: words while speaking, both caption directions, offline']], async () => {
          const s2 = ctx.settings;
          if (s2.captions === 'malayalam' && (s2.asrEngine === 'cloud' || (s2.asrEngine === 'auto' && !!s2.speechCloudReady))) await set({ captions: 'off' }, true);
        }),
        h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '6px' } },
          s.asrEngine === 'local' ? (liveLocal ? 'Using this computer: Live Beam AI streams words while the person speaks, in Malayalam, English or both, and makes captions in both directions. Live Beam shows “Listening · Live Beam AI”.' : 'Using this computer. Live Beam shows “Listening · CPU” or “GPU”.')
            : s.speechCloudReady ? `${s.speechKeyFrom === 'ai' ? `✓ Using your ${s.speechService} key from the AI section.` : `✓ Cloud engine ready (${s.speechService}).`} The cloud engine starts each phrase after a short pause and can only make Malayalam → English captions.${liveLocal ? ' For words while someone speaks and both caption directions, set Speech engine to “This computer only”.' : ''}`
            : s.speechAiProvider ? `Your ${({ anthropic: 'Claude', deepseek: 'DeepSeek', xai: 'xAI Grok', ollama: 'Ollama', custom: 'AI' })[s.speechAiProvider] || 'AI'} key can’t turn speech into text, so listening runs on this computer. Add a free Groq key below for fast listening; your AI key keeps working for slides and summaries.`
            : 'No key yet, so speech runs on this computer. A Groq, OpenAI, Gemini, Mistral or OpenRouter key (here or in the AI section) turns on the fast cloud engine; Groq’s is free and the fastest.'),
        s.asrEngine !== 'local' ? (() => {
          const key = h('input', { type: 'password', placeholder: s.hasCloudAsrKey ? 'Key saved — paste a new one to replace it' : s.speechKeyFrom === 'ai' ? 'Optional: the AI section’s Groq key is used. Paste a separate key here to use that instead' : 'Paste your API key (starts with gsk_)' });
          const status = h('span', { class: 'muted' });
          return h('div', {},
            h('label', {}, 'API key'),
            h('div', { class: 'row' }, key,
              h('button', { onclick: async () => { if (!key.value.trim()) return; await set({ cloudAsrKey: key.value.trim() }, true); ctx.toast('Key saved (encrypted on this computer)'); } }, 'Save key'),
              s.hasCloudAsrKey ? h('button', { onclick: () => set({ cloudAsrKey: '' }, true) }, 'Remove') : null),
            h('div', { class: 'row wrap', style: { marginTop: '8px' } },
              h('button', { onclick: () => ctx.api.app.openExternal('https://console.groq.com/keys') }, 'Get a free key ↗'),
              h('button', { onclick: async () => {
                status.textContent = 'Testing…';
                // one second of a quiet tone: checks the address and key without needing a microphone
                const a = new Float32Array(16000); for (let i = 0; i < a.length; i++) a[i] = Math.sin(i / 8) * 0.02;
                try { const r = await ctx.api.asr.cloud({ audio: a, language: 'en' }); if (r?.error) throw new Error(r.error.message); status.textContent = `✓ Connected (${r.ms} ms)`; } catch (e) { status.textContent = `✗ ${String(e.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`; }
              } }, 'Test connection'), status),
            h('details', { style: { marginTop: '10px' } }, h('summary', { class: 'muted' }, 'Advanced: use another OpenAI-compatible speech server'),
              h('div', { class: 'split' }, text('Server address', 'cloudAsrUrl', { placeholder: 'https://api.groq.com/openai/v1' }), text('Model', 'cloudAsrModel', { placeholder: 'whisper-large-v3-turbo' })),
              h('div', { class: 'dim', style: { fontSize: '11.5px' } }, 'For example a faster-whisper or whisper.cpp server on a computer with a graphics card in your church network (address like http://192.168.1.20:8000/v1). No key is needed for your own server.')),
            h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '8px' } }, 'Privacy: in cloud mode each spoken phrase is sent to the speech service to be written out, then the text comes back. Groq’s free plan covers several hours of speech a day; if it asks to slow down, or the internet drops, the built-in model fills in automatically. A paid Groq plan removes the slow-downs.'));
        })() : null));
    // ---- AI
    body.append(h('h3', { id: 'ai' }, 'AI features (optional)'), aiCard());
  }

  function aiCard() {
    const s = ctx.settings;
    const card = h('div', { class: 'card' }, h('div', { class: 'muted' }, 'Loading…'));
    ctx.api.ai.providers().then((P) => {
      const cur = s.aiProvider || s.aiDetected || '';
      const prov = h('select', {}, h('option', { value: '' }, 'Choose automatically from the key'), ...Object.entries(P).map(([k, v]) => h('option', { value: k }, v.label)));
      prov.value = s.aiProvider || '';
      const info = () => P[prov.value || cur] || {};
      const key = h('input', { type: 'password', placeholder: s.hasAiKey ? 'Key saved — paste a new one to replace it' : 'Paste an API key from any AI service' });
      const model = h('input', { type: 'text', value: s.aiModel || '', placeholder: 'Automatic (a good model for the service)', list: 'aiModelList' });
      const models = h('datalist', { id: 'aiModelList' });
      const base = h('input', { type: 'text', value: s.aiBaseUrl || '', placeholder: info().base || 'https://…/v1' });
      const status = h('span', { class: 'muted' });
      const getKey = h('button', { onclick: () => info().keyUrl && ctx.api.app.openExternal(info().keyUrl) }, 'Get a key ↗');
      const syncHints = () => {
        const p = info();
        base.placeholder = p.base || 'https://your-server/v1';
        getKey.disabled = !p.keyUrl;
        baseRow.style.display = ['ollama', 'custom'].includes(prov.value) || s.aiBaseUrl ? '' : 'none';
      };
      // pasting a key picks the matching service
      key.addEventListener('input', () => {
        const k = key.value.trim();
        const guess = /^sk-ant-/.test(k) ? 'anthropic' : /^sk-or-/.test(k) ? 'openrouter' : /^AIza/.test(k) ? 'gemini' : /^gsk_/.test(k) ? 'groq' : /^xai-/.test(k) ? 'xai' : /^sk-/.test(k) && !['deepseek', 'custom'].includes(prov.value) ? 'openai' : '';
        if (guess && prov.value !== guess) { prov.value = guess; syncHints(); status.textContent = `Looks like a ${P[guess].label} key`; }
      });
      prov.onchange = syncHints;
      const baseRow = h('div', {}, h('label', {}, 'Server address (only for Ollama, other servers, or a proxy)'), base);
      const save = async () => {
        const patch = { aiProvider: prov.value, aiModel: model.value.trim(), aiBaseUrl: base.value.trim() };
        if (key.value.trim()) patch.aiKey = key.value.trim();
        await ctx.api.settings.set(patch); await ctx.reloadSettings();
        key.value = ''; key.placeholder = 'Key saved — paste a new one to replace it';
      };
      card.innerHTML = '';
      card.append(
        h('div', { class: 'muted', style: { fontSize: '12px' } }, 'AI slide design, sermon summaries for the congregation and song translation. Use a key from Anthropic Claude, OpenAI (ChatGPT), Google Gemini, Groq, OpenRouter, Mistral, DeepSeek or xAI Grok — or a model running on this computer with Ollama (no key, works offline), or any OpenAI-compatible server. Gemini and Groq have free plans. Everything else in the app works without AI. Keys are stored encrypted on this computer.'),
        h('div', { class: 'split', style: { marginTop: '8px' } }, h('div', {}, h('label', {}, 'AI service'), prov), h('div', {}, h('label', {}, 'Model'), model, models)),
        h('label', {}, 'API key'), h('div', { class: 'row' }, h('div', { class: 'grow' }, key), getKey),
        baseRow,
        h('div', { class: 'row wrap', style: { marginTop: '10px' } },
          h('button', { class: 'primary', onclick: async () => { await save(); ctx.toast('AI settings saved'); } }, 'Save'),
          h('button', { onclick: async () => {
            await save(); status.textContent = 'Testing…';
            try { const r = await ctx.api.ai.test(); status.textContent = `✓ Working — ${P[r.provider]?.label || r.provider}, model ${r.model} (${(r.ms / 1000).toFixed(1)} s)`; }
            catch (e) { status.textContent = `✗ ${String(e.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`; }
          } }, 'Save & test'),
          h('button', { onclick: async () => {
            await save(); status.textContent = 'Getting the model list…';
            try { const ids = await ctx.api.ai.models(); models.innerHTML = ''; ids.forEach((id) => models.append(h('option', { value: id }))); status.textContent = `${ids.length} models available — click the Model box to choose one`; }
            catch (e) { status.textContent = `✗ ${String(e.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`; }
          } }, 'List models'),
          s.hasAiKey ? h('button', { onclick: async () => { await set({ aiKey: '', anthropicKey: '' }, true); ctx.toast('Key removed'); } }, 'Remove key') : null),
        h('div', { style: { marginTop: '6px' } }, status),
        select('Language for AI slides & summaries', 'aiLanguage', [['en', 'English'], ['ml', 'മലയാളം'], ['both', 'English + മലയാളം']]));
      syncHints();
    });
    return card;
  }

  // ------------------------------------------------------------------ Bible & songs
  function bibleSection() {
    const s = ctx.settings;
    const versions = ctx.bibleInfo?.length ? ctx.bibleInfo : [{ id: 'MAL1910', name: 'മലയാളം – സത്യവേദപുസ്തകം 1910' }, { id: 'KJV', name: 'English – King James Version' }];
    const verOpts = versions.map((b) => [b.id, b.name]);
    const customVersions = versions.filter((b) => b.custom);
    const cleanErr = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    body.append(h('h3', { style: { marginTop: 0 } }, 'Scripture detection'),
      h('div', { class: 'card' },
        check('Find verses that are quoted or paraphrased without a reference', 'paraphraseDetect', 'Matches the spoken words against the Bible text (Malayalam and English).'),
        check('Find verses by meaning (semantic search)', 'semanticDetect', 'Catches loose paraphrases such as “the passage about the armour of God”. Needs a one-time index build below.'),
        h('div', { class: 'row', style: { marginLeft: '24px' } }, (() => {
          const st = h('span', { class: 'muted', style: { fontSize: '12px' } });
          const upd = (x = ctx.semantic.status()) => { st.textContent = x.building ? `Building… ${x.progress}%` : x.ready ? `Index ready (${x.bible})` : 'No index yet'; };
          offs.push(ctx.on('semantic', upd)); upd();
          return h('span', {}, h('button', { class: 'small', onclick: () => ctx.semantic.build(ctx.settings.primaryBible).catch((e) => ctx.toast(e.message, true)) }, 'Build index for primary Bible'), ' ', st);
        })()),
        check('Detect Greek/Hebrew word studies', 'lexiconDetect', '“The Greek word agape…” shows the Strong’s entry in the detections list.'),
        check(t('autoBeam'), 'autoBeam', 'When on, references spoken with chapter and verse go straight to the screen.'),
        h('div', { class: 'split' }, select('Primary Bible', 'primaryBible', verOpts),
          select('Second Bible (shown underneath)', 'secondaryBible', [['', 'None'], ...verOpts])),
        check('Show both versions together in the Bible reader', 'showParallel', 'On the projector, Bible verses always show English and Malayalam together: the second version above, or the other built-in Bible when none is chosen.'),
        h('div', { style: { marginTop: '10px', paddingTop: '9px', borderTop: '1px solid var(--line)' } },
          h('b', {}, 'Bible versions'),
          h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '3px' } }, 'Import any Bible version to use it as the main Bible or the second Bible. Accepted files: JSON, Zefania XML, OSIS XML, or a plain text, CSV or TSV table with Book, Chapter, Verse and Text columns.'),
          customVersions.length
            ? h('div', { style: { marginTop: '6px' } }, ...customVersions.map((b) => h('div', { class: 'row', style: { margin: '3px 0' } },
              h('span', { class: 'grow ml' }, b.name, h('span', { class: 'muted', style: { fontSize: '12px' } }, ` · ${b.lang === 'ml' ? 'Malayalam' : 'English'}${b.verses ? ` · ${b.verses.toLocaleString()} verses` : ''}`)),
              h('button', { class: 'small danger', onclick: async () => { if (!confirm(`Remove “${b.name}”?`)) return; await ctx.deleteBible(b.id); ctx.toast('Removed'); draw(); } }, 'Remove'))))
            : h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '6px' } }, 'No imported versions yet.'),
          h('div', { class: 'row', style: { marginTop: '8px' } },
            h('button', { onclick: async () => {
              try { const r = await ctx.importBible(); if (r) { ctx.toast(`Added “${r.name}” — choose it above to use it`); draw(); } }
              catch (e) { ctx.toast(cleanErr(e), true); }
            } }, 'Import Bible version…')))));
    body.append(h('h3', {}, 'Songs'),
      h('div', { class: 'card' },
        check('Follow the singing and turn lyric slides automatically', 'songFollow'),
        check('Show song credits footer (title, author, CCLI)', 'songFooter'),
        h('div', { class: 'split' }, text('CCLI licence number', 'ccliLicense'), select('Default lines per slide', 'linesPerSlide', [['0', 'Automatic'], ['2', '2'], ['4', '4'], ['6', '6'], ['8', '8']]))));
  }

  // ------------------------------------------------------------------ Church & remote
  function churchSection() {
    const s = ctx.settings;
    const u = ctx.info.urls;
    const syncDesc = h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '4px' } }, '');
    const syncState = h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, '');
    const showSync = (st) => {
      const cur = st || ctx.syncStatus || {};
      const folder = cur.folder || ctx.settings.syncFolder || '';
      syncDesc.textContent = folder ? `Shared folder: ${folder}` : 'No shared folder chosen yet. Choose a folder that both computers can open.';
      if (!(cur.enabled ?? ctx.settings.syncEnabled)) syncState.textContent = 'Sync is off.';
      else if (cur.ok === true) syncState.textContent = `Last synced at ${new Date(cur.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${cur.counts ? ` — ${cur.counts.songs} songs, ${cur.counts.presentations + cur.counts.services} slides & plans` : ''}.`;
      else if (cur.ok === false) syncState.textContent = `Sync failed: ${cur.error || 'unknown error'}`;
      else syncState.textContent = 'Ready — press “Sync now”.';
    };
    offs.push(ctx.on('sync-status', (st) => showSync(st)));
    body.append(h('h3', { style: { marginTop: 0 } }, 'Church'),
      h('div', { class: 'card' },
        h('div', { class: 'split' }, text('Church name', 'churchName'), text('Logo text (shown with the Logo button)', 'logoText')),
        h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { onclick: async () => { const n = await ctx.api.media.add(); if (n[0]) set({ logoImage: n[0] }, true); } }, s.logoImage ? 'Change logo image' : 'Choose logo image'), s.logoImage ? h('button', { onclick: () => set({ logoImage: '' }, true) }, 'Remove logo image') : null)),
      h('h3', { id: 'remote' }, 'Phone remote & network'),
      h('div', { class: 'card' },
        h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '16px' } },
          h('div', { class: 'qr' }, h('img', { src: `${u.local}/api/qr?text=${encodeURIComponent(u.remote)}` })),
          h('div', { class: 'grow' }, h('b', {}, 'Phone remote'), h('div', {}, u.remote), h('div', { class: 'muted', style: { fontSize: '12px' } }, 'Scan with a phone on the same Wi-Fi. Next/previous, black, clear, detected verses, stage messages and timers.'),
            text('Remote PIN', 'remotePin'),
            h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '6px' } }, `Network addresses: ${u.ips.join(', ') || 'none (offline)'}. If phones cannot connect, allow Deepam Suite through the Windows Defender firewall / macOS firewall when asked.`)))),
      h('h3', {}, 'Sync with another computer'),
      h('div', { class: 'card' },
        check('Sync songs and plans with another computer', 'syncEnabled', 'Choose a shared folder that both computers can open — OneDrive, Google Drive, Dropbox, a church network drive or a USB drive. Songs, presentations and service plans are merged both ways; the newest edit wins.'),
        h('div', { class: 'row wrap', style: { marginTop: '8px' } },
          h('button', { onclick: async () => {
            try {
              const r = await ctx.api.sync.chooseFolder();
              if (!r) return;
              ctx.syncStatus = r.status;
              await ctx.reloadSettings();
              draw();
              ctx.toast('Sync folder chosen — songs and plans are syncing');
            } catch (e) { ctx.toast(String(e.message || e), true); }
          } }, 'Choose shared folder…'),
          h('button', { onclick: async () => {
            try { const r = await ctx.api.sync.now(); ctx.syncStatus = r; showSync(r); ctx.toast(r?.ok ? 'Synced with the shared folder' : (r?.error || 'Sync failed'), !r?.ok); }
            catch (e) { ctx.toast(String(e.message || e), true); }
          } }, 'Sync now')),
        syncDesc, syncState));
    showSync();
    ctx.api.sync.status().then((st) => { ctx.syncStatus = st; if (active === 'church') showSync(st); }).catch(() => {});
  }

  // ------------------------------------------------------------------ Data & about
  function dataSection() {
    const s = ctx.settings;
    // Picture projector defaults (still editable here for quick changes; the designer has the full set)
    const th = { ...DEFAULT_THEME, ...s.theme };
    const preset = h('select', { onchange: () => { if (preset.value !== '') set({ theme: THEME_PRESETS[+preset.value] }, true); } }, h('option', { value: '' }, 'Apply a preset…'), ...THEME_PRESETS.map((p, i) => h('option', { value: i }, p.name)));
    const setTheme = (patch) => set({ theme: { ...ctx.settings.theme, ...patch } });
    const font = (key) => { const f = h('select', { onchange: () => setTheme({ [key]: f.value }) }, ...Object.keys(FONT_STACKS).map((k) => h('option', { value: k }, k))); f.value = th[key]; return f; };
    const color = (key, val) => { const i = h('input', { type: 'color', value: val }); i.addEventListener('input', debounce(() => setTheme({ [key]: i.value }), 200)); return i; };
    const bgColor = (key) => { const i = h('input', { type: 'color', value: th.bg[key] || '#000000' }); i.addEventListener('input', debounce(() => setTheme({ bg: { ...ctx.settings.theme.bg, [key]: i.value } }), 200)); return i; };
    const bgType = h('select', { onchange: () => setTheme({ bg: { ...ctx.settings.theme.bg, type: bgType.value } }) }, ...['color', 'gradient', 'image', 'video'].map((x) => h('option', { value: x }, x)));
    bgType.value = th.bg.type;
    const range = (key, min, max, step = 1) => { const r = h('input', { type: 'range', min, max, step, value: th[key] }); const v = h('span', { class: 'muted' }, th[key]); r.addEventListener('input', debounce(() => { v.textContent = r.value; setTheme({ [key]: +r.value }); }, 120)); return h('div', { class: 'row' }, r, v); };
    const align = h('select', { onchange: () => setTheme({ align: align.value }) }, ...['center', 'left', 'right'].map((x) => h('option', { value: x }, x))); align.value = th.align;
    const refPos = h('select', { onchange: () => setTheme({ refPosition: refPos.value }) }, h('option', { value: 'bottom' }, 'Reference below'), h('option', { value: 'top' }, 'Reference above')); refPos.value = th.refPosition;
    const media = h('div', { class: 'row wrap' });
    const loadMedia = async () => {
      media.innerHTML = '';
      for (const m of await ctx.api.media.list()) {
        const isVid = /\.(mp4|webm|mov)$/i.test(m);
        media.append(h('div', { style: { position: 'relative' } },
          isVid ? h('video', { src: ctx.mediaBase + m, muted: true, style: { width: '104px', height: '60px', objectFit: 'cover', borderRadius: '6px', cursor: 'pointer', border: th.bg.src === m ? '2px solid var(--accent)' : '2px solid transparent' }, onclick: () => setTheme({ bg: { ...ctx.settings.theme.bg, type: 'video', src: m } }).then(draw) })
            : h('img', { src: ctx.mediaBase + m, style: { width: '104px', height: '60px', objectFit: 'cover', borderRadius: '6px', cursor: 'pointer', border: th.bg.src === m ? '2px solid var(--accent)' : '2px solid transparent' }, onclick: () => setTheme({ bg: { ...ctx.settings.theme.bg, type: 'image', src: m } }).then(draw) }),
          h('button', { class: 'small ghost', style: { position: 'absolute', top: '0', right: '0' }, 'aria-label': 'Remove', onclick: async () => { await ctx.api.media.delete(m); loadMedia(); } }, h('span', { class: 'ic', html: ico('x') }))));
      }
      media.append(h('button', { onclick: async () => { await ctx.api.media.add(); loadMedia(); } }, '+ Add image / video'));
    };
    loadMedia();
    body.append(h('h3', { style: { marginTop: 0 } }, 'Projector look (quick changes)'),
      h('div', { class: 'card' },
        h('div', { class: 'row' }, preset, h('span', { class: 'muted' }, `Current: ${th.name || 'custom'}`)),
        h('div', { class: 'split' }, h('div', {}, h('label', {}, 'English font'), font('fontFamily')), h('div', {}, h('label', {}, 'Malayalam font'), font('mlFontFamily'))),
        h('div', { class: 'split' }, h('div', {}, h('label', {}, 'Largest text size'), range('maxFontSize', 40, 140)), h('div', {}, h('label', {}, 'Margin'), range('padding', 30, 240, 5))),
        h('div', { class: 'row wrap', style: { marginTop: '8px' } },
          h('span', {}, 'Text'), color('color', th.color), h('span', {}, 'Accent'), color('accent', th.accent),
          h('span', {}, 'Background'), bgType, bgColor('color'), bgColor('color2'),
          h('span', {}, 'Dim media'), (() => { const r = h('input', { type: 'range', min: 0, max: 0.9, step: 0.05, value: th.bg.dim, style: { width: '90px' } }); r.addEventListener('input', debounce(() => setTheme({ bg: { ...ctx.settings.theme.bg, dim: +r.value } }), 120)); return r; })(),
          align, refPos),
        h('div', { class: 'row wrap' },
          (() => { const cb = h('input', { type: 'checkbox', checked: th.shadow, onchange: () => setTheme({ shadow: cb.checked }) }); return h('label', { class: 'inline' }, cb, 'Text shadow'); })(),
          (() => { const cb = h('input', { type: 'checkbox', checked: th.uppercase, onchange: () => setTheme({ uppercase: cb.checked }) }); return h('label', { class: 'inline' }, cb, 'UPPERCASE English'); })()),
        h('div', { class: 'row', style: { marginTop: '6px' } }, h('span', { class: 'sp' }), h('button', { class: 'small', onclick: () => ctx.show('design') }, 'Open the full designer')),
        h('label', {}, 'Background media (click to use)'), media));
    body.append(h('h3', {}, 'Interface & data'),
      h('div', { class: 'card' },
        h('div', { class: 'split' }, select('Interface language', 'uiLang', [['en', 'English'], ['ml', 'മലയാളം']], () => location.reload()), h('div')),
        h('div', { class: 'row wrap', style: { marginTop: '10px' } },
          h('button', { onclick: async () => { const p = await ctx.api.backup.export(); if (p) ctx.toast(`Backup saved: ${p}`); } }, 'Back up everything…'),
          h('button', { onclick: async () => { try { if (await ctx.api.backup.import()) { ctx.toast('Restored'); setTimeout(() => location.reload(), 800); } } catch (e) { ctx.toast(e.message, true); } } }, 'Restore backup…'),
          h('button', { onclick: () => ctx.api.app.openDataFolder() }, 'Open data folder')),
        h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '10px' } }, `Deepam Suite ${ctx.info.version} · ${ctx.info.platform}/${ctx.info.arch} · data: ${ctx.info.userData}`),
        h('div', { class: 'dim', style: { fontSize: '11.5px' } }, 'Keyboard: → / Space next · ← previous · Enter show preview · B black · Esc clear slide · Shift+Esc clear all · F1 background · F2 slide · F3 overlays · F4 audio · L logo · Ctrl+F search · 1–9 switch tabs · Ctrl+Space converts Manglish in reference boxes · Ctrl/⌘+K quick search · ? all shortcuts')));
    body.append(h('h3', { id: 'about' }, 'About'),
      h('div', { class: 'card about-card row', style: { alignItems: 'center', gap: '14px' } },
        h('img', { src: '/build/icon.png', alt: '', style: { width: '56px', height: '56px', borderRadius: '12px' } }),
        h('div', { class: 'grow' },
          h('div', { style: { fontSize: '15px', fontWeight: 650 } }, `Deepam Suite ${ctx.info.version}`),
          h('div', { class: 'who muted' }, 'Made by Amiel Sam'),
          h('div', { class: 'muted', style: { fontSize: '12px' } }, 'Church presentation suite with live verse detection, songs, slides and congregation notes, built for Malayalam and English.'),
          h('div', { class: 'dim', style: { fontSize: '11.5px', marginTop: '4px' } }, `© ${new Date().getFullYear()} Amiel Sam. All rights reserved. Bible texts: Malayalam 1910 and KJV (public domain). Lexicon: Strong's (CC-BY-SA). Atelier slide pack artworks: The Met Open Access (CC0).`),
          h('div', { class: 'row wrap', style: { marginTop: '9px' } },
            h('button', { onclick: () => ctx.showWhatsNew(true) }, 'Version history'),
            h('button', { onclick: () => ctx.checkForUpdate(true) }, 'Check for a new version'),
            h('button', { onclick: () => ctx.showShortcuts() }, 'Keyboard shortcuts (?)')),
          check('Tell me when a new version is out', 'updateCheck', 'Checks the download page at most once a day. Nothing is installed without you.'))));
  }

  async function draw() {
    offs.forEach((f) => f()); offs = [];
    drawNav();
    body.innerHTML = '';
    body.dataset.sec = active;
    try {
      if (active === 'look') {
        body.append(appearance(), h('h3', {}, 'Simple mode & readable text'), simpleModeCard());
      } else if (active === 'screens') await screensSection();
      else if (active === 'speech') speechSection();
      else if (active === 'bible') bibleSection();
      else if (active === 'church') churchSection();
      else dataSection();
    } catch (e) {
      body.append(h('div', { class: 'empty' }, `This page could not be drawn: ${e.message}`));
    }
  }

  goto = (arg) => {
    const sec = SECTION_OF[arg];
    if (!sec) return;
    active = sec;
    draw().then(() => { const el = document.getElementById(arg); if (el) el.scrollIntoView({ block: 'start' }); });
  };
  draw();
}

export function onShow(arg) { if (arg) goto?.(arg); }
export function unmount() { offs.forEach((f) => f()); offs = []; goto = null; }
