// One renderer for every surface: projector, stage display, OBS/vMix browser source, lower third and
// the operator's preview thumbnails. Frames are laid out at 1920x1080 and scaled to fit.

export const FONT_STACKS = {
  'Manjari': "'Manjari', 'Noto Sans Malayalam', 'Inter', sans-serif",
  'Noto Sans Malayalam': "'Noto Sans Malayalam', 'Inter', sans-serif",
  'Noto Serif Malayalam': "'Noto Serif Malayalam', Georgia, serif",
  'Inter': "'Inter', 'Noto Sans Malayalam', sans-serif",
  'Georgia': "Georgia, 'Noto Serif Malayalam', serif",
};

export const DEFAULT_THEME = {
  name: 'Classic Night',
  fontFamily: 'Inter',
  mlFontFamily: 'Manjari',
  maxFontSize: 86,
  minFontSize: 30,
  lineHeight: 1.32,
  color: '#ffffff',
  accent: '#ffcf6b',
  align: 'center',
  shadow: true,
  uppercase: false,
  padding: 110,
  bg: { type: 'gradient', color: '#0b1020', color2: '#1d2b55', src: '', dim: 0.35 },
  refPosition: 'bottom',
  lowerThirdBg: 'rgba(8, 12, 28, 0.82)',
  showParallel: true,
};

export const THEME_PRESETS = [
  DEFAULT_THEME,
  { ...DEFAULT_THEME, name: 'Pure Black', bg: { type: 'color', color: '#000000', color2: '#000000', src: '', dim: 0 }, accent: '#9ad0ff' },
  { ...DEFAULT_THEME, name: 'Sunrise', fontFamily: 'Georgia', mlFontFamily: 'Noto Serif Malayalam', bg: { type: 'gradient', color: '#3a1c32', color2: '#c0613b', src: '', dim: 0.2 }, accent: '#ffe6a8' },
  { ...DEFAULT_THEME, name: 'Light Paper', color: '#1c1c1c', accent: '#8a3b12', shadow: false, bg: { type: 'color', color: '#f6f1e7', color2: '#f6f1e7', src: '', dim: 0 } },
  { ...DEFAULT_THEME, name: 'Green Screen (key)', bg: { type: 'color', color: '#00b140', color2: '#00b140', src: '', dim: 0 } },
];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Colour per song section type, used on slide thumbnails and the song editor. */
export const GROUP_COLORS = { v: '#4c8dff', c: '#e5534b', p: '#e8913a', b: '#a371f7', t: '#3fb950', i: '#8a96a8', e: '#8a96a8', o: '#6e7b8f' };

export const OVERLAY_POSITIONS = {
  tl: 'Top left', tr: 'Top right', bl: 'Bottom left', br: 'Bottom right', top: 'Top bar', lower: 'Lower third', center: 'Centre', full: 'Full screen',
};

export const TRANSITIONS = { fade: 'Fade', slide: 'Slide', zoom: 'Zoom', none: 'Cut (no transition)' };

/** Seconds -> "m:ss" or "h:mm:ss". */
export function formatClock(sec) {
  const neg = sec < 0;
  const a = Math.abs(Math.round(sec));
  const hh = Math.floor(a / 3600), mm = Math.floor((a % 3600) / 60), ss = a % 60;
  const body = hh ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
  return (neg ? '-' : '') + body;
}

/**
 * A running or paused timer as the outputs need it: {end} counts down, {start} counts up,
 * {text} is a frozen (paused) value.
 */
export function timerAttrs(t) {
  if (!t) return '';
  if (t.text != null) return `data-frozen="1"`;
  if (t.end) return `data-timer="${t.end}"`;
  if (t.start) return `data-up="${t.start}"`;
  return '';
}

function isMl(s) { return /[ഀ-ൿ]/.test(s || ''); }

function fontFor(theme, text) {
  return FONT_STACKS[isMl(text) ? theme.mlFontFamily : theme.fontFamily] || FONT_STACKS.Inter;
}

