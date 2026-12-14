// Tools that most presentation programs have, for the operator:
// quick alerts (nursery calls, cars), slides that move on by themselves, a test pattern
// for lining up the projector, and the song usage report for CCLI.
import { ALERT_PRESETS, alertText } from '../../shared/tools.js';

let ctx, h;

export function initTools(c) {
  ctx = c; h = c.h;
  Object.assign(ctx, { showAlert, hideAlert, alertDialog, startAuto, stopAuto, testPattern, usageDialog });
  ctx.auto = { on: false, sec: +localStorage.getItem('deepam-auto-sec') || 8, loop: localStorage.getItem('deepam-auto-loop') !== '0' };
}

// ------------------------------------------------------------------ alerts
let alertTimer = null;
export function showAlert(alert) {
  clearTimeout(alertTimer);
  ctx.live.alert = { ...alert, shownAt: Date.now() };
  if (alert.seconds > 0) alertTimer = setTimeout(hideAlert, alert.seconds * 1000);
  ctx.sendLive(); ctx.emit('alert', ctx.live.alert);
}
export function hideAlert() {
  clearTimeout(alertTimer);
  if (!ctx.live.alert) return;
  ctx.live.alert = null;
  ctx.sendLive(); ctx.emit('alert', null);
}

export function alertDialog() {
  const last = JSON.parse(localStorage.getItem('deepam-alert') || '{}');
  const st = { preset: last.preset || 'nursery', value: '', lang: last.lang || (ctx.settings.uiLang === 'ml' ? 'ml' : 'en'), seconds: last.seconds ?? 30, position: last.position || 'bottom', scroll: !!last.scroll };
  const preview = h('div', { class: 'alert-preview ml' });
  const value = h('input', { type: 'text', class: 'ml', autocomplete: 'off' });
  const valueLabel = h('label', {});
  const presets = h('div', { class: 'chips' });
  const seg = (opts, key) => {
    const el = h('div', { class: 'seg' });
    const draw = () => { el.innerHTML = ''; el.append(...opts.map(([k, l]) => h('button', { class: st[key] === k ? 'on' : '', onclick: () => { st[key] = k; draw(); refresh(); } }, l))); };
    draw(); return el;
  };
  const refresh = () => {
    const p = ALERT_PRESETS.find((x) => x.id === st.preset);
    presets.innerHTML = '';
    presets.append(...ALERT_PRESETS.map((x) => h('button', { class: x.id === st.preset ? 'on' : '', onclick: () => { st.preset = x.id; refresh(); value.focus(); } }, x.label)));
    valueLabel.textContent = p.id === 'custom' ? 'Words to show' : p.needs || '';
    value.parentElement && (value.parentElement.style.display = p.needs || p.id === 'custom' ? '' : 'none');
    value.placeholder = p.id === 'custom' ? 'e.g. The car park gate closes at 1 pm' : p.needs ? `${p.needs}…` : '';
    preview.textContent = alertText(st.preset, value.value, st.lang) || ' ';
  };
  value.addEventListener('input', refresh);
  const show = () => {
    const text = alertText(st.preset, value.value, st.lang);
    if (!text || /—$/.test(text)) { value.focus(); ctx.toast('Type the number or name first', true); return; }
    localStorage.setItem('deepam-alert', JSON.stringify({ preset: st.preset, lang: st.lang, seconds: st.seconds, position: st.position, scroll: st.scroll }));
    showAlert({ text, seconds: st.seconds, position: st.position, scroll: st.scroll });
    close();
    ctx.toast(st.seconds ? `Alert on screen for ${st.seconds} seconds` : 'Alert on screen until you hide it');
  };
  value.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); show(); } });
  const body = h('div', { class: 'alert-dlg' },
    h('div', { class: 'muted' }, 'Shows a message across the bottom of the audience screens over whatever is on, then goes away by itself. Use it for nursery calls, cars or anything urgent.'),
    presets,
    h('div', {}, valueLabel, value),
    h('div', { class: 'row wrap', style: { gap: '14px' } },
      h('div', {}, h('label', {}, 'Language'), seg([['en', 'English'], ['ml', 'മലയാളം']], 'lang')),
      h('div', {}, h('label', {}, 'Show for'), seg([[15, '15 s'], [30, '30 s'], [60, '1 min'], [0, 'Until hidden']], 'seconds')),
      h('div', {}, h('label', {}, 'Where'), seg([['bottom', 'Bottom'], ['top', 'Top']], 'position')),
      h('div', {}, h('label', {}, 'Style'), seg([[false, 'Still'], [true, 'Scrolling']], 'scroll'))),
    h('div', {}, h('label', {}, 'It will say'), preview));
  const buttons = [
    ctx.live.alert ? h('button', { onclick: () => { hideAlert(); close(); } }, 'Hide the alert on screen') : null,
    h('span', { class: 'sp' }),
    h('button', { class: 'primary', onclick: show }, '📣 Show on screen'),
  ].filter(Boolean);
  const close = ctx.modal({ title: '📣 Alert', body, buttons, cls: 'alert-modal' });
  refresh();
  setTimeout(() => value.focus(), 30);
}

