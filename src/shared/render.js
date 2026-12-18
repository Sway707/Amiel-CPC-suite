// One renderer for every surface: projector, stage display, OBS/vMix browser source, lower third and
// the operator's preview thumbnails. Frames are laid out at 1920x1080 and scaled to fit.

const ML = "'Noto Sans Malayalam'";
export const FONT_STACKS = {
  'Manjari': "'Manjari', 'Noto Sans Malayalam', 'Inter', sans-serif",
  'Noto Sans Malayalam': "'Noto Sans Malayalam', 'Inter', sans-serif",
  'Noto Serif Malayalam': "'Noto Serif Malayalam', Georgia, serif",
  'Baloo Chettan 2': "'Baloo Chettan 2', 'Noto Sans Malayalam', sans-serif",
  'Gayathri': "'Gayathri', 'Noto Sans Malayalam', sans-serif",
  'Anek Malayalam': "'Anek Malayalam', 'Noto Sans Malayalam', sans-serif",
  'Chilanka': "'Chilanka', 'Manjari', cursive",
  'Inter': `'Inter', ${ML}, sans-serif`,
  'Montserrat': `'Montserrat', ${ML}, sans-serif`,
  'Poppins': `'Poppins', ${ML}, sans-serif`,
  'Oswald': `'Oswald', ${ML}, sans-serif`,
  'Playfair Display': `'Playfair Display', 'Noto Serif Malayalam', Georgia, serif`,
  'Lora': `'Lora', 'Noto Serif Malayalam', Georgia, serif`,
  'Merriweather': `'Merriweather', 'Noto Serif Malayalam', Georgia, serif`,
  'Cinzel': `'Cinzel', 'Noto Serif Malayalam', serif`,
  'Great Vibes': `'Great Vibes', 'Manjari', cursive`,
  'Georgia': "Georgia, 'Noto Serif Malayalam', serif",
};
/** Fonts that can show Malayalam; the others are for English text. */
export const ML_FONTS = ['Manjari', 'Noto Sans Malayalam', 'Noto Serif Malayalam', 'Baloo Chettan 2', 'Gayathri', 'Anek Malayalam', 'Chilanka'];
export const EN_FONTS = ['Inter', 'Montserrat', 'Poppins', 'Oswald', 'Playfair Display', 'Lora', 'Merriweather', 'Cinzel', 'Great Vibes', 'Georgia'];

export const DEFAULT_BG = { type: 'gradient', color: '#0b1020', color2: '#1d2b55', color3: '', angle: 135, src: '', dim: 0.35, blur: 0, brightness: 1, saturate: 1, vignette: 0, pattern: 'none', patternOpacity: 0.12, tint: '', tintOpacity: 0, motion: false };

export const DEFAULT_THEME = {
  name: 'Classic Night',
  fontFamily: 'Inter',
  mlFontFamily: 'Manjari',
  maxFontSize: 86,
  minFontSize: 30,
  lineHeight: 1.32,
  fontWeight: 400,
  italic: false,
  letterSpacing: 0,
  color: '#ffffff',
  accent: '#ffcf6b',
  align: 'center',
  valign: 'center',
  shadow: true,
  shadowStrength: 1,
  shadowColor: '#000000',
  outline: 0,
  outlineColor: '#000000',
  uppercase: false,
  padding: 110,
  box: { x: 0, y: 0, w: 100, h: 100 },
  panel: { on: false, color: '#000000', opacity: 0.35, radius: 28, blur: 18 },
  bg: { ...DEFAULT_BG },
  refPosition: 'bottom',
  refSize: 46,
  lowerThirdBg: 'rgba(8, 12, 28, 0.82)',
  showParallel: true,
};

/** Fill in every setting a look may leave out (older saved looks, templates). */
export function fullTheme(t = {}) {
  return { ...DEFAULT_THEME, ...t, bg: { ...DEFAULT_BG, ...(t.bg || {}) }, box: { ...DEFAULT_THEME.box, ...(t.box || {}) }, panel: { ...DEFAULT_THEME.panel, ...(t.panel || {}) } };
}

/** Raise the smallest size slide text may shrink to, so words stay readable on the screen. 0 = off. */
export function withMinText(theme, px) {
  const min = Math.max(0, Math.min(240, +px || 0));
  if (!min) return theme;
  return {
    ...theme,
    minFontSize: Math.max(+theme.minFontSize || 0, min),
    maxFontSize: Math.max(+theme.maxFontSize || 86, min),
  };
}