function bgHtml(theme, mediaBase = '', override = null) {
  const bg = override || theme.bg || {};
  let inner = '';
  if (bg.type === 'image' && bg.src) inner = `<div class="bg-media" style="background-image:url('${esc(mediaBase + bg.src)}')"></div>`;
  else if (bg.type === 'video' && bg.src) inner = `<video class="bg-media" src="${esc(mediaBase + bg.src)}" autoplay muted loop playsinline></video>`;
  const base = bg.type === 'gradient' ? `linear-gradient(135deg, ${bg.color}, ${bg.color2})` : (bg.color || '#000');
  const dim = (bg.type === 'image' || bg.type === 'video') && bg.dim ? `<div class="bg-dim" style="opacity:${bg.dim}"></div>` : '';
  return `<div class="bg" style="background:${base}">${inner}${dim}</div>`;
}

function textStyle(theme, text, extra = '') {
  return `font-family:${fontFor(theme, text)};color:${theme.color};text-align:${theme.align};line-height:${theme.lineHeight};` +
    `${theme.shadow ? 'text-shadow:0 3px 14px rgba(0,0,0,.65), 0 1px 2px rgba(0,0,0,.8);' : ''}` +
    `${theme.uppercase && !isMl(text) ? 'text-transform:uppercase;' : ''}${extra}`;
}

function linesHtml(lines) {
  return lines.map((l) => `<div class="ln">${esc(l)}</div>`).join('');
}

/** Body markup for a content item (no background). */
export function contentHtml(kind, c, theme, opts = {}) {
  if (!c) return '';
  const max = opts.maxFontSize || theme.maxFontSize;
  const fit = `data-fit="${max}" data-minfit="${theme.minFontSize}"`;
  switch (kind) {
    case 'scripture': {
      const main = (c.verses || []).map((v) => (c.verses.length > 1 ? `<sup>${v.v}</sup>` : '') + esc(v.text)).join(' ');
      const par = c.parallel && theme.showParallel ? (c.parallel || []).map((v) => (c.parallel.length > 1 ? `<sup>${v.v}</sup>` : '') + esc(v.text)).join(' ') : '';
      const ref = `<div class="ref" style="color:${theme.accent};font-family:${fontFor(theme, c.ref)}">${esc(c.ref)}${c.version ? ` <span class="ver">${esc(c.version)}</span>` : ''}</div>`;
      const body = `<div class="fit-box" ${fit}>` +
        `<div class="txt" style="${textStyle(theme, main)}">${main}</div>` +
        (par ? `<div class="txt par" style="${textStyle(theme, par, 'margin-top:.6em;opacity:.92')}">${par}</div>` : '') +
        `</div>`;
      return theme.refPosition === 'top' ? ref + body : body + ref;
    }
    case 'song': {
      const tr = c.translation && c.translation.length ? `<div class="txt par" style="${textStyle(theme, c.translation.join(' '), 'margin-top:.5em;opacity:.85;font-size:.72em')}">${linesHtml(c.translation)}</div>` : '';
      return `<div class="fit-box" ${fit}><div class="txt" style="${textStyle(theme, c.lines.join(' '))}">${linesHtml(c.lines || [])}</div>${tr}</div>` +
        (c.footer ? `<div class="footer" style="font-family:${fontFor(theme, c.footer)}">${esc(c.footer)}</div>` : '');
    }
    case 'slide': return slideHtml(c, theme, fit, opts);
    case 'text':
      return `<div class="fit-box" ${fit}><div class="txt" style="${textStyle(theme, c.body)}">${esc(c.body).replace(/\n/g, '<br>')}</div></div>`;
    case 'lexicon':
      return `<div class="lex">` +
        `<div class="lex-head"><span class="lex-lemma">${esc(c.l)}</span><span class="lex-id" style="color:${theme.accent}">${esc(c.id)}</span></div>` +
        `<div class="lex-tr" style="color:${theme.accent}">${esc(c.t)}${c.p ? ` · <i>${esc(c.p)}</i>` : ''}</div>` +
        `<div class="fit-box" data-fit="64" data-minfit="26"><div class="txt" style="${textStyle(theme, c.d, 'text-align:left')}">${esc(c.d)}</div>` +
        (c.k ? `<div class="lex-kjv">KJV: ${esc(c.k)}</div>` : '') + `</div></div>`;
    case 'logo':
      return c.image ? `<img class="logo" src="${esc((opts.mediaBase || '') + c.image)}">` : `<div class="logo-text" style="${textStyle(theme, c.text || '')}">${esc(c.text || '')}</div>`;
    default:
      return '';
  }
}

