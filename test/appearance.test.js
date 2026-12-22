import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, LAYOUTS, uiOf, themePatch, colorsPatch, UI_DEFAULTS } from '../src/renderer/control/appearance.js';

test('settings from before version 11 get the new look but keep size and side choices', () => {
  const ui = uiOf({ ui: { accent: '#5aa9ff', glass: true, wallpaper: 'ocean', zoom: 1.15, rail: 'right', monitorsSide: 'left' } });
  assert.equal(ui.theme, 'deepam');
  assert.equal(ui.layout, 'guided');
  assert.equal(ui.glass, false);
  assert.equal(ui.zoom, 1.15);
  assert.equal(ui.rail, 'right');
  assert.equal(ui.monitorsSide, 'left');
  assert.deepEqual(uiOf({}), UI_DEFAULTS);
});

test('every version’s look can be chosen, with the layout it came with', () => {
  const since = Object.values(THEMES).map((t) => t.since);
  for (const v of ['1–2', '3–5', '6–10', '11', '19', '20', '21']) assert.ok(since.includes(v), v);
  assert.equal(THEMES.deepam.style, 'deepam');
  assert.equal(THEMES.deepam.layout, 'guided');
  assert.equal(themePatch('deepam').accent, '#f2a93b');
  assert.deepEqual(themePatch('glass'), { theme: 'glass', colors: '', accent: '#f2b544', glass: true, wallpaper: 'dusk', layout: 'rail', radius: 10, density: 'cosy', monitorsSide: 'right' });
  assert.deepEqual(colorsPatch('midnight'), { colors: 'midnight', accent: '#5aa9ff', glass: false, wallpaper: 'theme' });
  assert.equal(themePatch('original').accent, '#4c8dff');
  assert.equal(uiOf({ ui: themePatch('daylight') }).theme, 'daylight');
  assert.deepEqual(Object.keys(LAYOUTS).sort(), ['guided', 'icons', 'rail', 'top']);
});

test('the house look is compact by default: narrower preview panel, tighter corners, smaller spacing', () => {
  assert.equal(UI_DEFAULTS.theme, 'deepam');
  assert.equal(UI_DEFAULTS.density, 'compact');
  assert.ok(UI_DEFAULTS.monitorsWidth <= 340, 'preview / live panel is narrower than before');
  assert.ok(UI_DEFAULTS.radius <= 8);
  assert.equal(THEMES.deepam.monitorsWidth, undefined);
  assert.equal(THEMES.deepam.density, 'compact');
});

test('themes are readable: body text stands out from the background', () => {
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [id, t] of Object.entries(THEMES)) {
    if (!t.vars.ink) continue;
    assert.ok(ratio(t.vars.ink, t.vars.panel) >= 7, `${id} text`);
    assert.ok(ratio(t.vars.muted, t.vars.panel) >= 4.5, `${id} secondary text ${ratio(t.vars.muted, t.vars.panel).toFixed(2)}`);
  }
});

test('minimum slide text size raises the smallest size and never shrinks the largest', async () => {
  const { DEFAULT_THEME, withMinText } = await import('../src/shared/render.js');
  const th = { ...DEFAULT_THEME };
  assert.equal(withMinText(th, 0), th);
  const a = withMinText(th, 60);
  assert.equal(a.minFontSize, 60);
  assert.equal(a.maxFontSize, DEFAULT_THEME.maxFontSize);
  const b = withMinText({ ...th, maxFontSize: 40 }, 60);
  assert.equal(b.minFontSize, 60);
  assert.equal(b.maxFontSize, 60);
  assert.equal(withMinText(th, 999).minFontSize, 240, 'size is capped');
});