// ------------------------------------------------------------------ slides that move on by themselves
let autoTimer = null;
export function startAuto(sec = ctx.auto.sec, loop = ctx.auto.loop) {
  Object.assign(ctx.auto, { on: true, sec, loop });
  localStorage.setItem('deepam-auto-sec', String(sec)); localStorage.setItem('deepam-auto-loop', loop ? '1' : '0');
  const list = ctx.live.list;
  if (!list?.items?.length) { ctx.toast('Put a song or slides on the screen first', true); ctx.auto.on = false; ctx.emit('auto', ctx.auto); return; }
  if (!ctx.live.program) ctx.goLive(list.items[list.index] || list.items[0], list);
  clearInterval(autoTimer);
  autoTimer = setInterval(() => {
    const L = ctx.live.list;
    if (!L?.items?.length || ctx.live.black) return;
    if (L.index < L.items.length - 1) ctx.goLive(L.items[L.index + 1], L);
    else if (ctx.auto.loop) ctx.goLive(L.items[0], L);
    else stopAuto();
  }, Math.max(2, sec) * 1000);
  ctx.emit('auto', ctx.auto);
}
export function stopAuto() {
  clearInterval(autoTimer); autoTimer = null;
  if (!ctx.auto.on) return;
  ctx.auto.on = false;
  ctx.emit('auto', ctx.auto);
}

// ------------------------------------------------------------------ test pattern
export function testPattern() {
  const L = ctx.live;
  if (L.special?.kind === 'test') { L.special = null; ctx.sendLive(); return; }
  L.black = false;
  L.special = { kind: 'test', content: { name: ctx.settings.churchName || 'Deepam Suite' }, label: 'Test pattern' };
  ctx.sendLive();
  ctx.toast('Test pattern on the screens. Press Next, Esc or the button again to take it off.');
}

// ------------------------------------------------------------------ song usage report (CCLI)
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export async function usageDialog() {
  const today = new Date();
  const from = h('input', { type: 'date', value: iso(new Date(today.getFullYear(), today.getMonth() - 3, today.getDate())) });
  const to = h('input', { type: 'date', value: iso(today) });
  const out = h('div', { class: 'usage-out' });
  const draw = async () => {
    const rows = await ctx.api.usage.report({ from: from.value, to: to.value });
    out.innerHTML = '';
    if (!rows.length) { out.append(h('div', { class: 'muted pad' }, 'No songs were shown in these dates. Songs are counted once a day when they go on the screen.')); return; }
    out.append(h('div', { class: 'muted', style: { margin: '4px 0 8px' } }, (() => { const n = rows.reduce((a, r) => a + r.count, 0); return `${rows.length} song${rows.length === 1 ? '' : 's'}, shown ${n === 1 ? 'once' : `${n} times`}`; })()),
      h('table', { class: 'usage-table' },
        h('thead', {}, h('tr', {}, ...['Song', 'Author', 'CCLI no.', 'Times', 'Last used'].map((x) => h('th', {}, x)))),
        h('tbody', {}, ...rows.map((r) => h('tr', {}, h('td', { class: 'ml' }, r.title), h('td', { class: 'ml' }, r.author || ''), h('td', {}, r.ccli || ''), h('td', { style: { textAlign: 'right' } }, String(r.count)), h('td', {}, r.dates.at(-1)))))));
  };
  from.addEventListener('change', draw); to.addEventListener('change', draw);
  const body = h('div', {},
    h('div', { class: 'muted' }, 'Every song that goes on the screen is counted once a day. Use this list for your CCLI copy report, or to see which songs you sing most.'),
    h('div', { class: 'row', style: { gap: '10px', margin: '10px 0' } }, h('label', { class: 'inline' }, 'From ', from), h('label', { class: 'inline' }, 'to ', to)),
    out);
  const close = ctx.modal({ title: '📊 Song usage', body, cls: 'usage-modal', buttons: [
    h('button', { class: 'ghost', onclick: async () => { if (!confirm('Forget all song usage so far?')) return; await ctx.api.usage.clear(); draw(); } }, 'Start again'),
    h('span', { class: 'sp' }),
    h('button', { class: 'primary', onclick: async () => { const p = await ctx.api.usage.export({ from: from.value, to: to.value }); if (p) ctx.toast('Saved – opens in Excel'); } }, 'Save as spreadsheet (CSV)'),
  ] });
  await draw();
  return close;
}