function slideHtml(s, theme, fit, opts = {}) {
  switch (s.type) {
    case 'title':
      return `<div class="fit-box" ${fit}><div class="txt title" style="${textStyle(theme, s.title, 'font-weight:700')}">${esc(s.title)}</div>` +
        (s.subtitle ? `<div class="txt" style="${textStyle(theme, s.subtitle, 'font-size:.55em;opacity:.85;margin-top:.5em')}">${esc(s.subtitle)}</div>` : '') + `</div>`;
    case 'bullets':
      return (s.title ? `<div class="slide-title" style="${textStyle(theme, s.title, `color:${theme.accent};text-align:left`)}">${esc(s.title)}</div>` : '') +
        `<div class="fit-box" ${fit}><ul class="bul" style="${textStyle(theme, (s.items || []).join(' '), 'text-align:left')}">${(s.items || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`;
    case 'quote':
      return `<div class="fit-box" ${fit}><div class="txt quote" style="${textStyle(theme, s.body, 'font-style:italic')}">“${esc(s.body)}”</div>` +
        (s.attribution ? `<div class="txt" style="${textStyle(theme, s.attribution, `font-size:.5em;margin-top:.8em;color:${theme.accent}`)}">— ${esc(s.attribution)}</div>` : '') + `</div>`;
    case 'verse':
      return contentHtml('scripture', s.resolved || { ref: '', verses: [] }, theme);
    case 'image':
      return s.src ? `<img class="slide-img" src="${esc((opts.mediaBase || '') + s.src)}">` : '';
    default:
      return `<div class="fit-box" ${fit}><div class="txt" style="${textStyle(theme, s.body || '')}">${esc(s.body || '').replace(/\n/g, '<br>')}</div></div>`;
  }
}

/**
 * The output is built from layers, like a vision mixer:
 *   background  - theme background, or a media/colour background chosen by the operator (persists across slides)
 *   content     - the slide text (scripture, song, slide...)
 *   overlays    - logo bugs, lower-thirds, tickers, clocks and timers, toggled independently
 * frameParts() returns them separately so the projector can keep a video background playing and
 * crossfade only the text; frameHtml() stacks them for previews and thumbnails.
 * mode: 'main' (projector), 'lower' (lower third for streaming), 'stage' (confidence monitor)
 */
export function frameParts(state, mode = 'main', opts = {}) {
  const theme = { ...DEFAULT_THEME, ...(state?.theme || {}) };
  const mediaBase = opts.mediaBase || '';
  const kind = state?.kind || 'blank';
  if (mode === 'stage') return { bg: '', bgKey: 'stage', content: stageHtml(state, theme), overlays: '' };
  if (kind === 'black') return { bg: '<div class="frame black"></div>', bgKey: 'black', content: '', overlays: '' };
  const overlays = overlaysHtml(state, theme, mediaBase);
  if (mode === 'lower') {
    const content = (kind === 'blank' || kind === 'logo')
      ? captionHtml(state, theme, true)
      : `<div class="frame lower"><div class="lt" style="background:${theme.lowerThirdBg}">${contentHtml(kind, state.content, theme, { maxFontSize: 56, mediaBase })}</div>${captionHtml(state, theme, false)}</div>`;
    return { bg: '', bgKey: 'none', content, overlays };
  }
  const bgTheme = state?.content?.theme ? { ...theme, ...state.content.theme } : theme;
  // An operator-chosen background wins over the theme, except on slides that bring their own theme.
  const override = state?.background && !state?.content?.theme ? state.background : null;
  const bg = `<div class="frame main bg-layer">${bgHtml(bgTheme, mediaBase, override)}</div>`;
  const body = kind === 'blank' ? '' : contentHtml(kind, state.content, bgTheme, { mediaBase });
  const content = `<div class="frame main fg kind-${kind}" style="padding:${bgTheme.padding}px"><div class="content">${body}</div>${captionHtml(state, bgTheme, false)}</div>`;
  return { bg, bgKey: bg, content, overlays };
}

