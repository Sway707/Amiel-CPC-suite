// How the app itself looks (not the projector): accent colour, frosted glass, wallpaper, size and layout.
// Stored in settings.ui and applied as CSS variables and body classes.

export const ACCENTS = {
  Amber: '#f2a93b',
  Blue: '#0a84ff',
  Marigold: '#f5a94f',
  Lamp: '#f2b544',
  Rose: '#f0768b',
  Coral: '#ff8a5c',
  Mint: '#4fd1a5',
  Sky: '#5aa9ff',
  Iris: '#8f7cff',
  Lilac: '#c58cf2',
  Silver: '#cfd6e4',
};

// Soft, dark backdrops that sit behind the glass panels.
export const WALLPAPERS = {
  dusk: { label: 'Dusk', css: 'radial-gradient(1200px 700px at 12% -10%,#3a2a5c 0,transparent 60%),radial-gradient(900px 600px at 100% 110%,#5a3416 0,transparent 55%),#0d0c16' },
  night: { label: 'Night', css: 'radial-gradient(1100px 700px at 80% -20%,#1f3260 0,transparent 60%),radial-gradient(800px 600px at 0 120%,#2a1846 0,transparent 55%),#0a0b14' },
  ocean: { label: 'Ocean', css: 'radial-gradient(1100px 700px at 0 0,#0f4a5c 0,transparent 60%),radial-gradient(900px 600px at 100% 100%,#1a2a5a 0,transparent 55%),#081016' },
  forest: { label: 'Forest', css: 'radial-gradient(1100px 700px at 100% 0,#1d4a35 0,transparent 60%),radial-gradient(800px 600px at 0 100%,#3d3a18 0,transparent 55%),#0a100d' },
  ember: { label: 'Ember', css: 'radial-gradient(1000px 650px at 50% 120%,#6a2a12 0,transparent 60%),radial-gradient(800px 500px at 0 0,#3a1a2a 0,transparent 55%),#110b0b' },
  plain: { label: 'Plain', css: '#0e0d17' },
  theme: { label: 'Theme', css: 'var(--bg)' },
};

