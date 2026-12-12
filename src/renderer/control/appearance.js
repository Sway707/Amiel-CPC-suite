// How the app itself looks (not the projector): accent colour, frosted glass, wallpaper, size and layout.
// Stored in settings.ui and applied as CSS variables and body classes.

export const ACCENTS = {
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
};

export const UI_DEFAULTS = {
  accent: '#f2b544',
  glass: true,
  glassStrength: 0.6, // 0 = solid panels, 1 = very see-through
  wallpaper: 'dusk',
  zoom: 1,
  density: 'cosy', // cosy | compact
  rail: 'left', // left | right
  radius: 10,
  monitorsWidth: 400,
  monitorsSide: 'right', // right | left
  lite: false, // smooth mode for slower computers: no moving monitors, no glass, no UI animation
};

export const uiOf = (s) => ({ ...UI_DEFAULTS, ...(s?.ui || {}) });

function mix(hex, other, t) {
  const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const a = p(hex), b = p(other);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export function applyUi(settings, api) {
  const ui = uiOf(settings);
  const root = document.documentElement.style;
  const acc = /^#[0-9a-f]{6}$/i.test(ui.accent) ? ui.accent : UI_DEFAULTS.accent;
  root.setProperty('--accent', acc);
  root.setProperty('--accent2', mix(acc, '#000000', 0.12));
  root.setProperty('--accent-soft', mix(acc, '#ffffff', 0.3));
  root.setProperty('--on-accent', lum(acc) > 0.55 ? '#1b1406' : '#ffffff');
  const g = Math.max(0, Math.min(1, +ui.glassStrength));
  // panel opacity goes from nearly solid (0.92) to see-through (0.45)
  root.setProperty('--glass-a', String(0.92 - g * 0.47));
  root.setProperty('--blur', `${Math.round(14 + g * 18)}px`);
  root.setProperty('--wall', (WALLPAPERS[ui.wallpaper] || WALLPAPERS.dusk).css);
  root.setProperty('--r', `${Math.max(0, Math.min(18, +ui.radius))}px`);
  root.setProperty('--mon-w', `${Math.max(300, Math.min(620, +ui.monitorsWidth || 400))}px`);
  const b = document.body.classList;
  b.toggle('glass', !!ui.glass && !ui.lite);
  b.toggle('lite', !!ui.lite);
  b.toggle('compact', ui.density === 'compact');
  b.toggle('rail-right', ui.rail === 'right');
  b.toggle('mon-left', ui.monitorsSide === 'left');
  try { api?.zoom?.(ui.zoom); } catch { /* not in Electron */ }
}