export function frameHtml(state, mode = 'main', opts = {}) {
  const p = frameParts(state, mode, opts);
  return p.bg + p.content + p.overlays;
}

function overlayInner(o, theme, mediaBase) {
  const font = fontFor(theme, `${o.text || ''}${o.sub || ''}`);
  switch (o.type) {
    case 'image':
      return o.src ? `<img class="ov-img" src="${esc(mediaBase + o.src)}" style="height:${o.size || 140}px">` : '';
    case 'ticker':
      return `<div class="ov-ticker" style="font-family:${font};background:${esc(o.bg || 'rgba(8,12,28,.85)')};color:${esc(o.color || '#fff')}"><span style="animation-duration:${Math.max(8, Math.round((o.text || '').length / 6))}s">${esc(o.text || '')}</span></div>`;
    case 'clock':
      return `<div class="ov-box ov-clock" style="background:${esc(o.bg || 'rgba(0,0,0,.6)')};color:${esc(o.color || '#fff')};font-size:${o.size || 48}px" data-clock></div>`;
    case 'timer':
      return `<div class="ov-box ov-timer" style="background:${esc(o.bg || 'rgba(0,0,0,.6)')};color:${esc(o.color || '#fff')};font-size:${o.size || 64}px">` +
        (o.text ? `<span class="ov-tl">${esc(o.text)}</span>` : '') +
        `<span class="ov-tv" ${timerAttrs(o.timer)}>${o.timer?.text != null ? esc(o.timer.text) : ''}</span></div>`;
    default: // text: name / title style lower third
      return `<div class="ov-box ov-text" style="font-family:${font};background:${esc(o.bg || 'rgba(8,12,28,.85)')};color:${esc(o.color || '#fff')};font-size:${o.size || 52}px">` +
        `<div class="ov-t1">${esc(o.text || '')}</div>${o.sub ? `<div class="ov-t2" style="color:${esc(o.accent || theme.accent)}">${esc(o.sub)}</div>` : ''}</div>`;
  }
}

function overlaysHtml(state, theme, mediaBase) {
  const list = (state?.overlays || []).filter(Boolean);
  if (!list.length) return '';
  return `<div class="frame ovl">${list.map((o) => `<div class="ov pos-${esc(o.position || 'br')}">${overlayInner(o, theme, mediaBase)}</div>`).join('')}</div>`;
}

function captionHtml(state, theme, standalone) {
  const cap = state?.caption;
  if (!cap || !cap.text) return standalone ? `<div class="frame lower"></div>` : '';
  const html = `<div class="caption" style="font-family:${fontFor(theme, cap.text)}">${esc(cap.text)}</div>`;
  return standalone ? `<div class="frame lower">${html}</div>` : html;
}