// ------------------------------------------------------------------ themes
// Each theme sets the colours of the app's surfaces. New in 11: Sanctuary, Daylight, Kasavu and High contrast.
// The looks of earlier versions are kept as they were, so nobody has to give up a look they know.
const dark = (o) => ({ light: false, ...o });
export const THEMES = {
  deepam: dark({
    style: 'deepam', layout: 'guided', radius: 8, density: 'compact', monitorsSide: 'right',
    label: 'Deepam', since: '21', about: 'The house look, made from scratch around a warm oil-lamp amber on soft charcoal. One icon family, quieter surfaces and a compact layout: more room for the words, fewer things to scan, one clear main action.',
    accent: '#f2a93b', glass: false, wallpaper: 'theme',
    vars: { bg: '#121110', panel: '#171614', panel2: '#211f1c', line: '#2c2a26', line2: '#3e3b35', ink: '#f3efe7', muted: '#a59f95', dim: '#948d83', field: '#191816', 'nav-bg': '#161513', hover: '#252320', sel: 'color-mix(in srgb,var(--accent) 16%,#211f1c)', card: '#1d1c19', card2: '#1a1917', 'card-line': '#2f2c28', 'rs-bg': '#161513', 'badge-bg': '#2a2825', 'badge-ink': '#c9c3b8', 'toast-bg': '#262421', 'lib-bg': '#151412', 'lib-rail-bg': '#131210', 'btn-hover': '#2d2a26', wall: '#121110' },
  }),
  lumen: dark({
    style: 'lumen', layout: 'guided', radius: 10, density: 'cosy', monitorsSide: 'right',
    label: 'Lumen', since: '20', about: 'A clean, calm look in the style of modern Mac apps: graphite surfaces, system blue, rounded controls, a quiet sidebar and generous spacing. The whole window is redrawn, from the menu to the live buttons.',
    accent: '#0a84ff', glass: false, wallpaper: 'theme',
    vars: { bg: '#161618', panel: '#1c1c1e', panel2: '#262628', line: '#333336', line2: '#48484c', ink: '#f5f5f7', muted: '#a6a6ad', dim: '#8e8e93', field: '#232325', 'nav-bg': '#1e1e20', hover: '#2c2c2e', sel: 'color-mix(in srgb,var(--accent) 24%,#262628)', card: '#242426', card2: '#202022', 'card-line': '#343437', 'rs-bg': '#1c1c1e', 'badge-bg': '#323235', 'badge-ink': '#c7c7cc', 'toast-bg': '#2c2c2e', 'lib-bg': '#1b1b1d', 'lib-rail-bg': '#202022', 'btn-hover': '#3a3a3c', wall: '#161618' },
  }),
  stillwater: dark({
    style: 'clear', layout: 'guided', radius: 12, density: 'cosy', monitorsSide: 'right',
    label: 'Stillwater', since: '19', about: 'Deep backwater green with a warm marigold lamp. Quiet surfaces, clear type and calmer spacing: easy on the eyes in a dim hall, with bigger live buttons and visible keyboard focus.',
    accent: '#f5a94f', glass: false, wallpaper: 'theme',
    vars: { bg: '#0c1517', panel: '#131f22', panel2: '#1a2a2e', line: '#24383e', line2: '#324c53', ink: '#f2f5f0', muted: '#a9bcbe', dim: '#7f9497', field: '#0a1214', 'nav-bg': '#0f1a1c', hover: '#1c2c30', sel: 'color-mix(in srgb,var(--accent) 16%,#1a2a2e)', card: '#17262a', card2: '#142226', 'card-line': '#24383e', 'rs-bg': '#111c1f', 'badge-bg': '#1e3035', 'badge-ink': '#bcd0d1', 'toast-bg': '#1d2f33', 'lib-bg': '#101b1d', 'lib-rail-bg': '#0c1517', 'btn-hover': '#213338', wall: '#0c1517' },
  }),
  sanctuary: dark({
    style: 'soft', layout: 'guided', radius: 10, density: 'cosy', monitorsSide: 'right',
    label: 'Sanctuary', since: '11', about: 'Calm dark grey with one warm lamp colour, and the Guided menu: every screen named and grouped by task. Fewer colours, so the slide and your next step stand out.',
    accent: '#f2b544', glass: false, wallpaper: 'theme',
    vars: { bg: '#0f1115', panel: '#15181e', panel2: '#1b1f27', line: '#262b35', line2: '#343a47', ink: '#eceef2', muted: '#a3abb9', dim: '#6f7787', field: '#0c0e12', 'nav-bg': '#12151a', hover: '#1d222b', sel: 'color-mix(in srgb,var(--accent) 15%,#1b1f27)', card: '#181c23', card2: '#161a20', 'card-line': '#262b35', 'rs-bg': '#13161c', 'badge-bg': '#232833', 'badge-ink': '#b9c1cf', 'toast-bg': '#20252e', 'lib-bg': '#13161b', 'lib-rail-bg': '#101317', 'btn-hover': '#232934', wall: '#0f1115' },
  }),
  daylight: {
    style: 'elevated', layout: 'top', radius: 14, density: 'cosy', monitorsSide: 'right',
    label: 'Daylight', since: '11', light: true, about: 'Light and airy: white cards that float on soft grey with gentle shadows, screens as tabs across the top. For bright halls and daytime services.',
    accent: '#b4690e', glass: false, wallpaper: 'theme',
    vars: { bg: '#f4f5f7', panel: '#ffffff', panel2: '#eef0f3', line: '#e1e4e9', line2: '#cdd2da', ink: '#1c2230', muted: '#566072', dim: '#8a93a3', field: '#ffffff', 'nav-bg': '#fafbfc', hover: '#eef1f5', sel: 'color-mix(in srgb,var(--accent) 13%,#ffffff)', card: '#ffffff', card2: '#ffffff', 'card-line': '#e1e4e9', 'rs-bg': '#f8f9fb', 'badge-bg': '#eceff3', 'badge-ink': '#465063', 'toast-bg': '#1c2230', 'toast-ink': '#ffffff', 'lib-bg': '#f7f8fa', 'lib-rail-bg': '#f0f2f5', 'btn-hover': '#e6e9ee', wall: '#f4f5f7' },
  },
  kasavu: {
    style: 'heritage', layout: 'guided', radius: 6, density: 'cosy', monitorsSide: 'right',
    label: 'Kasavu', since: '11', light: true, about: 'Cream and gold like a Kerala kasavu sari: serif headings, gold borders like the sari’s edge, traditional and festive.',
    accent: '#9c6a07', glass: false, wallpaper: 'theme',
    vars: { bg: '#f5efe0', panel: '#fffaf0', panel2: '#f2e9d4', line: '#e4d6b4', line2: '#d3c094', ink: '#2a2316', muted: '#66583e', dim: '#9a8a69', field: '#fffdf7', 'nav-bg': '#fbf4e3', hover: '#f1e6cb', sel: 'color-mix(in srgb,var(--accent) 16%,#fffaf0)', card: '#fffaf0', card2: '#fffcf6', 'card-line': '#e4d6b4', 'rs-bg': '#faf3e3', 'badge-bg': '#efe3c6', 'badge-ink': '#5b4b2c', 'toast-bg': '#2a2316', 'toast-ink': '#fff7e6', 'lib-bg': '#fbf5e8', 'lib-rail-bg': '#f3ead5', 'btn-hover': '#efe4c8', wall: '#f5efe0' },
  },
  contrast: dark({
    style: 'bold', layout: 'guided', radius: 3, density: 'cosy', monitorsSide: 'right',
    label: 'High contrast', since: '11', about: 'Black and white with yellow: larger text, thick borders, square shapes and strong outlines. For weak eyesight, old screens and sunlight on the desk.',
    accent: '#ffd400', glass: false, wallpaper: 'theme',
    vars: { bg: '#000000', panel: '#050505', panel2: '#121212', line: '#5c5c5c', line2: '#9a9a9a', ink: '#ffffff', muted: '#e6e6e6', dim: '#c4c4c4', field: '#000000', 'nav-bg': '#000000', hover: '#202020', sel: 'color-mix(in srgb,var(--accent) 22%,#000)', card: '#0b0b0b', card2: '#050505', 'card-line': '#6e6e6e', 'rs-bg': '#000000', 'badge-bg': '#2a2a2a', 'badge-ink': '#ffffff', 'toast-bg': '#111111', 'lib-bg': '#000000', 'lib-rail-bg': '#000000', 'btn-hover': '#262626', wall: '#000000' },
  }),
  midnight: dark({
    style: 'floating', layout: 'top', radius: 18, density: 'cosy', monitorsSide: 'left',
    label: 'Midnight blue', since: '11', about: 'Deep navy with sky blue: rounded floating panels, pill buttons, tabs on top and the preview and live screens on the left, like a control desk.',
    accent: '#5aa9ff', glass: false, wallpaper: 'theme',
    vars: { bg: '#0b1120', panel: '#101829', panel2: '#162033', line: '#1f2b42', line2: '#2c3a56', ink: '#e7edf7', muted: '#9fb0c9', dim: '#6a7c97', field: '#0a0f1c', 'nav-bg': '#0d1424', hover: '#18233a', sel: 'color-mix(in srgb,var(--accent) 16%,#162033)', card: '#131c2e', card2: '#111a2b', 'card-line': '#1f2b42', 'rs-bg': '#0f1727', 'badge-bg': '#1c2840', 'badge-ink': '#b3c3da', 'toast-bg': '#18233a', 'lib-bg': '#0e1525', 'lib-rail-bg': '#0b1120', 'btn-hover': '#1c2840', wall: '#0b1120' },
  }),
  evergreen: dark({
    style: 'flat', layout: 'icons', radius: 8, density: 'compact', monitorsSide: 'right',
    label: 'Evergreen', since: '11', about: 'Forest green with mint: flat and borderless, slim icon menu and tighter spacing, so the most fits on a small laptop screen.',
    accent: '#4fd1a5', glass: false, wallpaper: 'theme',
    vars: { bg: '#0c1311', panel: '#111a17', panel2: '#17221e', line: '#22312b', line2: '#2f433b', ink: '#e6f0ec', muted: '#9db5ac', dim: '#6a8279', field: '#0a100e', 'nav-bg': '#0e1613', hover: '#1a2621', sel: 'color-mix(in srgb,var(--accent) 15%,#17221e)', card: '#141e1a', card2: '#121b18', 'card-line': '#22312b', 'rs-bg': '#101815', 'badge-bg': '#1d2a25', 'badge-ink': '#b4cbc2', 'toast-bg': '#1a2621', 'lib-bg': '#0f1714', 'lib-rail-bg': '#0c1311', 'btn-hover': '#1d2a25', wall: '#0c1311' },
  }),
  // ---- the looks of earlier versions (unchanged)
  glass: dark({ style: 'classic', layout: 'rail', radius: 10, density: 'cosy', monitorsSide: 'right',  label: 'Glass', since: '6–10', about: 'The look of versions 6 to 10: frosted glass panels over a dusk wallpaper, gold lamp colour.', accent: '#f2b544', glass: true, wallpaper: 'dusk', vars: {} }),
  workspace: dark({ style: 'classic', layout: 'rail', radius: 10, density: 'cosy', monitorsSide: 'right',  label: 'Workspace', since: '3–5', about: 'The look of versions 3 to 5: deep indigo night with gold, solid panels.', accent: '#f2b544', glass: false, wallpaper: 'plain', vars: {} }),
  original: dark({
    style: 'classic', layout: 'rail', radius: 7, density: 'cosy', monitorsSide: 'right',
    label: 'Original', since: '1–2', about: 'The very first look (versions 1 and 2): graphite grey with blue.', accent: '#4c8dff', glass: false, wallpaper: 'theme', nav: 'v1',
    vars: { bg: '#0f1218', panel: '#161b23', panel2: '#1c222c', line: '#262e3a', ink: '#e6eaf0', muted: '#8a96a8', dim: '#5d6878', field: '#0c0f14', 'nav-bg': '#0b0e13', hover: '#18202a', sel: '#1b2a42', card: '#161b23', card2: '#131821', 'card-line': '#262e3a', 'line2': '#3a4555', 'rs-bg': '#131821', 'lib-bg': '#11151c', 'lib-rail-bg': '#0b0e13', 'btn-hover': '#232b38', wall: '#0f1218' },
  }),
};
const VAR_KEYS = [...new Set(Object.values(THEMES).flatMap((t) => Object.keys(t.vars)))];

