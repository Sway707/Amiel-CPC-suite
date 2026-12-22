// Drag the edge of any column to make it wider or narrower; double-click an edge to put it back.
// The preview/live column and the menu are saved in settings (so Settings → Look & feel stays in step);
// the panes inside each screen are remembered on this computer.
import { uiOf } from './appearance.js';

const KEY = 'deepam-panes';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const loadPanes = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const savePanes = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } };

export const MON_MIN = 260, MON_MAX = 900, NAV_MIN = 170, NAV_MAX = 380;

function drag(grip, { start, move, end, reset }) {
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const s = start(e);
    grip.setPointerCapture(e.pointerId);
    document.body.classList.add('resizing');
    grip.classList.add('on');
    const mv = (ev) => move(ev.clientX - e.clientX, s);
    const up = () => {
      grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
      document.body.classList.remove('resizing'); grip.classList.remove('on');
      end?.(s);
    };
    grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  });
  if (reset) grip.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); reset(); });
}

export function setupResize(ctx) {
  const app = document.getElementById('app'), nav = document.getElementById('nav');
  const view = document.getElementById('view'), mon = document.getElementById('monitors');
  if (!app || !view || !mon) return;
  const root = document.documentElement.style;

  const saveUi = async (patch) => {
    await ctx.api.settings.set({ ui: { ...uiOf(ctx.settings), ...patch } });
    await ctx.reloadSettings();
  };

  // ---- the preview / live column
  const monGrip = Object.assign(document.createElement('div'), { className: 'col-grip', title: 'Drag to resize the preview and live screens · double-click to reset' });
  drag(monGrip, {
    start: () => ({ w: mon.getBoundingClientRect().width, right: mon.getBoundingClientRect().left > view.getBoundingClientRect().left }),
    move: (dx, s) => { s.nw = Math.round(clamp(s.w + (s.right ? -dx : dx), MON_MIN, Math.min(MON_MAX, window.innerWidth * 0.6))); root.setProperty('--mon-w', `${s.nw}px`); place(); },
    end: (s) => { if (s.nw) saveUi({ monitorsWidth: s.nw }); },
    reset: () => saveUi({ monitorsWidth: 400 }),
  });

  // ---- the menu (only the Guided menu has a width worth changing)
  const navGrip = Object.assign(document.createElement('div'), { className: 'col-grip', title: 'Drag to resize the menu · double-click to reset' });
  drag(navGrip, {
    start: () => ({ w: nav.getBoundingClientRect().width, right: nav.getBoundingClientRect().left > view.getBoundingClientRect().left }),
    move: (dx, s) => { s.nw = Math.round(clamp(s.w + (s.right ? -dx : dx), NAV_MIN, NAV_MAX)); document.body.style.setProperty('--nav-w', `${s.nw}px`); place(); },
    end: (s) => { if (s.nw) saveUi({ navWidth: s.nw }); },
    reset: () => saveUi({ navWidth: 0 }),
  });
  app.append(monGrip, navGrip);

  // put each grip on the seam between two columns (in the middle of the gap when the design has one)
  function seam(el) {
    const r = el.getBoundingClientRect(), v = view.getBoundingClientRect(), a = app.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(app).columnGap) || 0;
    const x = r.left > v.left ? r.left - gap / 2 : r.right + gap / 2;
    return { left: x - a.left - 4, top: r.top - a.top, height: r.height, ok: r.width > 0 && r.height > 0 };
  }
  function place() {
    const m = seam(mon);
    Object.assign(monGrip.style, { left: `${m.left}px`, top: `${m.top}px`, height: `${m.height}px`, display: m.ok ? '' : 'none' });
    const guided = document.body.classList.contains('layout-guided');
    const n = seam(nav);
    Object.assign(navGrip.style, { left: `${n.left}px`, top: `${n.top}px`, height: `${n.height}px`, display: guided && n.ok ? '' : 'none' });
  }
  const ro = new ResizeObserver(() => place());
  [app, nav, view, mon].forEach((el) => ro.observe(el));
  new MutationObserver(() => requestAnimationFrame(place)).observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] });
  window.addEventListener('resize', place);
  place();

  // ---- panes inside each screen: every pane that has another pane after it gets a grip on its right edge
  let queued = false;
  const enhance = () => {
    queued = false;
    const id = view.dataset.view || 'view';
    const saved = loadPanes();
    view.querySelectorAll('.view-body').forEach((body, bi) => {
      const panes = [...body.children].filter((c) => c.classList.contains('pane'));
      panes.forEach((p, i) => {
        if (i === panes.length - 1 || p.querySelector(':scope > .pane-grip')) return;
        const key = `${id}:${bi}:${i}`;
        p.dataset.paneKey = key;
        p.dataset.w0 = p.style.width || ''; p.dataset.f0 = p.style.flex || '';
        if (saved[key]) Object.assign(p.style, { width: `${saved[key]}px`, flex: 'none' });
        const g = document.createElement('div');
        g.className = 'pane-grip'; g.title = 'Drag to resize · double-click to reset';
        drag(g, {
          start: () => ({ w: p.getBoundingClientRect().width, max: body.getBoundingClientRect().width - 220 }),
          move: (dx, s) => { s.nw = Math.round(clamp(s.w + dx, 150, Math.max(150, s.max))); Object.assign(p.style, { width: `${s.nw}px`, flex: 'none' }); },
          end: (s) => { if (s.nw) { const all = loadPanes(); all[key] = s.nw; savePanes(all); } },
          reset: () => { const all = loadPanes(); delete all[key]; savePanes(all); Object.assign(p.style, { width: p.dataset.w0, flex: p.dataset.f0 }); },
        });
        p.append(g);
      });
    });
    // the Design screen's settings column on the right
    view.querySelectorAll('.dz').forEach((dz) => {
      const insp = dz.querySelector(':scope > .dz-insp');
      if (!insp || insp.querySelector(':scope > .pane-grip')) return;
      const key = `${id}:dz`;
      const apply = (w) => { dz.style.gridTemplateColumns = w ? `minmax(0,1fr) ${w}px` : ''; };
      apply(loadPanes()[key]);
      const g = document.createElement('div');
      g.className = 'pane-grip left'; g.title = 'Drag to resize · double-click to reset';
      drag(g, {
        start: () => ({ w: insp.getBoundingClientRect().width, max: dz.getBoundingClientRect().width - 320 }),
        move: (dx, s) => { s.nw = Math.round(clamp(s.w - dx, 260, Math.max(260, s.max))); apply(s.nw); },
        end: (s) => { if (s.nw) { const all = loadPanes(); all[key] = s.nw; savePanes(all); } },
        reset: () => { const all = loadPanes(); delete all[key]; savePanes(all); apply(0); },
      });
      insp.append(g);
    });
  };
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(enhance); } }).observe(view, { childList: true, subtree: true });
  enhance();
  return { place };
}