function stageHtml(state, theme) {
  const kind = state?.kind || 'blank';
  const cur = kind === 'blank' || kind === 'black' ? '' : contentHtml(kind, state.content, { ...theme, shadow: false, color: '#fff', accent: '#ffcf6b', align: 'left', showParallel: true }, { maxFontSize: 72 });
  const next = state?.next ? contentHtml(state.next.kind, state.next.content, { ...theme, shadow: false, color: '#9fb3c8', accent: '#9fb3c8', align: 'left', showParallel: false }, { maxFontSize: 40 }) : '';
  const st = state?.stage || {};
  return `<div class="frame stage">` +
    `<div class="st-top"><span class="st-clock" data-clock></span>` +
    (st.timerEnd ? `<span class="st-timer" data-timer="${st.timerEnd}"></span>` : st.timer ? `<span class="st-timer" ${timerAttrs(st.timer)}>${st.timer.text != null ? esc(st.timer.text) : ''}</span>` : '') +
    `<span class="st-label">${esc(state?.label || '')}</span></div>` +
    (st.message ? `<div class="st-msg">${esc(st.message)}</div>` : '') +
    `<div class="st-cur">${cur}</div><div class="st-next-h">NEXT</div><div class="st-next">${next}</div></div>`;
}

/** Shrink each [data-fit] box until it fits its container. Call after inserting frame markup. */
export function fitText(root) {
  root.querySelectorAll('[data-fit]').forEach((box) => {
    const max = +box.dataset.fit || 80;
    const min = +box.dataset.minfit || 24;
    const parent = box.closest('.content, .lt, .st-cur, .st-next, .lex') || box.parentElement;
    let lo = min, hi = max, best = min;
    const fits = () => box.scrollHeight <= parent.clientHeight - (parent.querySelector('.ref, .footer, .slide-title')?.offsetHeight || 0) - 8 && box.scrollWidth <= parent.clientWidth + 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      box.style.fontSize = mid + 'px';
      if (fits()) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    box.style.fontSize = best + 'px';
  });
}

export function tickClocks(root) {
  const now = new Date();
  root.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); });
  root.querySelectorAll('[data-timer]').forEach((el) => {
    const left = Math.round((+el.dataset.timer - Date.now()) / 1000);
    el.textContent = formatClock(left);
    el.classList.toggle('over', left < 0);
  });
  root.querySelectorAll('[data-up]').forEach((el) => { el.textContent = formatClock((Date.now() - +el.dataset.up) / 1000); });
}