export const THEME_PRESETS = [
  DEFAULT_THEME,
  { ...DEFAULT_THEME, name: 'Pure Black', bg: { ...DEFAULT_BG, type: 'color', color: '#000000', color2: '#000000', dim: 0 }, accent: '#9ad0ff' },
  { ...DEFAULT_THEME, name: 'Sunrise', fontFamily: 'Georgia', mlFontFamily: 'Noto Serif Malayalam', bg: { ...DEFAULT_BG, type: 'gradient', color: '#3a1c32', color2: '#c0613b', dim: 0.2 }, accent: '#ffe6a8' },
  { ...DEFAULT_THEME, name: 'Light Paper', color: '#1c1c1c', accent: '#8a3b12', shadow: false, bg: { ...DEFAULT_BG, type: 'color', color: '#f6f1e7', color2: '#f6f1e7', dim: 0 } },
  { ...DEFAULT_THEME, name: 'Green Screen (key)', bg: { ...DEFAULT_BG, type: 'color', color: '#00b140', color2: '#00b140', dim: 0 } },
];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Colour per song section type, used on slide thumbnails and the song editor. */
export const GROUP_COLORS = { v: '#4c8dff', c: '#e5534b', p: '#e8913a', b: '#a371f7', t: '#3fb950', i: '#8a96a8', e: '#8a96a8', o: '#6e7b8f' };

export const OVERLAY_POSITIONS = {
  tl: 'Top left', tr: 'Top right', bl: 'Bottom left', br: 'Bottom right', top: 'Top bar', bottom: 'Bottom bar', lower: 'Lower third', upper: 'Top centre', left: 'Left middle', right: 'Right middle', center: 'Centre', full: 'Full screen', free: 'Free (drag it)',
};
/** Where each named position puts an overlay: x/y are 0–100 across the safe area, edge = no margin. */
export const POSITION_XY = {
  tl: { x: 0, y: 0 }, tr: { x: 100, y: 0 }, bl: { x: 0, y: 100 }, br: { x: 100, y: 100 },
  top: { x: 50, y: 0, edge: true }, bottom: { x: 50, y: 100, edge: true }, lower: { x: 50, y: 100 }, upper: { x: 50, y: 0 },
  left: { x: 0, y: 50 }, right: { x: 100, y: 50 }, center: { x: 50, y: 50 }, free: { x: 50, y: 50 },
};
export const OVERLAY_STYLES = { bar: 'Accent bar', glass: 'Frosted glass', pill: 'Pill', split: 'Two-tone', underline: 'Underline', minimal: 'Text only' };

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

function rgba(hex, a) {
  const m = String(hex || '#000000').replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
}
const num = (v, d) => (v == null || v === '' || Number.isNaN(+v) ? d : +v);