// ------------------------------------------------------------------ layouts
export const LAYOUTS = {
  guided: { label: 'Guided', since: '11', about: 'Names and a short line for every screen, grouped by what you are doing (Present · Prepare · Scripture · Plan), with search at the top.' },
  top: { label: 'Top bar', since: '11', about: 'Screens as tabs across the top, like a website. Leaves the full width for your work.' },
  icons: { label: 'Icons only', since: '11', about: 'A slim bar of icons (names appear when you point at them). The most room for slides.' },
  rail: { label: 'Classic', since: '1–10', about: 'The narrow bar with icons and short names, as in versions 1 to 10.' },
};

export const UI_DEFAULTS = {
  theme: 'deepam',
  colors: '', // another theme whose colours are used instead ("Colours only")
  layout: 'guided',
  accent: '#f2a93b',
  glass: false,
  glassStrength: 0.6, // 0 = solid panels, 1 = very see-through
  wallpaper: 'theme',
  zoom: 1,
  density: 'compact', // cosy | compact
  rail: 'left', // left | right
  radius: 8,
  monitorsWidth: 336,
  navWidth: 0,
  monitorsSide: 'right', // right | left
  lite: false, // smooth mode for slower computers: no moving monitors, no glass, no UI animation
};

// Settings saved before version 11 have no theme: they get the new look, keeping only size and layout choices.
const KEEP_FROM_OLD = ['zoom', 'density', 'rail', 'radius', 'monitorsWidth', 'monitorsSide', 'lite', 'navWidth'];
export const uiOf = (s) => {
  const raw = s?.ui || {};
  if (!raw.theme) return { ...UI_DEFAULTS, ...Object.fromEntries(KEEP_FROM_OLD.filter((k) => k in raw).map((k) => [k, raw[k]])) };
  return { ...UI_DEFAULTS, ...raw };
};