export const FRAME_CSS = `
.frame{position:absolute;inset:0;width:1920px;height:1080px;overflow:hidden;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center}
.frame.black{background:#000}
.frame .bg{position:absolute;inset:0;z-index:0}
.frame .bg-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background-size:cover;background-position:center}
.frame .bg-dim{position:absolute;inset:0;background:#000}
.frame .content{position:relative;z-index:1;flex:1;display:flex;flex-direction:column;justify-content:center;min-height:0}
.frame .fit-box{font-size:80px;width:100%}
.frame .txt sup{font-size:.5em;opacity:.7;margin:0 .15em}
.frame .ref{font-size:46px;font-weight:600;margin-top:28px;text-align:center;position:relative}
.frame .ref .ver{font-size:.6em;opacity:.7;font-weight:400}
.frame.lower .ref{font-size:30px;margin-top:10px}
.frame .footer{position:absolute;bottom:-70px;left:0;right:0;text-align:center;font-size:24px;opacity:.6;color:#fff}
.frame .slide-title{font-size:58px;font-weight:700;margin-bottom:30px}
.frame .bul{margin:0;padding-left:1.1em}.frame .bul li{margin:.25em 0}
.frame .logo{max-width:70%;max-height:70%;margin:auto;display:block;object-fit:contain}
.frame .logo-text{font-size:110px;font-weight:700}
.frame .slide-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.frame .lex{display:flex;flex-direction:column;height:100%;justify-content:center;color:#fff}
.frame .lex-head{display:flex;align-items:baseline;gap:40px}
.frame .lex-lemma{font-size:140px;font-family:'Noto Serif','Times New Roman',serif}
.frame .lex-id{font-size:48px}
.frame .lex-tr{font-size:56px;margin:10px 0 30px}
.frame .lex-kjv{font-size:30px;opacity:.7;margin-top:20px;font-family:Inter,sans-serif}
.frame.lower{justify-content:flex-end;padding:0 80px 60px;background:transparent}
.frame.lower .lt{min-height:180px;max-height:340px;border-radius:14px;padding:26px 44px;display:flex;flex-direction:column;justify-content:center}
.frame.lower .lt .fit-box{font-size:52px}
.frame .caption{position:absolute;left:120px;right:120px;bottom:50px;z-index:3;text-align:center;font-size:44px;color:#fff;background:rgba(0,0,0,.72);padding:12px 26px;border-radius:10px;line-height:1.3}
.frame.lower .caption{position:relative;left:auto;right:auto;bottom:auto}
.frame.stage{background:#05070c;color:#fff;padding:40px 60px;justify-content:flex-start;font-family:Inter,'Noto Sans Malayalam',sans-serif}
.frame.stage .st-top{display:flex;gap:40px;align-items:center;font-size:56px;font-weight:700;height:80px}
.frame.stage .st-clock{color:#fff}.frame.stage .st-timer{color:#7CFC9A}.frame.stage .st-timer.over{color:#ff6b6b}
.frame.stage .st-label{margin-left:auto;font-size:34px;color:#9fb3c8;font-weight:500}
.frame.stage .st-msg{background:#b3261e;color:#fff;font-size:48px;padding:14px 24px;border-radius:10px;margin:14px 0}
.frame.stage .st-cur{position:relative;height:540px;display:flex;flex-direction:column;justify-content:center;border-bottom:3px solid #263142}
.frame.stage .st-next-h{font-size:26px;color:#5d6f86;letter-spacing:.2em;margin-top:18px}
.frame.stage .st-next{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-start}
.frame.stage .ref{text-align:left;font-size:36px;margin-top:10px}
.frame.fg{background:transparent}
.frame.fg .bg{display:none}
.frame.ovl{z-index:5;background:transparent;pointer-events:none}
.frame .ov{position:absolute;display:flex}
.frame .ov.pos-tl{left:60px;top:50px}.frame .ov.pos-tr{right:60px;top:50px}
.frame .ov.pos-bl{left:60px;bottom:50px}.frame .ov.pos-br{right:60px;bottom:50px}
.frame .ov.pos-top{left:0;right:0;top:0}.frame .ov.pos-lower{left:90px;right:90px;bottom:70px}
.frame .ov.pos-center{inset:0;align-items:center;justify-content:center}.frame .ov.pos-full{inset:0}
.frame .ov.pos-top .ov-ticker,.frame .ov.pos-lower .ov-ticker{width:100%}
.frame .ov-box{padding:16px 30px;border-radius:12px;line-height:1.2;font-weight:600;box-shadow:0 6px 30px rgba(0,0,0,.35)}
.frame .ov-text .ov-t2{font-size:.6em;font-weight:500;margin-top:6px}
.frame .ov.pos-lower .ov-text{border-left:10px solid currentColor;border-radius:6px 12px 12px 6px}
.frame .ov-img{display:block;object-fit:contain;filter:drop-shadow(0 4px 18px rgba(0,0,0,.4))}
.frame .ov.pos-full .ov-img{width:100%;height:100%!important;object-fit:cover}
.frame .ov-clock,.frame .ov-timer{font-variant-numeric:tabular-nums;font-family:Inter,sans-serif;display:flex;flex-direction:column;align-items:center}
.frame .ov-timer .ov-tl{font-size:.38em;font-weight:500;opacity:.8;margin-bottom:4px}
.frame .ov-ticker{overflow:hidden;white-space:nowrap;font-size:44px;padding:14px 0;font-weight:500;width:1920px}
.frame .ov-ticker span{display:inline-block;padding-left:100%;animation:deepam-ticker linear infinite}
@keyframes deepam-ticker{from{transform:translateX(0)}to{transform:translateX(-100%)}}
`;