/** Decorative light patterns drawn with CSS only (no image files). */
export const BG_PATTERNS = { none: 'None', rays: 'Light rays', glow: 'Soft glow', bokeh: 'Bokeh lights', cross: 'Cross', dots: 'Dots', grid: 'Grid', lines: 'Diagonal lines', waves: 'Waves', stars: 'Stars' };
function patternCss(p, a, color = '#ffffff') {
  const c = rgba(color, a), c2 = rgba(color, a * 0.5);
  switch (p) {
    case 'rays': return `background:repeating-conic-gradient(from 180deg at 50% -15%, ${c} 0deg 3deg, transparent 3deg 11deg);-webkit-mask-image:linear-gradient(to bottom,#000,transparent 85%);mask-image:linear-gradient(to bottom,#000,transparent 85%)`;
    case 'glow': return `background:radial-gradient(ellipse 60% 45% at 50% 35%, ${rgba(color, Math.min(1, a * 2.2))}, transparent 70%)`;
    case 'bokeh': return `background:${[[12, 20, 90], [78, 14, 140], [88, 70, 70], [22, 78, 120], [55, 55, 60], [40, 12, 50], [66, 88, 100]].map(([x, y, r]) => `radial-gradient(circle ${r}px at ${x}% ${y}%, ${c}, transparent)`).join(',')}`;
    case 'cross': return `background:linear-gradient(90deg, transparent calc(50% - 9px), ${c} calc(50% - 9px), ${c} calc(50% + 9px), transparent calc(50% + 9px)) 50% 50%/100% 62% no-repeat, linear-gradient(transparent calc(50% - 9px), ${c} calc(50% - 9px), ${c} calc(50% + 9px), transparent calc(50% + 9px)) 50% 38%/30% 100% no-repeat`;
    case 'dots': return `background:radial-gradient(${c} 2px, transparent 2.5px) 0 0/34px 34px`;
    case 'grid': return `background:linear-gradient(${c2} 1px, transparent 1px) 0 0/72px 72px, linear-gradient(90deg, ${c2} 1px, transparent 1px) 0 0/72px 72px`;
    case 'lines': return `background:repeating-linear-gradient(135deg, ${c2} 0 2px, transparent 2px 28px)`;
    case 'waves': return `background:radial-gradient(ellipse 140% 50% at 50% 115%, ${c} 0 30%, transparent 30.4%), radial-gradient(ellipse 140% 50% at 30% 125%, ${c2} 0 34%, transparent 34.4%)`;
    case 'stars': return `background:${[[8, 12], [22, 30], [35, 8], [48, 22], [63, 10], [77, 28], [90, 15], [15, 55], [85, 50], [60, 40], [30, 45], [70, 62]].map(([x, y], i) => `radial-gradient(circle ${i % 3 ? 2 : 3}px at ${x}% ${y}%, ${rgba(color, Math.min(1, a * 4))}, transparent)`).join(',')}`;
    default: return '';
  }
}

function bgHtml(theme, mediaBase = '', override = null, still = false) {
  const bg = { ...DEFAULT_BG, ...(override || theme.bg || {}) };
  const media = (bg.type === 'image' || bg.type === 'video') && bg.src;
  const blur = num(bg.blur, 0), bri = num(bg.brightness, 1), sat = num(bg.saturate, 1);
  const filter = blur || bri !== 1 || sat !== 1 ? `filter:${blur ? `blur(${blur}px) ` : ''}brightness(${bri}) saturate(${sat});${blur ? 'transform:scale(1.08);' : ''}` : '';
  let inner = '';
  if (media && bg.type === 'image') inner = `<div class="bg-media" style="background-image:url('${esc(mediaBase + bg.src)}');${filter}"></div>`;
  // still (thumbnails): one frame of the video, nothing playing
  else if (media) inner = still ? `<video class="bg-media" src="${esc(mediaBase + bg.src)}#t=0.5" preload="auto" muted playsinline style="${filter}"></video>`
    : `<video class="bg-media" src="${esc(mediaBase + bg.src)}" autoplay muted loop playsinline style="${filter}"></video>`;
  const stops = [bg.color, bg.color2, bg.color3].filter(Boolean).map(esc).join(', ');
  const base = bg.type === 'gradient' ? `linear-gradient(${num(bg.angle, 135)}deg, ${stops})`
    : bg.type === 'radial' ? `radial-gradient(ellipse at 50% 38%, ${[bg.color2, bg.color, bg.color3].filter(Boolean).map(esc).join(', ')})`
      : esc(bg.color || '#000');
  // Slow movement: an oversized copy of the gradient drifts by GPU transform (no repainting each frame)
  const motion = bg.motion && (bg.type === 'gradient' || bg.type === 'radial') && !still ? `<div class="bg-move" style="background:${base}"></div>` : '';
  const dim = media && bg.dim ? `<div class="bg-dim" style="opacity:${num(bg.dim, 0)}"></div>` : '';
  const tint = bg.tint && num(bg.tintOpacity, 0) ? `<div class="bg-dim" style="background:${esc(bg.tint)};opacity:${num(bg.tintOpacity, 0)}"></div>` : '';
  const pat = bg.pattern && bg.pattern !== 'none' ? `<div class="bg-pat" style="${patternCss(bg.pattern, num(bg.patternOpacity, 0.12), bg.patternColor)}"></div>` : '';
  const vig = num(bg.vignette, 0) ? `<div class="bg-pat" style="background:radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,${num(bg.vignette, 0)}) 100%)"></div>` : '';
  return `<div class="bg" style="background:${base}">${motion}${inner}${dim}${tint}${pat}${vig}</div>`;
}

