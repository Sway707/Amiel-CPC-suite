// Annotate: draw on the live verse or slide (pen, highlighter, text notes, erase).
// The marks go to the projector together with the slide. They clear when the next slide goes live.
import { annotationSvg } from '../../shared/render.js';
import { ico } from './icons.js';

let ctx, h;
const ic = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ico(name) });
const COLORS = ['#ff4d4d', '#ffd43b', '#4dff88', '#4dd2ff', '#ffffff'];
const S = { on: false, tool: 'pen', color: '#ff4d4d', hlColor: '#ffd43b', size: 6, drawing: null };

function init(c) {
  ctx = c; h = c.h;
  ctx.toggleAnnotate = toggle;
  ctx.annotateOn = () => S.on;
  ctx.on('annotation', drawPad);
}

function drawPad() {
  const bar = document.getElementById('annotBar');
  const pad = document.getElementById('annotPad');
  if (!bar || !pad) return;
  pad.innerHTML = annotationSvg(ctx.live.annotation) + livePreview();
}

function livePreview() {
  const d = S.drawing;
  if (!d) return '';
  const pts = d.pts || [];
  if (!pts.length) return '';
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${Math.round(p[0])} ${Math.round(p[1])}`).join(' ');
  const width = d.t === 'hl' ? d.width : d.width;
  return `<svg class="annot-layer" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg"><path d="${path}" fill="none" stroke="${d.color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${d.t === 'hl' ? ' opacity="0.38"' : ''}/></svg>`;
}

function toggle(force) {
  S.on = force ?? !S.on;
  if (!S.on) { S.drawing = null; drawPad(); }
  document.body.classList.toggle('annotating', S.on);
  const bar = document.getElementById('annotBar');
  const btn = document.getElementById('annotToggle');
  bar?.classList.toggle('on', S.on);
  if (btn) { btn.classList.toggle('primary', S.on); btn.replaceChildren(ic('edit'), S.on ? ' Annotating — draw on Live' : ' Annotate'); }
  if (S.on && !toggle.hinted) { toggle.hinted = true; ctx.toast('Draw on the Live screen. Marks go to the projector and clear when the next slide goes live.'); }
}

async function initAnnotation(c) {
  init(c);
  const bar = document.getElementById('annotBar');
  const lvMon = document.getElementById('lvMon');
  if (!bar || !lvMon) return;
  const toggleBtn = h('button', { id: 'annotToggle', title: 'Draw on the verse or slide (A)', onclick: () => toggle() }, ic('edit'), ' Annotate');
  let tools, colorRow, sizeIn;
  const setTool = (tool) => {
    S.tool = tool;
    tools?.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
  };
  tools = h('div', { class: 'annot-tools' },
    h('button', { 'data-tool': 'pen', class: 'on', title: 'Pen: draw free lines', onclick: () => setTool('pen') }, ic('edit'), ' Pen'),
    h('button', { 'data-tool': 'hl', title: 'Highlighter: wide see-through stroke', onclick: () => { S.hlColor = S.color === '#ffffff' ? '#ffd43b' : S.color; setTool('hl'); } }, ic('annotate'), ' Highlighter'),
    h('button', { 'data-tool': 'note', title: 'Text note: click a spot on the screen, then type', onclick: () => setTool('note') }, ic('caption'), ' Note'),
    h('button', { 'data-tool': 'erase', title: 'Erase: click a mark to remove it', onclick: () => setTool('erase') }, ic('x'), ' Erase'));
  colorRow = h('span', { class: 'annot-colors' }, ...COLORS.map((col) => h('button', { class: 'swatch small-sw' + (col === S.color ? ' on' : ''), style: { background: col }, title: `Colour ${col}`, onclick: (e) => {
    S.color = col; if (S.tool === 'hl') S.hlColor = col === '#ffffff' ? '#ffd43b' : col;
    colorRow.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('on', x === e.currentTarget));
  } })));
  sizeIn = h('input', { type: 'range', min: 2, max: 36, step: 1, value: S.size, title: 'Pen size', oninput: (e) => { S.size = +e.target.value; } });
  tools.append(colorRow, sizeIn,
    h('button', { title: 'Undo the last mark', onclick: undoOne }, ic('undo'), ' Undo'),
    h('button', { title: 'Remove all marks', onclick: clearMarks }, ic('trash'), ' Clear'),
    h('span', { class: 'dim small annot-hint' }, 'Draw on the Live screen'));
  bar.append(toggleBtn, tools);

  // the drawing surface sits on top of the Live monitor, scaled to 1920×1080
  const pad = h('div', { id: 'annotPad', class: 'annot-pad', title: 'Draw on the verse or slide here' });
  lvMon.append(pad);
  const pos = (e) => {
    const r = pad.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1920, ((e.clientX - r.left) / Math.max(1, r.width)) * 1920)),
      Math.max(0, Math.min(1080, ((e.clientY - r.top) / Math.max(1, r.height)) * 1080)),
    ];
  };
  const commit = () => {
    ctx.live.annotation = { strokes: [...(ctx.live.annotation?.strokes || [])] };
    ctx.sendLive();
    ctx.emit('annotation', ctx.live.annotation);
  };
  const hit = (s, x, y) => {
    if (!s) return false;
    if (s.t === 'note') return Math.abs(x - s.x) < 220 && Math.abs(y - s.y) < 60;
    const r = Math.max(44, (s.width || 6) * 2.2);
    return (s.pts || []).some((p) => Math.hypot(p[0] - x, p[1] - y) < r);
  };

  pad.addEventListener('pointerdown', (e) => {
    if (!S.on) return;
    e.preventDefault(); e.stopPropagation();
    const [x, y] = pos(e);
    const strokes = [...(ctx.live.annotation?.strokes || [])];
    if (S.tool === 'erase') {
      const i = strokes.map((s, k) => (hit(s, x, y) ? k : -1)).filter((k) => k >= 0).pop();
      if (i == null) return;
      strokes.splice(i, 1);
      ctx.live.annotation = { strokes };
      ctx.sendLive(); ctx.emit('annotation', ctx.live.annotation);
      return;
    }
    if (S.tool === 'note') {
      const text = prompt('Note to show on the screen:', '');
      if (!text || !text.trim()) return;
      strokes.push({ t: 'note', x, y, text: text.trim().slice(0, 80), color: S.color, size: 40 + S.size * 2 });
      ctx.live.annotation = { strokes };
      ctx.sendLive(); ctx.emit('annotation', ctx.live.annotation);
      return;
    }
    const hl = S.tool === 'hl';
    S.drawing = { t: hl ? 'hl' : 'pen', color: hl ? S.hlColor : S.color, width: hl ? S.size * 4 : S.size, pts: [[x, y]] };
    drawPad();
    try { pad.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  pad.addEventListener('pointermove', (e) => {
    const d = S.drawing;
    if (!d) return;
    e.preventDefault();
    const [x, y] = pos(e);
    const last = d.pts[d.pts.length - 1];
    if (Math.hypot(x - last[0], y - last[1]) < 3) return;
    d.pts.push([x, y]);
    drawPad();
  });
  const finish = () => {
    const d = S.drawing;
    if (!d) return;
    S.drawing = null;
    const strokes = [...(ctx.live.annotation?.strokes || []), d];
    ctx.live.annotation = { strokes };
    ctx.sendLive();
    ctx.emit('annotation', ctx.live.annotation);
  };
  pad.addEventListener('pointerup', finish);
  pad.addEventListener('pointercancel', finish);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  ctx.on('live', () => { if (S.on && !document.getElementById('annotBar')?.classList.contains('on')) toggle(false); });
}

function undoOne() {
  const strokes = [...(ctx.live.annotation?.strokes || [])];
  if (!strokes.length) return;
  strokes.pop();
  ctx.live.annotation = { strokes };
  ctx.sendLive();
  ctx.emit('annotation', ctx.live.annotation);
}

function clearMarks() {
  if (!(ctx.live.annotation?.strokes || []).length) return;
  ctx.live.annotation = { strokes: [] };
  ctx.sendLive();
  ctx.emit('annotation', ctx.live.annotation);
}

export { initAnnotation };
