// One small icon set for the whole window, drawn on the same 24px grid with the same stroke and
// round ends, so every button and tab reads as part of one hand-made family. No emoji in the chrome.
const S = (d, extra = '') => `<path d="${d}"${extra}/>`;
const C = (cx, cy, r, fill = false) => `<circle cx="${cx}" cy="${cy}" r="${r}"${fill ? ' fill="currentColor" stroke="none"' : ''}/>`;
const R = (x, y, w, h, rx = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;

const ICONS = {
  // ---- screens
  show: R(3, 5, 18, 14, 2.5) + `<path d="M10 9.2l5 2.8-5 2.8z" fill="currentColor" stroke="none"/>`,
  live: C(12, 12, 2.2, true) + S('M7.7 7.7a6 6 0 000 8.6M16.3 7.7a6 6 0 010 8.6M4.9 4.9a10 10 0 000 14.2M19.1 4.9a10 10 0 010 14.2'),
  songs: S('M9 17.5V6l10-2v11.5') + C(6.5, 17.5, 2.5) + C(16.5, 15.5, 2.5),
  slides: R(3.5, 4.5, 17, 11.5, 2.2) + S('M12 16v3.5M8.5 19.5h7'),
  design: S('M12 3.5a8.5 8.5 0 100 17c1.4 0 2-.9 2-1.8 0-1-.8-1.5-.8-2.4 0-1 .8-1.8 2-1.8h2.3a3 3 0 003-3A8.5 8.5 0 0012 3.5z') + C(7.6, 11.6, 1.05, true) + C(10.8, 8.2, 1.05, true) + C(15.2, 8.9, 1.05, true),
  bible: S('M12 6.5C10.3 5.1 7.8 4.6 4.5 5v13c3.3-.4 5.8.1 7.5 1.5 1.7-1.4 4.2-1.9 7.5-1.5V5c-3.3-.4-5.8.1-7.5 1.5zM12 6.5v13'),
  lexicon: S('M11 18.6c-1.6-1.1-3.7-1.5-6.3-1.3V5.2c2.6-.2 4.7.2 6.3 1.3 1.6-1.1 3.7-1.5 6.3-1.3v5.6M11 18.6V6.5') + C(16.3, 16.3, 3.4) + S('M18.8 18.8l2.7 2.7'),
  service: R(3.5, 5.5, 17, 14.5, 2.5) + S('M3.5 10.5h17M8 3.5v4M16 3.5v4M9 14.8l2 2 4-4'),
  notes: S('M6 8.3a3.1 3.1 0 106 0 3.1 3.1 0 00-6 0zM2.8 19c.6-3.1 3-4.9 6.2-4.9s5.6 1.8 6.2 4.9M14.6 6.2a2.4 2.4 0 104.8 0 2.4 2.4 0 00-4.8 0zM17.4 13.7c2 .4 3.3 1.8 3.8 4.2'),
  settings: S('M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1') + C(15, 7, 2) + C(9, 12, 2) + C(17, 17, 2),

  // ---- actions
  search: C(11, 11, 6.8) + S('M16 16l5 5'),
  plus: S('M12 5v14M5 12h14'),
  minus: S('M5 12h14'),
  x: S('M6 6l12 12M18 6L6 18'),
  check: S('M5 12.5l4.5 4.5L19 7'),
  trash: S('M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5'),
  edit: S('M4 20l1.1-4L15.6 5.4a1.7 1.7 0 012.4 0l.6.6a1.7 1.7 0 010 2.4L8 19l-4 1zM13.6 7.4l3 3'),
  play: `<path d="M8 5.2v13.6L19 12z" fill="currentColor"/>`,
  pause: `<path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor"/>`,
  stop: `<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>`,
  prev: S('M14.5 6l-6 6 6 6'),
  next: S('M9.5 6l6 6-6 6'),
  up: S('M6 14.5l6-6 6 6'),
  down: S('M6 9.5l6 6 6-6'),
  arrowLeft: S('M19 12H5M11 6l-6 6 6 6'),
  arrowRight: S('M5 12h14M13 6l6 6-6 6'),
  external: S('M13 5h6v6M19 5l-8.5 8.5M18 13.5V18a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 014 18V6.5A1.5 1.5 0 015.5 5H10'),
  undo: S('M4.5 9.5h9.5a5 5 0 010 10h-3.5M4.5 9.5l4-4M4.5 9.5l4 4'),
  refresh: S('M4.2 12a7.8 7.8 0 0113.3-5.5l2.2 2.2M19.8 4.2v4.7h-4.7M19.8 12a7.8 7.8 0 01-13.3 5.5l-2.2-2.2M4.2 19.8v-4.7h4.7'),
  clock: C(12, 12, 8.4) + S('M12 7.2V12l3.1 2'),
  copy: R(8.5, 8.5, 11, 11, 2) + S('M15.5 5.5A1.5 1.5 0 0014 4H6a2 2 0 00-2 2v8a1.5 1.5 0 001.5 1.5'),
  folder: S('M3.5 6.5a2 2 0 012-2h4l2 2.5h7a2 2 0 012 2v8.5a2 2 0 01-2 2h-13a2 2 0 01-2-2z'),
  download: S('M12 4v11M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15'),
  upload: S('M12 15V4M7.5 8.5L12 4l4.5 4.5M4.5 19.5h15'),
  save: S('M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6'),
  globe: C(12, 12, 8.4) + S('M3.6 12h16.8M12 3.6c2.6 2.4 4 5.3 4 8.4s-1.4 6-4 8.4c-2.6-2.4-4-5.3-4-8.4s1.4-6 4-8.4z'),
  list: S('M8.5 6.5h11.5M8.5 12h11.5M8.5 17.5h11.5') + C(4.4, 6.5, 1.1, true) + C(4.4, 12, 1.1, true) + C(4.4, 17.5, 1.1, true),
  grid: R(3.5, 3.5, 7, 7, 1.8) + R(13.5, 3.5, 7, 7, 1.8) + R(3.5, 13.5, 7, 7, 1.8) + R(13.5, 13.5, 7, 7, 1.8),
  verseList: S('M9 6.5h11M9 12h11M9 17.5h11') + S('M3.6 6.6l1.5 1.5 2.6-2.9M3.6 12.1l1.5 1.5 2.6-2.9'),
  image: R(3.5, 5, 17, 14, 2.5) + C(8.4, 10, 1.6) + S('M4 17.2l5-4.4 4 3.4 3-2.4 4.5 3.4'),
  video: R(3, 6, 13, 12, 2.5) + S('M16 10.4l5-3v9.2l-5-3z'),
  layers: S('M12 3.6l8.8 4.7-8.8 4.7-8.8-4.7zM3.4 12.2l8.6 4.6 8.6-4.6M3.4 16.3l8.6 4.6 8.6-4.6'),
  monitor: R(3, 5, 18, 12, 2.2) + S('M8.5 20.5h7M12 17v3.5'),
  eye: S('M2.6 12S6.2 5.6 12 5.6 21.4 12 21.4 12 17.8 18.4 12 18.4 2.6 12 2.6 12z') + C(12, 12, 2.6),
  caption: R(3, 5.5, 18, 13, 2.5) + S('M6.5 11h4.5M6.5 14.5h3M14 11h3.5M14 14.5h3.5'),
  alert: S('M4 10v4h3l8 4V6l-8 4H4zM18.2 9.4a3.6 3.6 0 010 5.2M7 14v4.5'),
  annotate: S('M4 20h16M6.4 16.2l1-3.8L16.8 3a1.8 1.8 0 012.5 0l.7.7a1.8 1.8 0 010 2.5L10.6 15.6l-4.2.6zM14.9 4.9l3.2 3.2'),
  flame: S('M12 3.6c.3 2.6 4 4.4 4 8.2a4 4 0 01-8 0c0-1.6.8-2.8 1.7-3.9.3 1.1 1 1.8 1.7 2-.5-2.2 0-4.5.6-6.3zM8.2 20.2h7.6'),
  volume: S('M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4.2 4.2 0 010 6M18 6.5a7.5 7.5 0 010 11'),
  volumeX: S('M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5'),
  mic: R(9, 3.5, 6, 10.5, 3) + S('M5.5 11.5a6.5 6.5 0 0013 0M12 18v3'),
  sparkle: S('M11 3.5c.6 4.2 2.2 5.8 6.4 6.4-4.2.6-5.8 2.2-6.4 6.4-.6-4.2-2.2-5.8-6.4-6.4 4.2-.6 5.8-2.2 6.4-6.4zM18.4 14.4c.3 2 1.1 2.8 3.1 3.1-2 .3-2.8 1.1-3.1 3.1-.3-2-1.1-2.8-3.1-3.1 2-.3 2.8-1.1 3.1-3.1z'),
  info: C(12, 12, 8.4) + S('M12 11v5.2M12 7.9v.2'),
  refreshPlay: S('M4.2 12a7.8 7.8 0 0113.3-5.5l2.2 2.2M19.8 4.2v4.7h-4.7M19.8 12a7.8 7.8 0 01-13.3 5.5l-2.2-2.2'),
  dot: C(12, 12, 3.4, true),
  more: C(5, 12, 1.4, true) + C(12, 12, 1.4, true) + C(19, 12, 1.4, true),
};

/** SVG markup for an icon name (24px grid, inherits text colour). */
export function ico(name, cls = '') {
  const body = ICONS[name] || ICONS.dot;
  return `<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** True when the name has its own drawing (not the fallback dot). */
export const hasIcon = (name) => Object.prototype.hasOwnProperty.call(ICONS, name);

/** Replace every <span data-ic="name"> placeholder in a root with its drawing. */
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-ic]').forEach((el) => {
    if (el.dataset.icDone) return;
    el.innerHTML = ico(el.dataset.ic);
    el.dataset.icDone = '1';
  });
}