/** Only the colours of a theme (its accent, wallpaper and glass), keeping the current design and layout. */
export function colorsPatch(id) {
  const t = THEMES[id] || THEMES.deepam;
  return { colors: id, accent: t.accent, glass: t.glass, wallpaper: t.wallpaper };
}

/** The settings for choosing a theme: its colours, glass, wallpaper and the layout it was made with. */
export function themePatch(id, withLayout = true) {
  const t = THEMES[id] || THEMES.deepam;
  return { theme: id, colors: '', accent: t.accent, glass: t.glass, wallpaper: t.wallpaper, ...(withLayout ? { layout: t.layout, radius: t.radius, density: t.density, monitorsSide: t.monitorsSide } : {}) };
}

function mix(hex, other, t) {
  const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const a = p(hex), b = p(other);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export function applyUi(settings, api) {
  const ui = uiOf(settings);
  const root = document.documentElement.style;
  const theme = THEMES[ui.theme] || THEMES.deepam;
  // "Colours only": another theme's colours on this theme's design and layout
  const pal = THEMES[ui.colors] || theme;
  for (const k of VAR_KEYS) { if (pal.vars[k] != null) root.setProperty(`--${k}`, pal.vars[k]); else root.removeProperty(`--${k}`); }
  const acc = /^#[0-9a-f]{6}$/i.test(ui.accent) ? ui.accent : UI_DEFAULTS.accent;
  root.setProperty('--accent', acc);
  root.setProperty('--accent2', mix(acc, '#000000', 0.12));
  root.setProperty('--accent-soft', mix(acc, '#ffffff', 0.3));
  root.setProperty('--on-accent', lum(acc) > 0.55 ? '#1b1406' : '#ffffff');
  const g = Math.max(0, Math.min(1, +ui.glassStrength));
  // panel opacity goes from nearly solid (0.92) to see-through (0.45)
  root.setProperty('--glass-a', String(0.92 - g * 0.47));
  root.setProperty('--blur', `${Math.round(14 + g * 18)}px`);
  root.setProperty('--wall', ui.wallpaper === 'theme' ? (pal.vars.wall || 'var(--bg)') : (WALLPAPERS[ui.wallpaper] || WALLPAPERS.dusk).css);
  root.setProperty('--r', `${Math.max(0, Math.min(18, +ui.radius))}px`);
  root.setProperty('--mon-w', `${Math.max(260, Math.min(900, +ui.monitorsWidth || 400))}px`);
  // a menu width dragged by hand (Guided menu only; 0 = the theme's own width)
  if (ui.layout === 'guided' && +ui.navWidth) document.body.style.setProperty('--nav-w', `${Math.max(170, Math.min(380, +ui.navWidth))}px`);
  else document.body.style.removeProperty('--nav-w');
  const b = document.body.classList;
  b.toggle('glass', !!ui.glass && !ui.lite && !pal.light);
  b.toggle('light', !!pal.light);
  b.toggle('nav-v1', theme.nav === 'v1');
  for (const st of ['deepam', 'lumen', 'clear', 'soft', 'elevated', 'heritage', 'bold', 'floating', 'flat', 'classic']) b.toggle(`style-${st}`, (theme.style || 'soft') === st);
  for (const id of Object.keys(LAYOUTS)) b.toggle(`layout-${id}`, (LAYOUTS[ui.layout] ? ui.layout : 'guided') === id);
  document.documentElement.style.colorScheme = pal.light ? 'light' : 'dark';
  b.toggle('lite', !!ui.lite);
  b.toggle('simple-mode', !!settings?.simpleMode);
  b.toggle('compact', ui.density === 'compact');
  b.toggle('rail-right', ui.rail === 'right');
  b.toggle('mon-left', ui.monitorsSide === 'left');
  try { api?.zoom?.(ui.zoom); } catch { /* not in Electron */ }
}