function textStyle(theme, text, extra = '') {
  const ml = isMl(text);
  const sh = num(theme.shadowStrength, 1);
  const sc = theme.shadowColor || '#000000';
  return `font-family:${fontFor(theme, text)};color:${theme.color};text-align:${theme.align};line-height:${theme.lineHeight};` +
    `font-weight:${num(theme.fontWeight, 400)};${theme.italic ? 'font-style:italic;' : ''}` +
    // letter spacing breaks Malayalam conjuncts, so it is only applied to other scripts
    `${num(theme.letterSpacing, 0) && !ml ? `letter-spacing:${num(theme.letterSpacing, 0) / 100}em;` : ''}` +
    `${theme.shadow && sh ? `text-shadow:0 ${3 * sh}px ${14 * sh}px ${rgba(sc, Math.min(1, 0.65 * sh))}, 0 1px ${2 * sh}px ${rgba(sc, Math.min(1, 0.8 * sh))};` : ''}` +
    `${num(theme.outline, 0) ? `-webkit-text-stroke:${num(theme.outline, 0)}px ${theme.outlineColor || '#000'};paint-order:stroke fill;` : ''}` +
    `${theme.uppercase && !ml ? 'text-transform:uppercase;' : ''}${extra}`;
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
      const ref = `<div class="ref" style="color:${theme.accent};font-family:${fontFor(theme, c.ref)};font-size:${num(theme.refSize, 46)}px;text-align:${theme.align === 'left' ? 'left' : theme.align === 'right' ? 'right' : 'center'}">${esc(c.ref)}${c.version ? ` <span class="ver">${esc(c.version)}</span>` : ''}</div>`;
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
  const theme = fullTheme(state?.theme || {});
  const mediaBase = opts.mediaBase || '';
  const kind = state?.kind || 'blank';
  if (mode === 'stage') return { bg: '', bgKey: 'stage', content: stageHtml(state, theme), overlays: '' };
  if (kind === 'black') return { bg: '<div class="frame black"></div>', bgKey: 'black', content: '', overlays: '' };
  if (kind === 'test') return { bg: '<div class="frame black"></div>', bgKey: 'test', content: testPatternHtml(state.content || {}, mode), overlays: '' };
  const overlays = overlaysHtml(state, theme, mediaBase);
  if (mode === 'lower') {
    const content = (kind === 'blank' || kind === 'logo')
      ? captionHtml(state, theme, true)
      : `<div class="frame lower"><div class="lt" style="background:${theme.lowerThirdBg}">${contentHtml(kind, state.content, theme, { maxFontSize: 56, mediaBase })}</div>${captionHtml(state, theme, false)}</div>`;
    return { bg: '', bgKey: 'none', content, overlays };
  }
  const bgTheme = state?.content?.theme ? fullTheme({ ...theme, ...state.content.theme, bg: { ...theme.bg, ...(state.content.theme.bg || {}) } }) : theme;
  // An operator-chosen background wins over the theme, except on slides that bring their own theme.
  const override = state?.background && !state?.content?.theme ? state.background : null;
  const bg = `<div class="frame main bg-layer">${bgHtml(bgTheme, mediaBase, override, !!opts.still)}</div>`;
  const body = kind === 'blank' ? '' : contentHtml(kind, state.content, bgTheme, { mediaBase });
  const content = `<div class="frame main fg kind-${kind}">${textBox(bgTheme, body)}${captionHtml(state, bgTheme, false)}</div>`;
  return { bg, bgKey: bg, content, overlays };
}

