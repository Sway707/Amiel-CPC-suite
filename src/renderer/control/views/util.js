import { mozhi } from '../../../shared/malayalam.js';

/** Live Manglish typing: converts each Latin word to Malayalam when you press space/enter/punctuation. */
export function attachManglish(input, enabled) {
  input.addEventListener('keydown', (e) => {
    if (!enabled()) return;
    if (!(e.key === ' ' || e.key === 'Enter' || /^[.,;:!?)]$/.test(e.key))) return;
    const pos = input.selectionStart;
    if (pos !== input.selectionEnd) return;
    const before = input.value.slice(0, pos);
    const m = before.match(/([A-Za-z~_]+)$/);
    if (!m) return;
    const conv = mozhi(m[1]);
    input.value = before.slice(0, -m[1].length) + conv + input.value.slice(pos);
    const np = pos - m[1].length + conv.length;
    input.setSelectionRange(np, np);
    input.dispatchEvent(new Event('input'));
  });
}

/** Render a list of items as scaled thumbnails. */
export function thumbGrid(ctx, items, { onClick, onDbl, selected = -1, live = -1, captions } = {}) {
  const { h } = ctx;
  const grid = h('div', { class: 'thumbs' });
  items.forEach((it, i) => {
    const mon = h('div', { class: 'monitor' });
    const th = h('div', { class: 'thumb' + (i === selected ? ' sel' : '') + (i === live ? ' live' : ''), onclick: () => onClick?.(it, i), ondblclick: () => onDbl?.(it, i) }, mon,
      h('div', { class: 'cap' }, h('span', {}, captions ? captions(it, i) : `${i + 1}`), h('span', {}, i === live ? '● LIVE' : '')));
    grid.append(th);
    requestAnimationFrame(() => ctx.renderMonitor(mon, ctx.itemState(it)));
  });
  return grid;
}

export function debounce(fn, ms = 200) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