/** A test pattern for lining up projectors and TVs: edges, a grid, circles that should look round, colour bars and the screen's name. */
export function testPatternHtml(c = {}, mode = 'main') {
  const bars = ['#ffffff', '#ffff00', '#00ffff', '#00ff00', '#ff00ff', '#ff0000', '#0000ff', '#000000'];
  const grid = [];
  for (let x = 0; x <= 1920; x += 120) grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="1080"/>`);
  for (let y = 0; y <= 1080; y += 120) grid.push(`<line x1="0" y1="${y}" x2="1920" y2="${y}"/>`);
  const steps = Array.from({ length: 11 }, (_, i) => `<rect x="${360 + i * 109}" y="830" width="109" height="70" fill="rgb(${Math.round(i * 25.5)},${Math.round(i * 25.5)},${Math.round(i * 25.5)})"/>`).join('');
  const name = esc(c.name || (mode === 'lower' ? 'Lower third' : 'Screen'));
  return `<div class="frame test-pattern" style="position:absolute;inset:0;background:#0b0b10">` +
    `<svg viewBox="0 0 1920 1080" width="1920" height="1080" style="position:absolute;inset:0" font-family="Inter,Arial,sans-serif">` +
    `<g stroke="#3a3a48" stroke-width="2">${grid.join('')}</g>` +
    `<rect x="3" y="3" width="1914" height="1074" fill="none" stroke="#ff3b30" stroke-width="6"/>` +
    `<rect x="96" y="54" width="1728" height="972" fill="none" stroke="#ffcc00" stroke-width="3" stroke-dasharray="18 12"/>` +
    `<line x1="0" y1="0" x2="1920" y2="1080" stroke="#555" stroke-width="2"/><line x1="1920" y1="0" x2="0" y2="1080" stroke="#555" stroke-width="2"/>` +
    `<circle cx="960" cy="540" r="420" fill="none" stroke="#fff" stroke-width="4"/>` +
    [[150, 150], [1770, 150], [150, 930], [1770, 930]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="90" fill="none" stroke="#fff" stroke-width="3"/>`).join('') +
    bars.map((b, i) => `<rect x="${360 + i * 150}" y="250" width="150" height="160" fill="${b}"/>`).join('') + steps +
    `<text x="960" y="540" fill="#fff" font-size="96" font-weight="700" text-anchor="middle">${name}</text>` +
    `<text x="960" y="640" fill="#c8c8d8" font-size="40" text-anchor="middle">1920 × 1080 · the red line is the very edge · yellow is the safe area</text>` +
    `<text x="960" y="760" fill="#9a9ab0" font-size="34" text-anchor="middle">Circles should look round. All 11 grey steps should be different.</text>` +
    `</svg></div>`;
}

export function frameHtml(state, mode = 'main', opts = {}) {
  const p = frameParts(state, mode, opts);
  return p.bg + p.content + p.overlays;
}

/** The text area: anywhere on the screen (box in % of the frame), with an optional frosted panel behind the words. */
function textBox(theme, body) {
  const b = theme.box || DEFAULT_THEME.box;
  const p = theme.panel || {};
  const va = { top: 'flex-start', bottom: 'flex-end' }[theme.valign] || 'center';
  const inner = p.on && body
    ? `<div class="panel" style="background:${rgba(p.color || '#000000', num(p.opacity, 0.35))};border-radius:${num(p.radius, 28)}px;${num(p.blur, 0) ? `backdrop-filter:blur(${num(p.blur, 0)}px);-webkit-backdrop-filter:blur(${num(p.blur, 0)}px);` : ''}">${body}</div>`
    : body;
  return `<div class="tbox" style="left:${num(b.x, 0)}%;top:${num(b.y, 0)}%;width:${num(b.w, 100)}%;height:${num(b.h, 100)}%;padding:${num(theme.padding, 110)}px"><div class="content" style="justify-content:${va}">${inner}</div></div>`;
}

/** Position of an overlay: named spots or a free x/y (0–100 across the safe area, anchored so it never leaves the screen). */
export function overlayBox(o) {
  if (o.position === 'full') return 'inset:0';
  const named = POSITION_XY[o.position] || POSITION_XY.br;
  const x = Math.max(0, Math.min(100, num(o.x, named.x))), y = Math.max(0, Math.min(100, num(o.y, named.y)));
  const m = num(o.margin, named.edge || (o.type === 'ticker' && (o.position === 'top' || o.position === 'bottom')) ? 0 : o.position === 'lower' ? 70 : 50);
  const w = num(o.w, o.type === 'ticker' ? 100 : 0);
  return `left:calc(${m}px + (100% - ${2 * m}px) * ${x / 100});top:calc(${m}px + (100% - ${2 * m}px) * ${y / 100});transform:translate(-${x}%,-${y}%);${w ? `width:${w}%;` : ''}`;
}

function overlayInner(o, theme, mediaBase) {
  const font = o.font && FONT_STACKS[o.font] ? FONT_STACKS[o.font] : fontFor(theme, `${o.text || ''}${o.sub || ''}`);
  const bg = esc(o.bg || 'rgba(8,12,28,.85)'), color = esc(o.color || '#fff'), accent = esc(o.accent || theme.accent);
  const radius = o.radius != null ? `border-radius:${num(o.radius, 12)}px;` : '';
  const glass = o.style === 'glass' || o.glass ? 'backdrop-filter:blur(18px) saturate(1.3);-webkit-backdrop-filter:blur(18px) saturate(1.3);' : '';
  switch (o.type) {
    case 'image':
      return o.src ? `<img class="ov-img" src="${esc(mediaBase + o.src)}" style="height:${num(o.size, 140)}px;${radius}">` : '';
    case 'qr':
      return o.svg ? `<div class="ov-box ov-qr" style="background:${bg};color:${color};${radius}${glass}"><img src="${esc(o.svg)}" style="width:${num(o.size, 220)}px;height:${num(o.size, 220)}px">${o.text ? `<div class="ov-qt" style="font-family:${font}">${esc(o.text)}</div>` : ''}</div>` : '';
    case 'ticker':
      return `<div class="ov-ticker" style="font-family:${font};background:${bg};color:${color};font-size:${num(o.size, 44)}px;${glass}"><span style="animation-duration:${Math.max(8, Math.round((o.text || '').length / Math.max(0.5, num(o.speed, 1)) / 6))}s">${esc(o.text || '')}</span></div>`;
    case 'clock':
      return `<div class="ov-box ov-clock" style="background:${bg};color:${color};font-size:${num(o.size, 48)}px;${radius}${glass}" data-clock${o.hour12 ? '="12"' : ''}></div>`;
    case 'timer':
      return `<div class="ov-box ov-timer" style="background:${bg};color:${color};font-size:${num(o.size, 64)}px;${radius}${glass}">` +
        (o.text ? `<span class="ov-tl">${esc(o.text)}</span>` : '') +
        `<span class="ov-tv" ${timerAttrs(o.timer)}>${o.timer?.text != null ? esc(o.timer.text) : ''}</span></div>`;
    default: { // text: name / title style lower third
      const st = OVERLAY_STYLES[o.style] ? o.style : 'bar';
      const box = st === 'minimal' ? 'background:transparent;box-shadow:none;text-shadow:0 2px 10px rgba(0,0,0,.7);' : `background:${bg};`;
      const t2 = o.sub ? `<div class="ov-t2" style="color:${st === 'split' ? color : accent}${st === 'split' ? `;background:${accent}` : ''}">${esc(o.sub)}</div>` : '';
      return `<div class="ov-box ov-text st-${st}" style="font-family:${font};${box}color:${color};font-size:${num(o.size, 52)}px;--acc:${accent};${radius}${glass}${o.align ? `text-align:${esc(o.align)};` : ''}">` +
        `<div class="ov-t1">${esc(o.text || '')}</div>${t2}</div>`;
    }
  }
}

function overlaysHtml(state, theme, mediaBase) {
  const list = (state?.overlays || []).filter(Boolean);
  if (!list.length) return '';
  return `<div class="frame ovl">${list.map((o) => `<div class="ov pos-${esc(o.position || 'br')} anim-${esc(o.anim || 'none')}" style="${overlayBox(o)}${o.opacity != null && o.opacity !== '' ? `opacity:${num(o.opacity, 1)};` : ''}">${overlayInner(o, theme, mediaBase)}</div>`).join('')}</div>`;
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
// Text-fit results by the exact frame markup, so the same slide in the preview, the live monitor,
// its thumbnail and the projector is measured once. Cleared when web fonts finish loading.
const fitCache = new Map();
if (typeof document !== 'undefined' && document.fonts?.addEventListener) document.fonts.addEventListener('loadingdone', () => fitCache.clear());

export function fitText(root) {
  root.querySelectorAll('[data-fit]').forEach((box, i) => {
    const frame = box.closest('.frame');
    const fontsReady = typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded';
    const key = fontsReady && frame ? `${i}|${frame.outerHTML}` : null;
    if (key && fitCache.has(key)) { box.style.fontSize = fitCache.get(key) + 'px'; return; }
    const max = +box.dataset.fit || 80;
    const min = +box.dataset.minfit || 24;
    const parent = box.closest('.content, .lt, .st-cur, .st-next, .lex') || box.parentElement;
    const panel = box.closest('.panel');
    let padH = 0, padW = 0;
    if (panel && typeof getComputedStyle === 'function') { const cs = getComputedStyle(panel); padH = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom); padW = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight); }
    let lo = min, hi = max, best = min;
    const fits = () => box.scrollHeight <= parent.clientHeight - padH - (parent.querySelector('.ref, .footer, .slide-title')?.offsetHeight || 0) - 8 && box.scrollWidth <= parent.clientWidth - padW + 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      box.style.fontSize = mid + 'px';
      if (fits()) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    box.style.fontSize = best + 'px';
    if (key) { if (fitCache.size > 600) fitCache.delete(fitCache.keys().next().value); fitCache.set(key, best); }
  });
}

export function tickClocks(root) {
  const now = new Date();
  root.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = now.toLocaleTimeString([], el.dataset.clock === '12' ? { hour: 'numeric', minute: '2-digit', hour12: true } : { hour: '2-digit', minute: '2-digit' }); });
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
.frame .tbox{position:absolute;box-sizing:border-box;display:flex;z-index:1}
.frame .content{position:relative;z-index:1;flex:1;display:flex;flex-direction:column;justify-content:center;min-height:0;min-width:0}
.frame .panel{padding:34px 54px;display:flex;flex-direction:column;justify-content:center;max-height:100%;box-sizing:border-box;box-shadow:0 10px 40px rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.12)}
.frame .bg-pat{position:absolute;inset:0;pointer-events:none}
.frame .bg{overflow:hidden}
.frame .bg-move{position:absolute;inset:-18%;will-change:transform;animation:deepam-drift 26s ease-in-out infinite alternate}
@keyframes deepam-drift{from{transform:translate3d(-9%,-6%,0) rotate(-2deg) scale(1.04)}to{transform:translate3d(9%,6%,0) rotate(2deg) scale(1.1)}}
.still *,.still *::before,.still *::after{animation:none!important;transition:none!important}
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
.frame .ov{position:absolute;display:flex;justify-content:center}
.frame .ov.pos-full{inset:0}.frame .ov.pos-full .ov-img{width:100%;height:100%!important;object-fit:cover}
.frame .ov .ov-ticker{width:100%}
.frame .ov.anim-fade{animation:deepam-ov-fade .6s ease both}.frame .ov.anim-rise{animation:deepam-ov-rise .7s cubic-bezier(.2,.8,.2,1) both}
@keyframes deepam-ov-fade{from{opacity:0}}@keyframes deepam-ov-rise{from{opacity:0;translate:0 40px}}
.frame .ov-box{padding:16px 30px;border-radius:12px;line-height:1.2;font-weight:600;box-shadow:0 6px 30px rgba(0,0,0,.35)}
.frame .ov-text .ov-t2{font-size:.6em;font-weight:500;margin-top:6px}
.frame .ov-text{flex:1}
.frame .ov-text.st-bar{border-left:10px solid var(--acc);border-radius:6px 12px 12px 6px}
.frame .ov-text.st-glass{border:1.5px solid rgba(255,255,255,.22);border-radius:22px}
.frame .ov-text.st-pill{border-radius:999px;padding:16px 46px}
.frame .ov-text.st-underline{border-radius:4px;border-bottom:6px solid var(--acc)}
.frame .ov-text.st-split{padding:0;overflow:hidden;border-radius:10px}.frame .ov-text.st-split .ov-t1{padding:14px 30px}.frame .ov-text.st-split .ov-t2{margin:0;padding:8px 30px;font-weight:600}
.frame .ov-text.st-minimal{padding:0}
.frame .ov-img{display:block;object-fit:contain;filter:drop-shadow(0 4px 18px rgba(0,0,0,.4))}
.frame .ov-qr{display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px}.frame .ov-qr img{background:#fff;padding:10px;border-radius:10px}.frame .ov-qt{font-size:30px;font-weight:600;text-align:center}
.frame .ov-clock,.frame .ov-timer{font-variant-numeric:tabular-nums;font-family:Inter,sans-serif;display:flex;flex-direction:column;align-items:center}
.frame .ov-timer .ov-tl{font-size:.38em;font-weight:500;opacity:.8;margin-bottom:4px}
.frame .ov-ticker{overflow:hidden;white-space:nowrap;font-size:44px;padding:14px 0;font-weight:500;width:1920px}
.frame .ov-ticker span{display:inline-block;padding-left:100%;animation:deepam-ticker linear infinite}
@keyframes deepam-ticker{from{transform:translateX(0)}to{transform:translateX(-100%)}}
`;
