// Slide pack art for Deepam Suite: 100 drawn looks (50 still, 50 moving) plus 16 Atelier looks made
// from public-domain artworks (see pack-assets/CREDITS.md). Drawn looks use SVG and CSS only; Atelier
// looks use packaged JPEGs. The pack works offline and on every output (projector, OBS, lower third,
// previews). Text is added by the normal slide renderer, never by this file.

export const PACK_FAMILIES = ['Curtain', 'Emblem', 'Halo', 'Floral', 'Brush', 'Glow', 'Gothic', 'Sky', 'Atelier'];

const H = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
const A = (hex, a) => {
  const h = H(hex, '#ffffff').slice(1);
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
};
const lumOf = (hex) => { const x = H(hex, '#ffffff').slice(1); return (0.2126 * parseInt(x.slice(0, 2), 16) + 0.7152 * parseInt(x.slice(2, 4), 16) + 0.0722 * parseInt(x.slice(4, 6), 16)) / 255; };
/** Veil colour for a look: its own base colour when that already suits the text, or a dark/light fallback. */
const veilBase = (ink, base) => {
  const lightText = lumOf(ink) > 0.6;
  let col = H(base, '#0b1020');
  if (lightText && lumOf(col) > 0.42) col = '#0b0906';
  if (!lightText && lumOf(col) < 0.5) col = '#f2e8d4';
  return { lightText, col };
};
function rnd(i, salt = 1) { const x = Math.sin((i + 1) * 12.9898 * salt + 78.233) * 43758.5453; return x - Math.floor(x); }
const n = (v) => (Math.round(v * 10) / 10).toString();
const svg = (inner, cls = '') => `<svg class="pk-svg${cls ? ' ' + cls : ''}" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${inner}</svg>`;
const soft = (x, y, size, color, op, cls = '', d = 8, dl = 0) =>
  `<i class="pk-soft${cls ? ' ' + cls : ''}" style="left:${n((x / 1920) * 100)}%;top:${n((y / 1080) * 100)}%;width:${Math.round(size)}px;height:${Math.round(size)}px;background:radial-gradient(circle,${A(color, op)} 0%,${A(color, op * 0.45)} 34%,transparent 68%);--d:${d}s;--dl:${dl}s"></i>`;
const dot = (x, y, size, color, op, cls = '', d = 10, dl = 0, ring = false) =>
  `<i class="pk-dot${cls ? ' ' + cls : ''}" style="left:${n((x / 1920) * 100)}%;top:${n((y / 1080) * 100)}%;width:${Math.round(size)}px;height:${Math.round(size)}px;--dc:${ring ? 'transparent' : A(color, op)};--d:${d}s;--dl:${dl}s;${ring ? `background:radial-gradient(circle,transparent 42%,${A(color, op * 0.8)} 68%,transparent 82%);box-shadow:inset 0 0 ${Math.round(size / 5)}px ${A(color, op * 0.5)};` : ''}"></i>`;
const beam = (x, y, w, h, rot, color, op, cls = '', d = 10, dl = 0) =>
  `<i class="pk-beam${cls ? ' ' + cls : ''}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(w)}px;height:${Math.round(h)}px;--rot:${rot}deg;background:linear-gradient(90deg,transparent,${A(color, op)} 42%,${A(color, op * 0.85)} 58%,transparent);--d:${d}s;--dl:${dl}s"></i>`;
const fan = (x, y, size, color, op, cls = '', d = 40, dl = 0) =>
  `<i class="pk-fan${cls ? ' ' + cls : ''}" style="left:${n((x / 1920) * 100)}%;top:${n((y / 1080) * 100)}%;width:${Math.round(size)}px;height:${Math.round(size)}px;--fc:${A(color, op)};--d:${d}s;--dl:${dl}s"></i>`;

function starsDots(count, color, seed, cls = '', maxY = 70, size = 4, d = 6, dlBase = 0) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const x = 40 + rnd(i, seed) * 1840, y = 30 + rnd(i, seed + 1) * (maxY / 100) * 1020, sz = size * (0.55 + rnd(i, seed + 2) * 1.1);
    s += dot(x, y, sz, color, 0.5 + rnd(i, seed + 3) * 0.45, cls, d, dlBase - rnd(i, seed + 4) * d);
  }
  return s;
}

// ------------------------------------------------------------------ shared ornaments
const cross = (x, y, s, color, cls = '', op = 1) => {
  const w = 70 * s, h = 340 * s, arm = 200 * s, top = y - h * 0.55, t = 24 * s;
  return `<g class="${cls}" opacity="${op}"><rect x="${n(x - w / 2)}" y="${n(top)}" width="${n(w)}" height="${n(h)}" rx="${n(w * 0.16)}" fill="${color}"/><rect x="${n(x - arm / 2)}" y="${n(top + h * 0.27)}" width="${n(arm)}" height="${n(w)}" rx="${n(w * 0.16)}" fill="${color}"/><rect x="${n(x - t * 0.5)}" y="${n(top + 10)}" width="${n(t)}" height="${n(h - 20)}" rx="${n(t)}" fill="#fff" opacity=".32"/></g>`;
};
const border = (m, col, op = 0.5, dbl = true) =>
  `<rect x="${m}" y="${m}" width="${1920 - m * 2}" height="${1080 - m * 2}" fill="none" stroke="${col}" stroke-width="3" opacity="${op}"/>` +
  (dbl ? `<rect x="${m + 16}" y="${m + 16}" width="${1920 - m * 2 - 32}" height="${1080 - m * 2 - 32}" fill="none" stroke="${col}" stroke-width="1.4" opacity="${op * 0.65}"/>` : '');
const cornerFlourish = (x, y, sx, sy, col, op = 0.8) =>
  `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="none" stroke="${col}" stroke-width="4" opacity="${op}" stroke-linecap="round"><path d="M0 0 C74 4 132 42 150 118 C118 92 84 86 58 98 C80 64 56 32 0 24"/><path d="M0 60 C40 64 72 88 88 130"/><path d="M36 0 C40 30 58 50 92 58"/><circle cx="164" cy="134" r="7" fill="${col}"/><circle cx="0" cy="0" r="9" fill="${col}"/></g>`;
const fourCorners = (m, col, op = 0.8) =>
  cornerFlourish(m, m, 1, 1, col, op) + cornerFlourish(1920 - m, m, -1, 1, col, op) +
  cornerFlourish(m, 1080 - m, 1, -1, col, op) + cornerFlourish(1920 - m, 1080 - m, -1, -1, col, op);

// ================================================================== 1. Curtain
function foldLayer(count, cols, seed, wMul = 1, opMul = 1, cls = '', lean = 1) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = 10 + (i / (count - 1)) * 1900 + (rnd(i, seed) - 0.5) * 26;
    const w = (24 + rnd(i, seed + 1) * 46) * wMul;
    const col = cols[i % cols.length];
    const op = Math.min(0.85, (0.15 + rnd(i, seed + 2) * 0.34) * opMul);
    const b1 = (rnd(i, seed + 3) - 0.5) * 46 * lean, b2 = (rnd(i, seed + 4) - 0.5) * 46 * lean;
    out += `<path d="M${n(x)} -40 C${n(x + b1)} 300 ${n(x + b2)} 760 ${n(x + b1 * 0.6)} 1120" stroke="${col}" stroke-width="${n(w)}" opacity="${op.toFixed(2)}" fill="none" stroke-linecap="round"/>`;
  }
  return cls ? `<g class="${cls}">${out}</g>` : out;
}
function thinFolds(count, cols, seed, op = 0.65, cls = '') {
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = 20 + (i / (count - 1)) * 1880 + (rnd(i, seed) - 0.5) * 30;
    const b = (rnd(i, seed + 1) - 0.5) * 60;
    out += `<path d="M${n(x)} -30 C${n(x + b)} 340 ${n(x - b)} 720 ${n(x + b * 0.5)} 1110" stroke="${cols[i % cols.length]}" stroke-width="${n(2 + rnd(i, seed + 2) * 5)}" fill="none" opacity="${(op * (0.35 + rnd(i, seed + 3) * 0.6)).toFixed(2)}" stroke-linecap="round"/>`;
  }
  return cls ? `<g class="${cls}">${out}</g>` : out;
}
function curtain(v, p) {
  const g = p.accent, hi = p.ink, c = [p.c3, p.c2, g, p.c1].filter((x) => H(x, '') !== '');
  const folds = (seed, count = 44, cols = c, wMul = 1, opMul = 1, cls = '', lean = 1) => `<g>${foldLayer(count, cols, seed, wMul, opMul, cls, lean)}</g>`;
  const lines = (seed, count = 26, cols = [hi, g], op = 0.5, cls = '') => thinFolds(count, cols, seed, op, cls);
  const S = (inner) => svg(inner);
  switch (v) {
    case 0: // Amber Veil
      return soft(960, 390, 1150, g, 0.4) + soft(960, 420, 620, '#ffd89a', 0.35) +
        S(folds(11, 46, [p.c3, p.c2, p.c1, g], 1, 1.05) + lines(12, 34, [g, '#ffe2ad'], 0.55, '') + cross(960, 430, 1, '#ffd58a', '', 0.96)) +
        soft(960, 210, 520, '#ffe3b0', 0.28);
    case 1: // Crimson Drape
      return soft(1500, 120, 900, '#ffbf8a', 0.32) + beam(1100, -140, 520, 1300, 24, '#ffd4a8', 0.22) +
        S(folds(21, 36, ['#8e1f2a', '#5a101a', '#c24a3a', p.c1], 1.1, 1.15) + lines(22, 28, ['#ffb07a', '#e6604a'], 0.45)) +
        soft(1520, 80, 520, '#ffe1c0', 0.26);
    case 2: // Sanctuary Olive
      return S(folds(31, 50, [p.c3, p.c2, p.c1, g], 0.9, 1) + lines(32, 52, [g, '#f5e3b0'], 0.5) +
        `<path d="M650 900 L650 470 A310 300 0 0 1 1270 470 L1270 900" fill="none" stroke="${g}" stroke-width="6" opacity=".8"/><path d="M684 900 L684 480 A276 266 0 0 1 1236 480 L1236 900" fill="none" stroke="${g}" stroke-width="2" opacity=".55"/>` +
        `<g transform="translate(960 320)" fill="${g}" opacity=".9"><path d="M0 -64 C8 -18 18 -8 64 0 C18 8 8 18 0 64 C-8 18 -18 8 -64 0 C-18 -8 -8 -18 0 -64Z"/><circle r="10" fill="${p.c1}"/></g>`) +
        soft(960, 520, 700, g, 0.18);
    case 3: // Blue Velvet
      return S(folds(41, 38, ['#1e3f7a', '#0e2248', '#3c62a6', p.c1], 1, 1.1) + lines(42, 30, ['#a9c7ff', '#dbe8ff'], 0.5)) +
        soft(960, 760, 1500, '#9fc6ff', 0.28) + `<i class="pk-band" style="left:16%;top:72%;width:68%;height:4px;background:linear-gradient(90deg,transparent,${A('#dbe9ff', 0.85)},transparent)"></i>` +
        S(cross(960, 470, 0.5, '#d7e5ff', '', 0.85) + cross(700, 500, 0.3, '#d7e5ff', '', 0.6) + cross(1220, 500, 0.3, '#d7e5ff', '', 0.6));
    case 4: // Ivory Linen
      return S(folds(51, 38, ['#f7eedf', '#d9c8ae', '#c2ad8e', '#fffaf0'], 1.2, 0.55) + lines(52, 30, ['#b39a6f', '#8a6a3f'], 0.3) + border(64, g, 0.75) +
        `<g transform="translate(960 86)" fill="${g}"><path d="M0 -30 L30 0 L0 30 L-30 0Z"/><path d="M0 -16 L16 0 L0 16 L-16 0Z" fill="${p.c2}"/></g>`) +
        `<path d="M620 930 H1300" stroke="${g}" stroke-width="2" opacity=".65"/><path d="M760 930 H1160" stroke="${g}" stroke-width="5" opacity=".8"/>`;
    case 5: // Lenten Veil
      return soft(960, 250, 620, '#b68cff', 0.3) + S(folds(61, 30, ['#3b215c', '#241238', '#5d3c8d', p.c1], 1.1, 1.1) + lines(62, 24, ['#c7a6ff', '#e6d6ff'], 0.42) +
        `<circle cx="960" cy="300" r="190" fill="none" stroke="${g}" stroke-width="3" stroke-dasharray="5 16" opacity=".65"/>` + cross(960, 295, 0.55, g, '', 0.92) +
        `<path d="M560 840 H1360" stroke="${g}" stroke-width="2" opacity=".4"/>`);
    case 6: // Living Curtain (fold)
      return soft(960, 380, 1200, g, 0.42, 'mp-glow', 9) + soft(960, 410, 680, '#ffd8a0', 0.4, 'mp-glow', 6, -2) +
        S(folds(71, 46, [p.c3, p.c2, p.c1, g], 1, 1.05, 'mp-a', 1) + folds(72, 44, [p.c1, p.c2, g], 0.8, 0.6, 'mp-b', 1) + lines(73, 30, [g, '#ffe4b0'], 0.5) + cross(960, 430, 1, '#ffd58a', 'mp-glow', 0.96)) +
        dot(420, 280, 8, '#ffe0aa', 0.7, 'mp-c', 7, -2) + dot(1500, 700, 10, '#ffd08a', 0.6, 'mp-c', 8, -5) + dot(1330, 230, 6, '#ffe8c2', 0.6, 'mp-c', 6, -1) + dot(620, 820, 7, '#ffd9a0', 0.5, 'mp-c', 9, -4);
    case 7: // Radiant Drape (sweep)
      return fan(960, 130, 1350, g, 0.3, 'mp-ray', 50) + soft(960, 150, 800, '#d6ffe6', 0.35, 'mp-glow', 8) +
        S(folds(81, 46, ['#0d3a2e', '#08261f', '#1c6a50', p.c1], 1, 1.1) + lines(82, 30, ['#a7f3c9', g], 0.45)) +
        beam(360, -200, 520, 1500, -28, '#c8ffe2', 0.3, 'mp-a', 9) + beam(1240, -200, 300, 1500, 24, g, 0.18, 'mp-b', 11, -3) +
        S(cross(960, 430, 0.72, '#f6e3a6', 'mp-glow', 0.92));
    case 8: // Crimson Flow (drift)
      return soft(620, 330, 1100, '#ff6b55', 0.42, 'mp-a', 12) + soft(1360, 700, 1000, '#ffb36b', 0.36, 'mp-b', 15, -4) +
        S(folds(91, 38, ['#7e1420', '#4a0b14', '#b8343a', p.c1], 1.1, 1.15) + lines(92, 28, ['#ff9d7a', '#ffd0a8'], 0.42)) +
        dot(430, 240, 9, '#ffd3a6', 0.7, 'mp-c', 8, -1) + dot(1120, 200, 6, '#ffc59a', 0.6, 'mp-c', 7, -4) + dot(1560, 420, 11, '#ffbf90', 0.55, 'mp-c', 9, -6) + dot(760, 790, 7, '#ffd9b0', 0.5, 'mp-c', 8, -2);
    case 9: // Ocean Veil (tide)
      return soft(960, 760, 1500, '#5fe0e6', 0.3, 'mp-glow', 8) + soft(960, 540, 700, '#bff7ff', 0.18) +
        S(folds(101, 40, ['#0e4b5c', '#082f3c', '#1d7e91', p.c1], 1, 1.1) + lines(102, 32, ['#8ee3ff', '#d9f7ff'], 0.45)) +
        `<i class="pk-band mp-a" style="left:8%;top:66%;width:84%;height:52px;background:radial-gradient(ellipse at 50% 50%,${A('#9fe8ff', 0.35)},transparent 70%);--d:11s"></i>` +
        `<i class="pk-band mp-b" style="left:2%;top:74%;width:96%;height:70px;background:radial-gradient(ellipse at 50% 50%,${A('#67d3ee', 0.28)},transparent 70%);--d:14s;--dl:-4s"></i>` +
        S(cross(960, 760, 0.52, '#e3f8ff', 'mp-glow', 0.9));
    case 10: // Gilded Fold (shimmer)
      return soft(960, 280, 900, g, 0.26, 'mp-glow', 8) +
        S(folds(111, 44, ['#0b0906', '#1a1308', '#4a3510', g], 0.85, 1.15) + lines(112, 34, [g, '#ffe6a6'], 0.65, 'mp-b') +
        `<g class="mp-glow" fill="none" stroke="${g}" stroke-width="5" opacity=".9"><path d="M810 250 L860 150 L920 225 L960 130 L1000 225 L1060 150 L1110 250 Z"/><path d="M810 250 H1110" stroke-width="9"/><circle cx="860" cy="140" r="9" fill="${g}"/><circle cx="960" cy="118" r="11" fill="${g}"/><circle cx="1060" cy="140" r="9" fill="${g}"/></g>`) +
        S(cross(960, 610, 0.45, g, '', 0.65));
    case 11: // Dawn Curtain (rise)
      return soft(960, 300, 1150, '#ffd3b8', 0.45, 'mp-glow', 9) + soft(960, 500, 800, '#e6c8ff', 0.3, 'mp-glow', 12, -5) +
        S(folds(121, 44, ['#f0b8a8', '#c08ab0', '#f6d2b0', p.c1], 1, 0.85) + lines(122, 32, ['#fff0dc', '#ffd0b0'], 0.5)) +
        dot(520, 690, 10, '#fff1df', 0.7, 'mp-c', 10, -2) + dot(1420, 720, 8, '#ffe7d2', 0.65, 'mp-c', 9, -5) + dot(1020, 640, 6, '#fff5e8', 0.6, 'mp-c', 8, -1) + dot(760, 600, 7, '#ffe9cf', 0.5, 'mp-c', 11, -7) + dot(1220, 560, 5, '#fff2e2', 0.5, 'mp-c', 9, -3);
    default: return '';
  }
}

// ================================================================== 2. Emblem
function archFrame(cx, top, w, h, col, op = 0.85, cls = '', sw = 5) {
  const x1 = cx - w / 2, x2 = cx + w / 2, yb = top + h, sp = top + w * 0.5;
  return `<g class="${cls}" fill="none" stroke="${col}" opacity="${op}" stroke-width="${sw}" stroke-linecap="round"><path d="M${x1} ${yb} L${x1} ${sp} A${w / 2} ${w / 2} 0 0 1 ${x2} ${sp} L${x2} ${yb}"/><path d="M${x1 + 24} ${yb} L${x1 + 24} ${sp} A${w / 2 - 24} ${w / 2 - 24} 0 0 1 ${x2 - 24} ${sp} L${x2 - 24} ${yb}" stroke-width="${sw * 0.45}"/></g>`;
}
const star8 = (x, y, r, col, cls = '', op = 0.95) => `<g class="${cls}"><g transform="translate(${x} ${y})" fill="${col}" opacity="${op}"><path d="M0 ${-r} C${r * 0.13} ${-r * 0.24} ${r * 0.24} ${-r * 0.13} ${r} 0 C${r * 0.24} ${r * 0.13} ${r * 0.13} ${r * 0.24} 0 ${r} C${-r * 0.13} ${r * 0.24} ${-r * 0.24} ${r * 0.13} ${-r} 0 C${-r * 0.24} ${-r * 0.13} ${-r * 0.13} ${-r * 0.24} 0 ${-r}Z"/></g></g>`;
function crown(cx, cy, s, col, cls = '', op = 0.95) {
  const w = 250 * s, h = 140 * s, base = h / 2, top = -h / 2;
  return `<g class="${cls}"><g transform="translate(${cx} ${cy})" stroke="${col}" fill="none" stroke-width="6" opacity="${op}" stroke-linejoin="round"><path d="M${-w / 2} ${base} L${-w / 2} ${-h * 0.1} L${-w * 0.25} ${h * 0.12} L0 ${top} L${w * 0.25} ${h * 0.12} L${w / 2} ${-h * 0.1} L${w / 2} ${base} Z" fill="${A(col, 0.12)}"/><path d="M${-w / 2} ${base - h * 0.26} H${w / 2}" stroke-width="4"/><circle cx="${-w / 2}" cy="${-h * 0.14}" r="${10 * s}" fill="${col}"/><circle cx="0" cy="${top - 8 * s}" r="${12 * s}" fill="${col}"/><circle cx="${w / 2}" cy="${-h * 0.14}" r="${10 * s}" fill="${col}"/><path d="M0 ${top - 44 * s} v${28 * s} M${-14 * s} ${top - 30 * s} h${28 * s}" stroke-width="5"/></g></g>`;
}
function roseWindow(cx, cy, r, col, petals, clsA = '', clsB = '', op = 0.85) {
  let pet = '', spokes = '';
  for (let i = 0; i < petals; i++) pet += `<g transform="rotate(${(360 / petals) * i})"><path d="M0 ${-r * 0.18} C${-r * 0.19} ${-r * 0.44} ${-r * 0.15} ${-r * 0.86} 0 ${-r * 0.95} C${r * 0.15} ${-r * 0.86} ${r * 0.19} ${-r * 0.44} 0 ${-r * 0.18}Z"/></g>`;
  for (let i = 0; i < petals; i++) { const a = ((360 / petals) * i + 180 / petals) * Math.PI / 180; spokes += `<line x1="${n(Math.cos(a) * r * 0.2)}" y1="${n(Math.sin(a) * r * 0.2)}" x2="${n(Math.cos(a) * r)}" y2="${n(Math.sin(a) * r)}"/>`; }
  const o = `style="transform-box:view-box;transform-origin:${cx}px ${cy}px"`;
  return `<g transform="translate(${cx} ${cy})" fill="${A(col, 0.1)}" stroke="${col}" stroke-width="3.5" opacity="${op}"><g class="${clsA} pk-vo" ${o}>${pet}</g><g class="${clsB} pk-vo" ${o} fill="none">${spokes}<circle r="${r}" stroke-width="7"/><circle r="${r * 0.2}" stroke-width="5"/></g></g><g class="mp-glow" style="--d:6s"><circle cx="${cx}" cy="${cy}" r="${r * 0.13}" fill="${col}" opacity=".85"/></g>`;
}
function emblem(v, p) {
  const g = p.accent, c = p.c3 || p.c2, gold = A(g, 0.14);
  const S = (inner) => svg(inner);
  switch (v) {
    case 0: // Verdant Arch (nativity engraving)
      return soft(960, 560, 800, g, 0.16) + S(border(66, g, 0.55) +
        archFrame(960, 170, 430, 690, g, 0.92) +
        `<g fill="none" stroke="${g}" stroke-width="3" opacity=".8">` +
        `<path d="M740 860 H1180 M720 880 H1200"/><path d="M900 840 L902 748 L938 742 L958 770 L976 742 L1012 748 L1014 840 Z" fill="${gold}"/><path d="M902 748 L958 716 L1012 748"/>` +
        `<circle cx="838" cy="692" r="30" fill="${gold}"/><path d="M800 850 C812 760 846 730 878 760 L886 850 Z" fill="${gold}"/><circle cx="1090" cy="676" r="32" fill="${gold}"/><path d="M1052 850 C1060 756 1092 716 1120 760 L1130 850 Z" fill="${gold}"/>` +
        `<path d="M882 760 L890 730 M1090 716 L1100 688"/><circle cx="960" cy="650" r="20" fill="${gold}" stroke-width="3"/>` +
        `<path d="M934 712 Q960 700 986 712 M960 712 V736"/></g>` +
        `<g fill="none" stroke="${g}" stroke-width="4" opacity=".8"><path d="M690 860 V470 M1230 860 V470"/><path d="M666 860 H714 M1206 860 H1254 M666 480 H714 M1206 480 H1254"/></g>` +
        star8(960, 316, 34, g, '', 0.95) + star8(770, 250, 12, g, '', 0.7) + star8(1150, 250, 12, g, '', 0.7) +
        `<text x="110" y="130" font-family="Cinzel,serif" font-size="30" letter-spacing="7" fill="${A(g, 0.75)}">MMXXVI</text><text x="1810" y="130" text-anchor="end" font-family="Cinzel,serif" font-size="30" letter-spacing="7" fill="${A(g, 0.75)}">MMXXVI</text>` +
        `<path d="M150 540 v-70 m-35 35 h70" stroke="${g}" stroke-width="4" opacity=".5"/><path d="M1770 540 v-70 m-35 35 h70" stroke="${g}" stroke-width="4" opacity=".5"/>`);
    case 1: // Royal Crest
      return soft(960, 520, 720, g, 0.15) + S(
        `<path d="M960 270 L1170 330 V590 C1170 700 1070 760 960 800 C850 760 750 700 750 590 V330 Z" fill="${gold}" stroke="${g}" stroke-width="7"/>` +
        `<path d="M960 320 L1120 364 V586 C1120 674 1046 720 960 754 C874 720 800 674 800 586 V364 Z" fill="none" stroke="${g}" stroke-width="2.5" opacity=".7"/>` +
        crown(960, 214, 0.72, g) + cross(960, 545, 0.62, g, '', 0.9) +
        `<g fill="none" stroke="${g}" stroke-width="4" opacity=".8"><path d="M700 400 C610 470 580 600 640 740"/><path d="M1220 400 C1310 470 1340 600 1280 740"/></g>` +
        [-70, -35, 0, 35, 70].map((y, i) => `<ellipse cx="${i < 2 ? 640 - i * 12 : 640 - i * 8}" cy="${520 + y * 2.1}" rx="18" ry="34" fill="${A(g, 0.5)}" transform="rotate(${i < 2 ? -28 : 28} ${640 - i * 8} ${520 + y * 2.1})"/>`).join('') +
        [-70, -35, 0, 35, 70].map((y, i) => `<ellipse cx="${i < 2 ? 1280 + i * 12 : 1280 + i * 8}" cy="${520 + y * 2.1}" rx="18" ry="34" fill="${A(g, 0.5)}" transform="rotate(${i < 2 ? 28 : -28} ${1280 + i * 8} ${520 + y * 2.1})"/>`).join('') +
        border(58, g, 0.45, false) + star8(380, 300, 16, g, '', 0.6) + star8(1540, 300, 16, g, '', 0.6) + star8(380, 780, 10, g, '', 0.4) + star8(1540, 780, 10, g, '', 0.4));
    case 2: // Oriel Window
      return soft(960, 520, 760, g, 0.14) + S(border(54, g, 0.5) +
        `<g fill="${gold}" stroke="${g}" stroke-width="5" opacity=".9"><path d="M960 140 C1050 260 1130 340 1130 470 V860 H790 V470 C790 340 870 260 960 140 Z"/><path d="M790 860 H650 V520 C650 430 700 370 760 340 M1130 860 H1270 V520 C1270 430 1220 370 1160 340" fill="none"/></g>` +
        `<g fill="none" stroke="${g}" stroke-width="3.5" opacity=".8"><path d="M870 860 V520 C870 430 910 370 960 310 C1010 370 1050 430 1050 520 V860" stroke-width="2.5"/><path d="M960 310 V860 M790 560 H1130 M790 730 H1130"/><circle cx="960" cy="300" r="52"/><path d="M960 250 C990 280 990 320 960 350 C930 320 930 280 960 250Z"/><circle cx="706" cy="390" r="24"/><circle cx="1214" cy="390" r="24"/></g>` + star8(960, 226, 18, g, '', 0.9));
    case 3: // Rose Window
      return soft(960, 540, 900, g, 0.16) + S(border(58, g, 0.4, false) + roseWindow(960, 540, 330, g, 12, '', '', 0.9) +
        circleDots(960, 540, 382, 24, g, 0.6) + `<circle cx="960" cy="540" r="420" fill="none" stroke="${g}" stroke-width="2" opacity=".4"/>`);
    case 4: // Cathedral Door
      return soft(960, 500, 700, '#ffd8a0', 0.16) + S(
        `<path d="M740 880 V460 A220 220 0 0 1 1180 460 V880 Z" fill="${gold}" stroke="${g}" stroke-width="7"/>` +
        `<path d="M780 880 V470 A180 180 0 0 1 1140 470 V880 Z" fill="none" stroke="${g}" stroke-width="3"/>` +
        `<path d="M960 306 V880" stroke="${g}" stroke-width="6"/><path d="M812 540 H948 M972 540 H1108 M812 700 H948 M972 700 H1108" stroke="${g}" stroke-width="4" opacity=".8"/>` +
        `<g fill="${g}" opacity=".85"><circle cx="932" cy="620" r="13"/><circle cx="988" cy="620" r="13"/></g>` +
        `<path d="M680 880 H1240 M650 914 H1270 M620 948 H1300" stroke="${g}" stroke-width="4" opacity=".65"/>` +
        `<path d="M640 900 V440 M1280 900 V440" stroke="${g}" stroke-width="8" opacity=".7"/><path d="M610 450 H670 M1250 450 H1310" stroke="${g}" stroke-width="6" opacity=".7"/>` +
        star8(960, 228, 22, g, '', 0.9) + border(52, g, 0.45, false));
    case 5: // Episcopal Seal
      return soft(960, 540, 850, g, 0.14) + S(
        `<circle cx="960" cy="540" r="340" fill="${gold}" stroke="${g}" stroke-width="8"/><circle cx="960" cy="540" r="300" fill="none" stroke="${g}" stroke-width="3"/>` +
        circleDots(960, 540, 322, 40, g, 0.6) +
        `<path d="M960 300 L1060 390 L1030 520 H890 L860 390 Z" fill="${A(g, 0.22)}" stroke="${g}" stroke-width="5"/><path d="M960 300 V520 M900 420 H1020" stroke="${g}" stroke-width="4"/><path d="M960 330 V440 M910 375 H1010" stroke="${g}" stroke-width="5"/>` +
        `<path d="M870 640 C870 570 950 560 960 630 C970 560 1050 570 1050 640 C1050 716 960 760 960 760 C960 760 870 716 870 640Z" fill="${A(g, 0.16)}" stroke="${g}" stroke-width="4"/>` +
        `<path d="M590 540 H650 M640 500 V580 M1270 540 H1330 M1290 500 V580" stroke="${g}" stroke-width="5" opacity=".7"/>` + star8(960, 250, 14, g, '', 0.8));
    case 6: // Sunburst Crest
      let rays = ''; for (let i = 0; i < 36; i++) { const a = (i * 10) * Math.PI / 180; rays += `<line x1="${n(960 + Math.cos(a) * 310)}" y1="${n(540 + Math.sin(a) * 400)}" x2="${n(960 + Math.cos(a) * (i % 2 ? 410 : 510))}" y2="${n(540 + Math.sin(a) * (i % 2 ? 520 : 640))}" stroke-width="${i % 2 ? 2 : 4}"/>`; }
      return soft(960, 540, 900, g, 0.15) + S(`<g stroke="${g}" opacity=".55">${rays}</g><ellipse cx="960" cy="540" rx="270" ry="355" fill="${gold}" stroke="${g}" stroke-width="7"/><ellipse cx="960" cy="540" rx="232" ry="315" fill="none" stroke="${g}" stroke-width="2.5"/>` + cross(960, 550, 0.72, g, '', 0.9) + star8(960, 250, 14, g, '', 0.8) + border(56, g, 0.4, false));
    case 7: // Moving Arch
      return soft(960, 480, 750, g, 0.2, 'mp-glow', 7) + S(
        `<g fill="none" stroke="${g}" stroke-width="5" opacity=".9"><path d="M730 870 V470 C730 330 840 240 960 180 C1080 240 1190 330 1190 470 V870"/><path d="M766 870 V478 C766 360 858 282 960 230 C1062 282 1154 360 1154 478 V870" stroke-width="2.5"/></g>` +
        `<g class="mp-b" style="transform-origin:960px 300px;transform-box:view-box"><path d="M960 300 V520" stroke="${g}" stroke-width="3" opacity=".7"/><path d="M900 560 C915 520 940 526 960 540 C980 526 1005 520 1020 560 L1005 600 H915 Z" fill="${gold}" stroke="${g}" stroke-width="4"/></g>` +
        star8(960, 282, 30, g, 'mp-a', 0.95) + `<g class="mp-glow">` + star8(960, 618, 16, g, '', 0.9) + `</g>` +
        `<g fill="none" stroke="${g}" stroke-width="3" opacity=".6"><path d="M700 870 H1220 M670 900 H1250"/><path d="M820 320 A170 170 0 0 1 1100 320" stroke-dasharray="4 14"/></g>` + starsDots(10, g, 201, 'mp-c', 34, 5, 5));
    case 8: // Crown of Light
      let ry = ''; for (let i = 0; i < 28; i++) { const a = (-170 + i * 6.3) * Math.PI / 180; ry += `<line x1="${n(960 + Math.cos(a) * 140)}" y1="${n(380 + Math.sin(a) * 130)}" x2="${n(960 + Math.cos(a) * (i % 2 ? 300 : 390))}" y2="${n(380 + Math.sin(a) * (i % 2 ? 270 : 350))}"/>`; }
      return soft(960, 420, 950, '#ffe6a8', 0.32, 'mp-glow', 7) + S(`<g class="mp-b" stroke="${g}" stroke-width="3" opacity=".55">${ry}</g>` + crown(960, 410, 1.28, g, 'mp-a', 0.98) +
        `<g fill="none" stroke="${g}" stroke-width="4" opacity=".75"><path d="M690 500 C620 620 640 770 760 840 M1230 500 C1300 620 1280 770 1160 840"/><path d="M700 560 C660 680 700 780 790 820 M1220 560 C1260 680 1220 780 1130 820" stroke-width="2"/></g>` +
        `<path d="M830 910 H1090" stroke="${g}" stroke-width="4" opacity=".6"/>` + star8(390, 300, 20, g, 'mp-c', 0.8) + star8(1530, 300, 20, g, 'mp-c', 0.8) + star8(430, 800, 10, g, 'mp-c', 0.6) + star8(1490, 800, 10, g, 'mp-c', 0.6));
    case 9: // Gothic Rose Live
      return soft(960, 540, 920, g, 0.22, 'mp-glow', 6) + S(border(52, g, 0.45) + roseWindow(960, 540, 330, g, 16, 'mp-a', 'mp-b', 0.92) + circleDots(960, 540, 386, 32, g, 0.65) + star8(960, 150, 18, g, '', 0.8));
    case 10: // Open Gates
      return soft(960, 470, 900, '#ffe7b0', 0.45, 'mp-glow', 8) + S(
        `<g fill="${gold}" stroke="${g}" stroke-width="6"><path d="M700 900 V470 C700 360 800 290 910 270 V900 Z"/><path d="M1220 900 V470 C1220 360 1120 290 1010 270 V900 Z"/></g>` +
        `<g fill="none" stroke="${g}" stroke-width="3" opacity=".85"><path d="M760 900 V500 C760 420 820 360 890 340 M1160 900 V500 C1160 420 1100 360 1030 340"/><path d="M720 620 H890 M720 760 H890 M1030 620 H1200 M1030 760 H1200"/></g>` +
        `<g fill="${g}"><circle cx="880" cy="690" r="11"/><circle cx="1040" cy="690" r="11"/></g>` +
        `<path d="M670 920 H1250 M640 960 H1280" stroke="${g}" stroke-width="4" opacity=".65"/>`) +
        beam(910, 120, 170, 880, 0, '#ffe8b8', 0.5, 'mp-a', 8) + star8(960, 200, 18, g, 'mp-c', 0.9);
    case 11: // Orbit Seal
      return soft(960, 540, 850, g, 0.18, 'mp-glow', 7) + S(
        `<circle cx="960" cy="540" r="300" fill="${gold}" stroke="${g}" stroke-width="7"/><circle cx="960" cy="540" r="252" fill="none" stroke="${g}" stroke-width="2.5"/>` +
        `<ellipse cx="960" cy="540" rx="430" ry="190" fill="none" stroke="${g}" stroke-width="3" opacity=".65" class="mp-b pk-vo" style="transform-box:view-box;transform-origin:960px 540px"/>` +
        cross(960, 545, 0.72, g, '', 0.92) + star8(960, 240, 14, g, '', 0.8)) +
        `<svg class="pk-svg" viewBox="0 0 1920 1080" aria-hidden="true"><g class="mp-a pk-vo" style="transform-box:view-box;transform-origin:960px 540px"><circle cx="1390" cy="540" r="24" fill="${g}"/><circle cx="960" cy="350" r="14" fill="${g}" opacity=".8"/><circle cx="530" cy="540" r="18" fill="${g}" opacity=".9"/><circle cx="960" cy="730" r="10" fill="#fff" opacity=".8"/></g></svg>`;
    case 12: // Glory Crest (Chi-Rho)
      let ry2 = ''; for (let i = 0; i < 40; i++) { const a = (i * 9) * Math.PI / 180; ry2 += `<line x1="${n(960 + Math.cos(a) * 300)}" y1="${n(520 + Math.sin(a) * 330)}" x2="${n(960 + Math.cos(a) * (i % 2 ? 450 : 560))}" y2="${n(520 + Math.sin(a) * (i % 2 ? 500 : 630))}" stroke-width="${i % 2 ? 2 : 4}"/>`; }
      return soft(960, 520, 920, g, 0.24, 'mp-glow', 6) + S(`<g class="mp-b" stroke="${g}" opacity=".55">${ry2}</g><ellipse cx="960" cy="520" rx="280" ry="340" fill="${gold}" stroke="${g}" stroke-width="6"/><ellipse cx="960" cy="520" rx="242" ry="300" fill="none" stroke="${g}" stroke-width="2.5"/>` +
        `<g class="mp-a" fill="none" stroke="${g}" stroke-width="26" stroke-linecap="round" opacity=".92"><path d="M860 350 L1060 690 M1060 350 L860 690"/><path d="M900 690 V350 H1010 C1080 350 1080 490 1010 490 H900"/></g>` +
        `<path d="M760 870 C860 910 1060 910 1160 870 L1130 930 C1030 960 890 960 790 930 Z" fill="${gold}" stroke="${g}" stroke-width="4"/>` + star8(960, 180, 20, g, '', 0.85) + border(54, g, 0.4, false));
    case 13: // Starlit Niche
      return soft(960, 560, 720, '#9fc6ff', 0.22, 'mp-glow', 7) + S(archFrame(960, 240, 420, 660, g, 0.9) +
        `<path d="M960 360 C900 440 900 540 960 620 C1020 540 1020 440 960 360Z" fill="${A('#cfe0ff', 0.18)}" stroke="${g}" stroke-width="3"/>` +
        `<circle cx="960" cy="480" r="34" fill="${g}" opacity=".55"/>` +
        star8(960, 320, 22, g, '', 0.9) + star8(830, 500, 13, g, '', 0.75) + star8(1090, 500, 13, g, '', 0.75) + star8(860, 700, 10, g, '', 0.65) + star8(1060, 700, 10, g, '', 0.65) +
        `<path d="M700 900 H1220 M670 930 H1250" stroke="${g}" stroke-width="4" opacity=".6"/>`) +
        dot(760, 340, 9, '#dfe9ff', 0.8, 'mp-c', 5, -1) + dot(1170, 300, 7, '#dfe9ff', 0.7, 'mp-c', 6, -3) + dot(1100, 760, 8, '#dfe9ff', 0.7, 'mp-c', 7, -2) + dot(820, 780, 6, '#dfe9ff', 0.6, 'mp-c', 6, -4) + dot(980, 820, 5, '#ffffff', 0.7, 'mp-c', 5, -2);
    default: return '';
  }
}
function circleDots(cx, cy, r, count, col, op) {
  let s = '';
  for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2; s += `<circle cx="${n(cx + Math.cos(a) * r)}" cy="${n(cy + Math.sin(a) * r)}" r="5" fill="${A(col, op)}"/>`; }
  return s;
}

// ================================================================== 3. Halo
function halo(v, p) {
  const g = p.accent, c = p.c3 || p.c2, ink = p.ink;
  const S = (inner) => svg(inner);
  // Concentric rings with varied weight, colour and opacity; crisp and soft strokes together look like light rings.
  const rings = (cx, cy, maxR, count, cols, o = {}) => {
    let s = '';
    for (let i = count; i >= 1; i--) {
      const k = i / count, r = 24 + (maxR - 24) * k;
      const col = cols[i % cols.length];
      const op = (o.min ?? 0.16) + k * (o.span ?? 0.32) + rnd(i, o.seed || 7) * 0.14;
      const w = (o.wide ?? 18) + (1 - k) * (o.core ?? 34) + rnd(i, (o.seed || 7) + 1) * (o.var ?? 22);
      const cls = o.clsA && i % 2 ? o.clsA : o.clsB && i % 4 === 0 ? o.clsB : '';
      const dl = -(i * 0.6).toFixed(1);
      s += `<circle class="${cls}" cx="${cx}" cy="${cy}" r="${n(r)}" fill="none" stroke="${col}" stroke-width="${n(w)}" opacity="${Math.min(0.95, op).toFixed(2)}" style="--d:${(o.d || 8) + (i % 3)}s;--dl:${dl}s"/>`;
    }
    return s;
  };
  switch (v) {
    case 0: // Still Waters
      return `<i class="pk-soft" style="left:50%;top:50%;width:900px;height:900px;background:radial-gradient(circle,#fff 0%,rgba(255,255,255,.35) 20%,transparent 62%);opacity:.5"></i>` +
        S(`<rect width="1920" height="1080" fill="${A('#000', 0.35)}"/>` + rings(960, 540, 760, 20, ['#f4f4f4', '#bdbdbd', '#6d6d6d', '#dedede'], { seed: 3, wide: 26, core: 60, var: 34, min: 0.12, span: 0.42 }) +
        `<circle cx="960" cy="540" r="38" fill="#f5f5f5" opacity=".95"/><circle cx="960" cy="540" r="18" fill="#6e6e6e"/>`) +
        `<i class="pk-vignette" style="background:radial-gradient(circle,transparent 30%,rgba(0,0,0,.82) 82%)"></i>`;
    case 1: // Mercy Rings
      return soft(760, 500, 850, '#ffd9a0', 0.3) + S(rings(760, 500, 560, 16, [p.c3, g, '#ffeed2', p.c2], { seed: 14, wide: 16, core: 34, var: 20, min: 0.14, span: 0.34 }) +
        `<circle cx="760" cy="500" r="32" fill="${g}" opacity=".9"/><circle cx="1500" cy="300" r="190" fill="none" stroke="${g}" stroke-width="2" opacity=".45"/><circle cx="1540" cy="340" r="120" fill="none" stroke="${g}" stroke-width="1.5" opacity=".35"/>`);
    case 2: // Tunnel of Light
      return soft(960, 400, 720, '#d6ecff', 0.42) + S(rings(960, 400, 620, 18, ['#1e5aa8', '#7fb6ff', '#d9ecff', p.c2], { seed: 22, wide: 14, core: 40, var: 26, min: 0.12, span: 0.4 }) +
        `<circle cx="960" cy="400" r="26" fill="#fff"/><circle cx="960" cy="400" r="74" fill="none" stroke="#cfe8ff" stroke-width="3" opacity=".6"/>`);
    case 3: // Sand Ripples
      return S(rings(360, 900, 1060, 30, ['#d8b784', '#f3dfbd', '#9c7446', '#c6a06a'], { seed: 33, wide: 10, core: 18, var: 12, min: 0.16, span: 0.26 }) +
        `<circle cx="360" cy="900" r="40" fill="#f3dfbd" opacity=".55"/>` + star8(1500, 220, 16, '#f3dfbd', '', 0.55));
    case 4: // Vinyl Halo
      return soft(960, 540, 620, g, 0.14) + S(rings(960, 540, 470, 22, ['#565656', '#2c2c2c', '#8a8a8a', '#3d3d3d'], { seed: 44, wide: 4, core: 7, var: 4, min: 0.35, span: 0.3 }) +
        `<circle cx="960" cy="540" r="486" fill="none" stroke="${g}" stroke-width="5" opacity=".85"/><circle cx="960" cy="540" r="150" fill="#111" opacity=".9"/><circle cx="960" cy="540" r="44" fill="${g}"/><circle cx="960" cy="540" r="9" fill="#111"/>` + star8(300, 240, 14, g, '', 0.6) + star8(1630, 810, 14, g, '', 0.6));
    case 5: // Moon Halo
      return soft(1260, 330, 760, '#dfe9ff', 0.28) + S(`<circle cx="1260" cy="330" r="250" fill="none" stroke="#eef4ff" stroke-width="16" opacity=".22"/><circle cx="1260" cy="330" r="310" fill="none" stroke="#dfe9ff" stroke-width="4" opacity=".42"/><circle cx="1260" cy="330" r="390" fill="none" stroke="#dfe9ff" stroke-width="2" opacity=".28"/><circle cx="1260" cy="330" r="130" fill="#eef4ff" opacity=".92"/><circle cx="1222" cy="300" r="130" fill="${H(p.c1, '#050814')}" opacity=".8"/>` + starsDots(26, '#eef4ff', 51, '', 80, 4) + `<path d="M420 860 C660 790 960 890 1260 820 C1460 780 1630 800 1780 830" fill="none" stroke="#bfd2f5" stroke-width="2" opacity=".28"/>`);
    case 6: // Ripple Pool (ripple)
      return soft(960, 560, 900, '#a9c7ff', 0.22, 'mp-glow', 8) + S(rings(960, 560, 760, 18, ['#e9f1ff', '#8fb3e6', '#395a94', '#c9dcff'], { seed: 61, wide: 18, core: 40, var: 24, min: 0.12, span: 0.36, clsA: 'mp-a', clsB: 'mp-b', d: 7 }) +
        `<circle cx="960" cy="560" r="40" fill="#eef5ff" opacity=".9"/>`);
    case 7: // Living Target (tide)
      return soft(640, 520, 720, '#6ff0e0', 0.24, 'mp-glow', 7) + S(rings(640, 520, 440, 14, ['#4bc9c0', '#b8fff4', '#1f6f7a', '#8ce6df'], { seed: 71, wide: 14, core: 26, var: 18, min: 0.14, span: 0.3, clsA: 'mp-a', clsB: 'mp-b', d: 7 }) +
        `<g class="mp-b pk-vo" style="transform-box:view-box;transform-origin:640px 520px">${(() => { let s = ''; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; s += `<line x1="${n(640 + Math.cos(a) * 470)}" y1="${n(520 + Math.sin(a) * 470)}" x2="${n(640 + Math.cos(a) * (i % 4 ? 500 : 530))}" y2="${n(520 + Math.sin(a) * (i % 4 ? 500 : 530))}" stroke="${g}" stroke-width="3" opacity=".65"/>`; } return s; })()}</g><circle cx="640" cy="520" r="34" fill="#eafffb"/>` +
        star8(1500, 300, 22, g, 'mp-c', 0.7) + star8(1620, 760, 16, g, 'mp-c', 0.6) + star8(320, 280, 14, g, 'mp-c', 0.6));
    case 8: // Golden Echo (shimmer)
      return soft(1120, 460, 860, '#ffd98a', 0.34, 'mp-glow', 7) + S(rings(1120, 460, 620, 18, ['#ffd98a', '#b47a30', '#fff0c8', '#6d4618'], { seed: 81, wide: 16, core: 34, var: 22, min: 0.14, span: 0.34, clsA: 'mp-a', clsB: 'mp-b', d: 8 }) +
        `<circle cx="1120" cy="460" r="34" fill="#fff2cf"/>` + star8(420, 760, 22, g, 'mp-c', 0.65) + star8(1660, 250, 18, g, 'mp-c', 0.6));
    case 9: // Deep Current (drift)
      return soft(960, 540, 780, '#5d8cff', 0.25, 'mp-glow', 9) + S(`<g class="mp-b pk-vo" style="transform-box:view-box;transform-origin:960px 540px">` + rings(960, 540, 690, 16, ['#2a4f9e', '#7ea4ff', '#dbe7ff', '#162a5c'], { seed: 91, wide: 20, core: 44, var: 28, min: 0.12, span: 0.32, clsA: 'mp-a', d: 10 }) + `</g><circle cx="960" cy="540" r="44" fill="#eaf2ff" opacity=".95"/><circle cx="960" cy="540" r="120" fill="none" stroke="#a9c4ff" stroke-width="3" opacity=".5"/>`) + starsDots(14, '#cfe0ff', 93, 'mp-c', 84, 5, 7);
    case 10: // Rose Aperture (breathe)
      let petals = ''; for (let i = 0; i < 12; i++) { const a = i * 30; petals += `<g transform="rotate(${a})"><ellipse class="${i % 2 ? 'mp-a' : 'mp-b'}" cx="0" cy="-230" rx="86" ry="230" fill="${A(i % 2 ? '#ffb3c1' : '#ff7a96', 0.13)}" stroke="${g}" stroke-width="4" opacity=".75" style="--d:${7 + (i % 4)}s;--dl:-${i * 0.4}s"/></g>`; }
      return soft(960, 540, 860, '#ff8aa0', 0.28, 'mp-glow', 8) + S(`<g transform="translate(960 540)">${petals}<circle r="92" fill="${A('#ffd6de', 0.25)}" stroke="${g}" stroke-width="6"/></g><circle cx="960" cy="540" r="34" fill="#ffe3e8" class="mp-glow"/>`);
    case 11: // Sun Rings (spin)
      let ticks = ''; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; ticks += `<line x1="${n(960 + Math.cos(a) * 520)}" y1="${n(520 + Math.sin(a) * 520)}" x2="${n(960 + Math.cos(a) * (i % 5 ? 548 : 580))}" y2="${n(520 + Math.sin(a) * (i % 5 ? 548 : 580))}" stroke="${g}" stroke-width="${i % 5 ? 2 : 4}"/>`; }
      return soft(960, 520, 900, '#ffb347', 0.34, 'mp-glow', 7) + S(rings(960, 520, 470, 16, ['#ffb347', '#ff7a1a', '#ffe3a8', '#9a3d0e'], { seed: 111, wide: 16, core: 38, var: 24, min: 0.14, span: 0.36, clsA: 'mp-a', clsB: 'mp-b', d: 8 }) +
        `<g class="mp-b pk-vo" style="transform-box:view-box;transform-origin:960px 520px">${ticks}</g><circle class="mp-a" cx="960" cy="520" r="48" fill="#fff0cc"/>` + star8(360, 270, 16, g, 'mp-c', 0.7) + star8(1580, 780, 16, g, 'mp-c', 0.7));
    default: return '';
  }
}

// ================================================================== 4. Floral
function leafSvg(x, y, ang, len, wid, col, op = 0.85, cls = '') {
  return `<path class="${cls}" d="M0 0 C${n(len * 0.28)} ${n(-wid)} ${n(len * 0.78)} ${n(-wid * 0.72)} ${n(len)} 0 C${n(len * 0.78)} ${n(wid * 0.72)} ${n(len * 0.28)} ${n(wid)} 0 0Z" transform="translate(${n(x)} ${n(y)}) rotate(${n(ang)})" fill="${A(col, 0.1)}" stroke="${col}" stroke-width="${n(Math.max(1.6, len * 0.032))}" opacity="${op}"/>`;
}
function qPoint(x0, y0, cx, cy, x1, y1, t) {
  const u = 1 - t;
  return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1, Math.atan2(2 * u * (cy - y0) + 2 * t * (y1 - cy), 2 * u * (cx - x0) + 2 * t * (x1 - cx)) * 180 / Math.PI];
}
function vine(x0, y0, cx, cy, x1, y1, o = {}) {
  const col = o.col || '#fff', op = o.op ?? 0.75, nL = o.n || 10, len = o.ll || 44, wid = o.lw || 15, seed = o.seed || 1;
  let s = `<g class="${o.cls || ''} ${o.top ? 'pk-st' : 'pk-sb'}" style="--d:${o.d || 8}s;--dl:${o.dl || 0}s">`;
  s += `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="${col}" stroke-width="${o.sw || 3}" opacity="${op}" stroke-linecap="round"/>`;
  for (let i = 1; i <= nL; i++) {
    const t = i / (nL + 1), [px, py, ang] = qPoint(x0, y0, cx, cy, x1, y1, t);
    const side = i % 2 ? 1 : -1, l = len * (0.68 + rnd(i, seed) * 0.55);
    s += leafSvg(px, py, ang + side * (38 + rnd(i, seed + 1) * 26), l, l * (wid / len), o.leafCol || col, op * (0.75 + rnd(i, seed + 2) * 0.25));
    if (o.berry && i % 3 === 0) s += `<circle cx="${n(px + Math.cos((ang + side * 80) * Math.PI / 180) * 20)}" cy="${n(py + Math.sin((ang + side * 80) * Math.PI / 180) * 20)}" r="${n(7 + rnd(i, seed + 3) * 4)}" fill="${o.berryCol || o.leafCol || col}" opacity=".8"/>`;
  }
  return s + '</g>';
}
function flowerSvg(x, y, r, petals, col, op = 0.85, cls = '', seed = 1) {
  let p = '';
  for (let i = 0; i < petals; i++) p += `<path d="M0 0 C${n(-r * 0.3)} ${n(-r * 0.42)} ${n(-r * 0.28)} ${n(-r * 0.95)} 0 ${n(-r)} C${n(r * 0.28)} ${n(-r * 0.95)} ${n(r * 0.3)} ${n(-r * 0.42)} 0 0Z" transform="rotate(${n((360 / petals) * i + rnd(i, seed) * 8 - 4)})" fill="${A(col, 0.12)}" stroke="${col}" stroke-width="${n(Math.max(1.8, r * 0.038))}" opacity="${op}"/>`;
  return `<g class="${cls}"><g transform="translate(${x} ${y})">${p}<circle r="${n(r * 0.22)}" fill="${A(col, 0.3)}" stroke="${col}" stroke-width="${n(Math.max(1.6, r * 0.035))}"/><circle r="${n(r * 0.08)}" fill="${col}"/></g></g>`;
}
function palm(x0, y0, cx, cy, x1, y1, col, op = 0.8, cls = '', seed = 1) {
  let s = `<g class="${cls} pk-sb">`;
  s += `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="${col}" stroke-width="4" opacity="${op}" stroke-linecap="round"/>`;
  for (let i = 2; i <= 30; i++) {
    const t = i / 31, [px, py, ang] = qPoint(x0, y0, cx, cy, x1, y1, t);
    for (const side of [-1, 1]) {
      const l = (95 + rnd(i, seed + (side > 0 ? 1 : 2)) * 70) * (0.55 + 0.45 * Math.sin(Math.PI * t));
      s += leafSvg(px, py, ang + side * (52 + rnd(i, seed + 3) * 12), l, l * 0.11, col, op * (0.65 + rnd(i, seed + 4) * 0.3));
    }
  }
  return s + '</g>';
}
function wheat(x, y, h, lean, col, op = 0.8, cls = '', seed = 1) {
  const cx = x + lean * 0.35, cy = y - h * 0.55, tx = x + lean, ty = y - h;
  let s = `<g class="${cls} pk-sb">`;
  s += `<path d="M${x} ${y} Q${cx} ${cy} ${tx} ${ty}" fill="none" stroke="${col}" stroke-width="3.5" opacity="${op}"/>`;
  for (let i = 0; i < 9; i++) {
    const t = 0.56 + i * 0.05, [px, py, ang] = qPoint(x, y, cx, cy, tx, ty, t), side = i % 2 ? 1 : -1;
    s += `<ellipse cx="0" cy="${n(-14)}" rx="8" ry="22" transform="translate(${n(px)} ${n(py)}) rotate(${n(ang + side * 34)})" fill="${A(col, 0.3)}" stroke="${col}" stroke-width="2" opacity="${op}"/>`;
  }
  s += `<ellipse cx="${tx}" cy="${ty - 12}" rx="9" ry="24" transform="rotate(${n(Math.atan2(ty - y, tx - x) * 180 / Math.PI + 90)} ${tx} ${ty - 12})" fill="${A(col, 0.3)}" stroke="${col}" stroke-width="2" opacity="${op}"/>`;
  return s + '</g>';
}
function fern(x0, y0, cx, cy, x1, y1, col, op = 0.8, cls = '', seed = 1, size = 1) {
  let s = `<g class="${cls} pk-sb">`;
  s += `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="${col}" stroke-width="3.5" opacity="${op}"/>`;
  for (let i = 1; i <= 18; i++) {
    const t = i / 19, [px, py, ang] = qPoint(x0, y0, cx, cy, x1, y1, t), side = i % 2 ? 1 : -1, l = (64 - t * 38) * size * (0.8 + rnd(i, seed) * 0.4);
    s += leafSvg(px, py, ang + side * 68, l, l * 0.2, col, op * (0.65 + rnd(i, seed + 1) * 0.3));
  }
  return s + '</g>';
}
function floral(v, p) {
  const g = p.accent, c = p.c3 || p.c2, ink = p.ink;
  const S = (inner) => svg(inner);
  switch (v) {
    case 0: // Vineyard
      return soft(960, 560, 700, p.c2, 0.2) + S(
        vine(150, 1080, -80, 520, 330, 60, { col: c, n: 13, ll: 58, lw: 20, seed: 1, op: 0.6 }) + vine(1770, 1080, 2000, 520, 1590, 60, { col: c, n: 13, ll: 58, lw: 20, seed: 2, op: 0.6 }) +
        vine(60, 760, 220, 620, 560, 700, { col: g, n: 8, ll: 42, lw: 15, seed: 3, op: 0.55 }) + vine(1860, 760, 1700, 620, 1360, 700, { col: g, n: 8, ll: 42, lw: 15, seed: 4, op: 0.55 }) +
        vine(140, 200, 120, 340, 300, 420, { col: c, n: 5, ll: 46, lw: 16, seed: 5, op: 0.5 }) + vine(1780, 200, 1800, 340, 1620, 420, { col: c, n: 5, ll: 46, lw: 16, seed: 6, op: 0.5 }) +
        flowerSvg(380, 120, 34, 5, g, 0.75, '', 1) + flowerSvg(1540, 120, 34, 5, g, 0.75, '', 2) + flowerSvg(1240, 920, 28, 5, g, 0.65, '', 3) + flowerSvg(690, 900, 24, 5, g, 0.6, '', 4) + flowerSvg(1460, 330, 22, 5, g, 0.55, '', 5) + flowerSvg(450, 560, 22, 5, g, 0.55, '', 6));
    case 1: // Olive Branch
      return S(border(58, g, 0.6) +
        vine(170, 1020, 50, 520, 260, 110, { col: c, n: 13, ll: 66, lw: 13, seed: 11, op: 0.7, berry: true, berryCol: g }) + vine(1750, 1020, 1870, 520, 1660, 110, { col: c, n: 13, ll: 66, lw: 13, seed: 12, op: 0.7, berry: true, berryCol: g }) +
        vine(190, 400, 110, 290, 420, 180, { col: g, n: 7, ll: 50, lw: 11, seed: 13, op: 0.55 }) + vine(1730, 400, 1810, 290, 1500, 180, { col: g, n: 7, ll: 50, lw: 11, seed: 14, op: 0.55 }));
    case 2: // Lily Border
      return S(border(52, g, 0.65) +
        vine(240, 1070, 350, 620, 190, 200, { col: c, n: 12, ll: 72, lw: 17, seed: 21, op: 0.65 }) + vine(1680, 1070, 1570, 620, 1730, 200, { col: c, n: 12, ll: 72, lw: 17, seed: 22, op: 0.65 }) +
        flowerSvg(230, 250, 98, 6, g, 0.85, '', 21) + flowerSvg(1690, 250, 98, 6, g, 0.85, '', 22) + flowerSvg(340, 590, 56, 6, g, 0.6, '', 23) + flowerSvg(1580, 590, 56, 6, g, 0.6, '', 24) +
        flowerSvg(960, 120, 34, 6, g, 0.7, '', 25));
    case 3: // Rose Garden
      const roseCorner = (x, y, sx, sy, seed) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">` +
        vine(0, 0, 150, 40, 230, 170, { col: g, n: 6, ll: 46, lw: 17, seed, op: 0.5 }) +
        flowerSvg(0, 0, 98, 7, g, 0.82, '', seed + 1) + flowerSvg(120, 66, 62, 7, g, 0.72, '', seed + 2) + flowerSvg(46, 142, 50, 7, c, 0.7, '', seed + 3) + flowerSvg(160, 168, 34, 6, g, 0.6, '', seed + 4) + '</g>';
      return soft(960, 540, 760, p.c2, 0.2) + S(roseCorner(150, 150, 1, 1, 31) + roseCorner(1770, 150, -1, 1, 35) + roseCorner(150, 930, 1, -1, 39) + roseCorner(1770, 930, -1, -1, 43) +
        `<path d="M960 70 C880 110 860 160 900 220 M960 70 C1040 110 1060 160 1020 220" fill="none" stroke="${g}" stroke-width="3" opacity=".5"/>` + flowerSvg(960, 88, 32, 6, g, 0.65, '', 47));
    case 4: // Palm Sunday
      return soft(960, 720, 760, g, 0.26) + S(
        palm(150, 1080, 420, 640, 760, 380, c, 0.7, '', 41) + palm(1770, 1080, 1500, 640, 1160, 380, c, 0.7, '', 42) +
        palm(100, 60, 380, 240, 760, 250, g, 0.55, '', 43) + palm(1820, 60, 1540, 240, 1160, 250, g, 0.55, '', 44) +
        palm(170, 1080, 140, 760, 420, 560, g, 0.55, '', 45) + palm(1750, 1080, 1780, 760, 1500, 560, g, 0.55, '', 46) +
        `<path d="M520 960 H1400" stroke="${g}" stroke-width="3" opacity=".5"/>`);
    case 5: // Wheat & Harvest
      return soft(960, 300, 680, g, 0.34) + S(`<circle cx="960" cy="300" r="190" fill="none" stroke="${g}" stroke-width="3" opacity=".55"/><circle cx="960" cy="300" r="230" fill="none" stroke="${g}" stroke-width="1.5" opacity=".35"/>` +
        [-70, -42, -14, 14, 42, 70].map((d, i) => wheat(220 + i * 42, 1080, 620 + (i % 2) * 70, d, i % 2 ? g : c, 0.7, '', 50 + i)).join('') +
        [-70, -42, -14, 14, 42, 70].map((d, i) => wheat(1700 - i * 42, 1080, 620 + (i % 2) * 70, -d, i % 2 ? g : c, 0.7, '', 60 + i)).join('') +
        wheat(860, 1080, 670, -18, g, 0.55, '', 70) + wheat(1060, 1080, 670, 18, g, 0.55, '', 71));
    case 6: // Fern Cathedral
      return S(`<ellipse cx="960" cy="560" rx="520" ry="410" fill="none" stroke="${g}" stroke-width="3" opacity=".55"/><ellipse cx="960" cy="560" rx="548" ry="438" fill="none" stroke="${g}" stroke-width="1.5" opacity=".35"/>` +
        fern(160, 1080, 160, 640, 420, 120, c, 0.7, '', 61, 1.15) + fern(1760, 1080, 1760, 640, 1500, 120, c, 0.7, '', 62, 1.15) +
        fern(380, 1080, 420, 720, 640, 250, g, 0.55, '', 63, 0.95) + fern(1540, 1080, 1500, 720, 1280, 250, g, 0.55, '', 64, 0.95) +
        fern(960, 190, 960, 110, 960, 360, c, 0.55, '', 65, 0.8) + star8(960, 560, 26, g, '', 0.6) + star8(520, 250, 16, g, '', 0.55) + star8(1400, 250, 16, g, '', 0.55));
    case 7: // Swaying Vines (sway)
      const grape = (x, y, col) => [[0, 0], [-14, 16], [14, 16], [0, 32], [-14, 48], [14, 48], [0, 64]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${y + dy}" r="11" fill="${A(col, 0.45)}" stroke="${col}" stroke-width="2"/>`).join('');
      return soft(960, 300, 720, g, 0.18) + S(
        vine(170, -20, 80, 300, 250, 560, { col: c, n: 10, ll: 56, lw: 18, seed: 71, op: 0.7, cls: 'mp-a', top: true, berry: true, berryCol: g }) + grape(270, 600, g) +
        vine(520, -20, 470, 250, 610, 470, { col: g, n: 8, ll: 48, lw: 15, seed: 72, op: 0.6, cls: 'mp-b', top: true, d: 9 }) +
        vine(1750, -20, 1840, 300, 1670, 560, { col: c, n: 10, ll: 56, lw: 18, seed: 73, op: 0.7, cls: 'mp-b', top: true, berry: true, berryCol: g, d: 9 }) + grape(1650, 600, g) +
        vine(1400, -20, 1450, 250, 1310, 470, { col: g, n: 8, ll: 48, lw: 15, seed: 74, op: 0.6, cls: 'mp-a', top: true, d: 10 }));
    case 8: // Olive Wind (drift)
      return soft(960, 500, 760, g, 0.16) + S(
        vine(20, 300, 300, 200, 560, 430, { col: c, n: 11, ll: 62, lw: 13, seed: 81, op: 0.7, cls: 'mp-a', berry: true, berryCol: g }) + vine(1900, 760, 1620, 860, 1360, 640, { col: c, n: 11, ll: 62, lw: 13, seed: 82, op: 0.7, cls: 'mp-b', berry: true, berryCol: g }) +
        vine(1900, 270, 1640, 230, 1510, 470, { col: g, n: 8, ll: 52, lw: 11, seed: 83, op: 0.6, cls: 'mp-b' }) + vine(20, 760, 300, 840, 430, 620, { col: g, n: 8, ll: 52, lw: 11, seed: 84, op: 0.6, cls: 'mp-a' })) +
        dot(760, 300, 9, g, 0.7, 'mp-c', 7, -2) + dot(1240, 420, 7, g, 0.65, 'mp-c', 8, -5) + dot(980, 820, 8, g, 0.6, 'mp-c', 6, -1) + dot(620, 700, 6, g, 0.55, 'mp-c', 9, -4);
    case 9: // Lily Breeze (shimmer)
      return soft(960, 500, 780, g, 0.15) + S(border(50, g, 0.55) +
        `<g class="mp-b pk-sb" style="--d:9s"><path d="M260 1080 C340 760 200 500 250 280" fill="none" stroke="${c}" stroke-width="5" opacity=".7"/>${[0, 1, 2, 3].map((i) => leafSvg(245 + i * 14, 900 - i * 160, -150 + i * 30, 74, 18, c, 0.65)).join('')}</g>` +
        `<g class="mp-b pk-sb" style="--d:10s;--dl:-3s"><path d="M1660 1080 C1580 760 1720 500 1670 280" fill="none" stroke="${c}" stroke-width="5" opacity=".7"/>${[0, 1, 2, 3].map((i) => leafSvg(1675 - i * 14, 900 - i * 160, -30 - i * 30, 74, 18, c, 0.65)).join('')}</g>` +
        flowerSvg(250, 250, 104, 6, g, 0.9, 'mp-a', 91) + flowerSvg(1670, 250, 104, 6, g, 0.9, 'mp-a', 92) + flowerSvg(470, 610, 50, 6, g, 0.65, 'mp-a', 93) + flowerSvg(1450, 610, 50, 6, g, 0.65, 'mp-a', 94) +
        star8(960, 190, 24, g, 'mp-c', 0.65) + dot(720, 360, 7, '#fff0c8', 0.7, 'mp-c', 6, -2) + dot(1200, 420, 8, '#fff0c8', 0.65, 'mp-c', 7, -4));
    case 10: // Blooming Roses (breathe)
      const bloom = (x, y, r, cls, seed, col) => flowerSvg(x, y, r, 7, col, 0.82, cls, seed);
      return soft(960, 540, 760, p.c2, 0.2) + S(
        `<g class="mp-b pk-sb" style="--d:9s"><path d="M130 1010 C260 780 80 400 220 150 M1790 1010 C1660 780 1840 400 1700 150" fill="none" stroke="${g}" stroke-width="4" opacity=".55"/></g>` +
        bloom(200, 230, 104, 'mp-a', 101, g) + bloom(1720, 230, 104, 'mp-a', 102, g) + bloom(190, 850, 86, 'mp-b', 103, c) + bloom(1730, 850, 86, 'mp-b', 104, c) +
        bloom(390, 130, 52, 'mp-a', 105, g) + bloom(1530, 130, 52, 'mp-a', 106, g) + bloom(350, 690, 54, 'mp-b', 107, g) + bloom(1570, 690, 54, 'mp-b', 108, g) +
        flowerSvg(960, 150, 36, 6, g, 0.65, 'mp-c', 109)) +
        dot(470, 380, 12, '#ffd6de', 0.65, 'mp-c', 8, -1) + dot(1380, 500, 10, '#ffd6de', 0.6, 'mp-c', 9, -4) + dot(760, 840, 9, '#ffe3e8', 0.6, 'mp-c', 7, -2) + dot(1160, 860, 11, '#ffd6de', 0.55, 'mp-c', 10, -5);
    case 11: // Palm Wave (sway)
      return soft(960, 640, 820, g, 0.38, 'mp-glow', 8) + S(
        palm(120, 1100, 300, 620, 640, 380, c, 0.75, 'mp-a', 111) + palm(1800, 1100, 1620, 620, 1280, 380, c, 0.75, 'mp-b', 112) +
        palm(80, 80, 340, 220, 700, 250, g, 0.5, 'mp-b', 113) + palm(1840, 80, 1580, 220, 1220, 250, g, 0.5, 'mp-a', 114) +
        `<circle cx="960" cy="660" r="180" fill="none" stroke="${g}" stroke-width="3" opacity=".55"/><circle cx="960" cy="660" r="236" fill="none" stroke="${g}" stroke-width="1.5" opacity=".35"/>`) +
        `<i class="pk-band mp-glow" style="left:14%;top:61%;width:72%;height:8px;background:linear-gradient(90deg,transparent,${A(g, 0.85)},transparent)"></i>`;
    case 12: // Wheat Field (sway)
      return soft(960, 460, 700, g, 0.22) + S(
        `<g class="mp-a">${[-90, -62, -34, -6, 22].map((d, i) => wheat(260 + i * 48, 1090, 540 + (i % 2) * 90, d, i % 2 ? g : c, 0.72, '', 121 + i)).join('')}</g>` +
        `<g class="mp-b">${[-90, -62, -34, -6, 22].map((d, i) => wheat(1660 - i * 48, 1090, 540 + (i % 2) * 90, -d, i % 2 ? g : c, 0.72, '', 131 + i)).join('')}</g>` +
        `<g class="mp-a">${[-70, -44, -18, 8].map((d, i) => wheat(760 + i * 46, 1090, 360 + (i % 2) * 70, d, g, 0.48, '', 141 + i)).join('')}</g>` +
        `<g class="mp-b">${[-70, -44, -18, 8].map((d, i) => wheat(1160 - i * 46, 1090, 360 + (i % 2) * 70, -d, g, 0.48, '', 151 + i)).join('')}</g>` +
        star8(960, 250, 30, g, 'mp-glow', 0.7)) +
        dot(420, 420, 8, '#ffe9a8', 0.75, 'mp-c', 7, -1) + dot(1480, 360, 10, '#ffe9a8', 0.7, 'mp-c', 8, -4) + dot(980, 520, 7, '#fff2c4', 0.65, 'mp-c', 6, -2) + dot(1280, 700, 8, '#ffe9a8', 0.55, 'mp-c', 9, -5);
    case 13: // Climbing Ivy (rise)
      return soft(960, 520, 720, g, 0.14) + S(border(54, g, 0.45) +
        vine(150, 1080, 70, 640, 300, 130, { col: c, n: 14, ll: 54, lw: 20, seed: 161, op: 0.7, cls: 'mp-a' }) + vine(1770, 1080, 1850, 640, 1620, 130, { col: c, n: 14, ll: 54, lw: 20, seed: 162, op: 0.7, cls: 'mp-b', d: 9 }) +
        vine(330, 1080, 420, 820, 260, 600, { col: g, n: 7, ll: 42, lw: 15, seed: 163, op: 0.55, cls: 'mp-b' }) + vine(1590, 1080, 1500, 820, 1660, 600, { col: g, n: 7, ll: 42, lw: 15, seed: 164, op: 0.55, cls: 'mp-a', d: 10 }) +
        star8(960, 180, 22, g, 'mp-c', 0.75)) +
        dot(520, 700, 8, '#d7ffe9', 0.75, 'mp-c', 8, -1) + dot(1400, 760, 7, '#d7ffe9', 0.7, 'mp-c', 7, -4) + dot(700, 360, 6, '#eafff3', 0.65, 'mp-c', 9, -2) + dot(1180, 420, 9, '#d7ffe9', 0.6, 'mp-c', 6, -5) + dot(1000, 880, 7, '#eafff3', 0.6, 'mp-c', 8, -3);
    default: return '';
  }
}

// ================================================================== 5. Brush
function brushStroke(cx, cy, len, thick, ang, col, op, seed, cls = '') {
  let top = '', bot = '';
  const N = 7;
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = -len / 2 + len * t, taper = Math.pow(Math.max(0.001, Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, t)))), 0.36);
    top += `${i ? 'L' : 'M'}${n(x)} ${n(-(thick / 2) * taper + (rnd(seed + i, 3) - 0.5) * thick * 0.34)} `;
  }
  for (let i = N; i >= 0; i--) {
    const t = i / N, x = -len / 2 + len * t, taper = Math.pow(Math.max(0.001, Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, t)))), 0.36);
    bot += `L${n(x)} ${n((thick / 2) * taper + (rnd(seed + i, 7) - 0.5) * thick * 0.38)} `;
  }
  return `<path class="${cls}" d="${top}${bot}Z" transform="translate(${n(cx)} ${n(cy)}) rotate(${n(ang)})" fill="${col}" opacity="${op}"/>`;
}
const BRUSH_CFG = {
  0: { n: 34, box: [140, 1780, 160, 900], ang: [-24, 16], cols: ['#0f3a78', '#1e5fb4', '#3b8fe0', '#6db8f2', '#1a4d9a'], hi: '#eef7ff', thick: [54, 150], len: [360, 900], seed: 301 },
  1: { n: 30, box: [120, 1800, 180, 900], ang: [-38, -8], cols: ['#0a4d4a', '#0f766e', '#2bb3a3', '#7fe3cf', '#124f5e'], hi: '#eafff8', thick: [50, 140], len: [380, 860], seed: 311 },
  2: { n: 28, box: [100, 1820, 220, 900], ang: [-12, 12], cols: ['#3a0a0a', '#7a1512', '#c23b1a', '#f0722a', '#e8a13a'], hi: '#ffe3bd', thick: [58, 160], len: [420, 960], seed: 321 },
  3: { n: 30, box: [140, 1800, 160, 900], ang: [-58, -20], cols: ['#6b4a0a', '#a87812', '#d9a520', '#f3c84a', '#8a6414'], hi: '#fff6d8', thick: [46, 130], len: [340, 820], seed: 331 },
  4: { n: 34, box: [300, 1620, 160, 900], ang: [0, 360], swirl: [960, 540], cols: ['#24104a', '#4b1f8a', '#7b3fc4', '#b07bea', '#3a1a6a'], hi: '#f4e8ff', thick: [46, 132], len: [300, 760], seed: 341 },
  5: { n: 28, box: [120, 1800, 140, 920], ang: [78, 112], cols: ['#a84a62', '#d9788c', '#f0a6b4', '#ffd0d6', '#7a2f4b'], hi: '#fff4f2', thick: [50, 140], len: [320, 780], seed: 351 },
  6: { n: 34, box: [140, 1780, 160, 900], ang: [-34, 22], cols: ['#0f3a78', '#1e5fb4', '#3b8fe0', '#6db8f2', '#1a4d9a'], hi: '#f2f9ff', thick: [54, 150], len: [360, 900], seed: 361 },
  7: { n: 30, box: [80, 1840, 260, 900], ang: [-10, 10], cols: ['#063a3a', '#0d6660', '#19a597', '#5be0cc', '#0d4f5a'], hi: '#f0fffb', thick: [50, 140], len: [440, 980], seed: 371 },
  8: { n: 28, box: [140, 1780, 180, 900], ang: [-62, -24], cols: ['#3a0909', '#7c1512', '#cf3d17', '#f47a26', '#f0a43a'], hi: '#ffe9c8', thick: [48, 140], len: [380, 900], seed: 381 },
  9: { n: 30, box: [120, 1800, 180, 900], ang: [-16, 12], cols: ['#5a3c08', '#8f660f', '#c9951b', '#edc14a', '#7a5610'], hi: '#fff8e0', thick: [46, 126], len: [360, 880], seed: 391 },
  10: { n: 32, box: [180, 1740, 140, 860], ang: [-30, 20], cols: ['#231046', '#3f2180', '#6a48b8', '#9a7be0', '#2e1a5e'], hi: '#efe8ff', thick: [46, 132], len: [320, 800], seed: 401 },
  11: { n: 28, box: [110, 1810, 180, 900], ang: [50, 130], cols: ['#7a2c44', '#b5526a', '#e08a9c', '#ffc2c8', '#933c56'], hi: '#fff5f0', thick: [50, 140], len: [340, 840], seed: 411 },
};
function brush(v, p) {
  const c = BRUSH_CFG[v];
  const live = v >= 6;
  let out = '', seed = c.seed;
  const motion = ['flow', 'tide', 'drift', 'shimmer', 'drift', 'breathe'];
  const dm = motion[v - 6] || 'flow';
  if (live) out += soft(960, 520, 900, c.hi, 0.2, 'mp-glow', 9);
  let paths = '';
  for (let i = 0; i < c.n; i++) {
    const x = c.box[0] + rnd(i, seed) * (c.box[1] - c.box[0]), y = c.box[2] + rnd(i, seed + 1) * (c.box[3] - c.box[2]);
    let ang = c.ang[0] + rnd(i, seed + 2) * (c.ang[1] - c.ang[0]);
    if (c.swirl) ang = Math.atan2(y - c.swirl[1], x - c.swirl[0]) * 180 / Math.PI + 58 + rnd(i, seed + 5) * 46;
    const len = c.len[0] + rnd(i, seed + 3) * (c.len[1] - c.len[0]), th = c.thick[0] + rnd(i, seed + 4) * (c.thick[1] - c.thick[0]);
    const hi = i % 4 === 0;
    const col = hi ? c.hi : c.cols[Math.floor(rnd(i, seed + 6) * c.cols.length) % c.cols.length];
    const cls = live ? `${i % 2 ? 'mp-b' : 'mp-a'} ${dm === 'tide' ? 'pk-ov' : ''}`.trim() : '';
    const style = live ? ` style="--d:${(dm === 'flow' ? 11 : 8) + (i % 5)}s;--dl:-${(i * 0.7).toFixed(1)}s"` : '';
    paths += live ? `<g class="${cls}"${style}>${brushStroke(x, y, len, hi ? th * 0.55 : th, ang, col, hi ? 0.72 : 0.36 + rnd(i, seed + 7) * 0.3, seed + i * 3)}</g>` : brushStroke(x, y, len, th, ang, col, 0.3 + rnd(i, seed + 7) * 0.32, seed + i * 3);
  }
  if (v === 0) paths += `<g>${brushStroke(830, 440, 920, 150, -8, '#f4faff', 0.8, 901)}${brushStroke(1160, 560, 780, 120, 6, '#cfe8ff', 0.55, 902)}${brushStroke(640, 690, 560, 90, -14, '#e7f4ff', 0.5, 903)}</g>`;
  if (v === 2) paths += `<g>${brushStroke(980, 820, 1000, 110, 4, '#ffb04a', 0.65, 911)}${brushStroke(700, 520, 520, 70, -10, '#ffde9e', 0.4, 912)}</g>`;
  if (v === 3) paths += `<g>${brushStroke(960, 460, 860, 120, -42, '#ffe27a', 0.55, 921)}</g>`;
  if (v === 5) paths += `<g>${brushStroke(960, 540, 700, 160, 90, '#ffe3e4', 0.55, 931)}${brushStroke(420, 500, 520, 110, 100, '#ffd2d8', 0.45, 932)}${brushStroke(1500, 600, 520, 110, 84, '#ffd2d8', 0.45, 933)}</g>`;
  if (v === 6) paths += dot(360, 280, 8, c.hi, 0.75, 'mp-c', 7, -1) + dot(1580, 760, 10, c.hi, 0.7, 'mp-c', 8, -4) + dot(1280, 240, 6, c.hi, 0.65, 'mp-c', 6, -2);
  if (v === 7) paths += `<i class="pk-band mp-glow" style="left:8%;top:74%;width:84%;height:70px;background:radial-gradient(ellipse at 50% 50%,${A('#b6fff2', 0.4)},transparent 70%)"></i>`;
  if (v === 8) paths += dot(520, 360, 8, '#ffe2b0', 0.75, 'mp-c', 6, -1) + dot(1340, 280, 7, '#ffd08a', 0.7, 'mp-c', 8, -3) + dot(1620, 640, 10, '#ffe2b0', 0.65, 'mp-c', 7, -5) + dot(880, 860, 6, '#fff0d0', 0.6, 'mp-c', 6, -2);
  if (v === 9) paths += dot(430, 330, 8, '#fff0b8', 0.8, 'mp-c', 7, -1) + dot(1480, 420, 10, '#ffe9a0', 0.75, 'mp-c', 9, -4) + dot(1020, 250, 6, '#fff6cf', 0.65, 'mp-c', 6, -2) + dot(720, 800, 8, '#ffe9a0', 0.6, 'mp-c', 8, -5);
  if (v === 10) paths += starsDots(16, '#eadfff', 1001, 'mp-c', 78, 5, 7);
  if (v === 11) paths += dot(460, 420, 12, '#ffdbe0', 0.7, 'mp-c', 8, -1) + dot(1460, 520, 10, '#ffe8e8', 0.65, 'mp-c', 9, -4) + dot(980, 280, 8, '#ffd0d8', 0.6, 'mp-c', 7, -2) + dot(1260, 820, 9, '#ffe8e8', 0.55, 'mp-c', 8, -5);
  return { html: out + svg(paths), motion: dm };
}

// ================================================================== 6. Glow
const candle = (x, y, w, h, col, flameCls = '', d = 2.4) => {
  const top = y - h;
  return `<g><rect x="${x - w / 2}" y="${top}" width="${w}" height="${h}" rx="${w * 0.2}" fill="${col}" opacity=".88"/><rect x="${x - w * 0.24}" y="${top + 8}" width="${w * 0.15}" height="${h - 16}" fill="#fff" opacity=".25"/><path d="M${x} ${top} v-12" stroke="#2a1608" stroke-width="3"/><ellipse class="${flameCls}" cx="${x}" cy="${top - 26}" rx="${w * 0.27}" ry="${w * 0.62}" fill="${A('#ffd27a', 0.96)}" style="--d:${d}s;--dl:-${((x % 7) * 0.3).toFixed(1)}s"/><ellipse cx="${x}" cy="${top - 19}" rx="${w * 0.12}" ry="${w * 0.34}" fill="#fff7dc" opacity=".9"/></g>`;
};
function bokehDots(count, box, colors, seed, minS = 26, maxS = 150, cls = '', ringChance = 0.45) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const x = box[0] + rnd(i, seed) * (box[1] - box[0]), y = box[2] + rnd(i, seed + 1) * (box[3] - box[2]);
    const sz = minS + rnd(i, seed + 2) * (maxS - minS), col = colors[Math.floor(rnd(i, seed + 3) * colors.length) % colors.length], ring = rnd(i, seed + 4) < ringChance;
    s += dot(x, y, sz, col, ring ? 0.4 + rnd(i, seed + 5) * 0.3 : 0.18 + rnd(i, seed + 5) * 0.24, cls, 10 + rnd(i, seed + 6) * 10, -rnd(i, seed + 7) * 14, ring);
  }
  return s;
}
function glowArt(v, p) {
  const g = p.accent, c = p.c3 || p.c2, gold = A(g, 0.4), warm = [g, '#ffcf7a', '#ff9a3c', '#ffe3b0'];
  const S = (inner) => svg(inner);
  switch (v) {
    case 0: // Ember Bloom
      return fan(960, 650, 1800, g, 0.3, '', 60) + soft(960, 760, 1600, '#ff9a3c', 0.55) + soft(960, 700, 820, '#ffd58a', 0.45) + soft(1240, 920, 620, '#ff6b2a', 0.4) +
        bokehDots(14, [240, 1680, 260, 900], warm, 501, 20, 120, '', 0.35) + `<i class="pk-vignette" style="background:radial-gradient(ellipse at 50% 68%,transparent 24%,rgba(0,0,0,.72) 100%)"></i>`;
    case 1: // Golden Bokeh
      return soft(340, 220, 950, g, 0.34) + soft(1480, 720, 760, '#ff9a3c', 0.26) +
        bokehDots(22, [80, 1840, 80, 1000], warm, 511, 40, 210, '', 0.6) + S(`<circle cx="340" cy="220" r="150" fill="none" stroke="${A(g, 0.22)}" stroke-width="3"/>`);
    case 2: // Sunflare
      return soft(1660, 80, 1100, '#ffd89a', 0.55) + soft(1580, 150, 520, '#fff2d8', 0.55) + beam(1100, -260, 460, 1700, 36, '#ffe0aa', 0.34) + beam(1250, -260, 180, 1700, 28, '#fff0d0', 0.28) + beam(900, -260, 280, 1700, 46, g, 0.2) +
        bokehDots(10, [200, 1500, 300, 960], warm, 521, 14, 64, '', 0.2) + `<i class="pk-vignette" style="background:radial-gradient(ellipse at 82% 10%,transparent 12%,rgba(0,0,0,.78) 90%)"></i>`;
    case 3: // Sacred Heart Glow
      return soft(960, 520, 900, '#ff5a4a', 0.34) + soft(830, 500, 520, '#ffb36b', 0.3) + soft(1090, 500, 520, '#ffb36b', 0.3) + S(
        `<path d="M960 760 C700 580 640 420 760 330 C850 265 940 330 960 390 C980 330 1070 265 1160 330 C1280 420 1220 580 960 760Z" fill="${A('#ffb36b', 0.08)}" stroke="${A('#ffd6a0', 0.6)}" stroke-width="7" stroke-linejoin="round"/>` +
        `<path d="M960 690 C780 560 740 450 820 390 C880 350 940 390 960 440 C980 390 1040 350 1100 390 C1180 450 1140 560 960 690Z" fill="none" stroke="${A('#ffe3bd', 0.38)}" stroke-width="3"/>` +
        star8(960, 470, 26, '#ffe8c2', '', 0.8)) + bokehDots(12, [260, 1660, 200, 900], ['#ffcf7a', '#ff8a5c', '#ffe3b0'], 531, 10, 42, '', 0.25);
    case 4: // Candle Vigil
      const xs = [420, 600, 780, 960, 1140, 1320, 1500];
      return xs.map((x, i) => soft(x, 760 - (i % 2) * 20, 420, i % 2 ? '#ffb35a' : g, 0.28)).join('') +
        soft(960, 850, 1500, '#ff9a3c', 0.22) + S(xs.map((x, i) => candle(x, 1010, 58 + (i % 3) * 6, 180 + (i % 3) * 46 + (i === 3 ? 50 : 0), i % 2 ? '#f0dcc0' : '#e6c8a4')).join(''));
    case 5: // Lightfall
      return soft(420, 40, 1000, '#9fc6ff', 0.34) + beam(260, -300, 380, 1700, -28, '#cfe4ff', 0.36) + beam(560, -300, 220, 1700, -20, '#eaf3ff', 0.26) + beam(820, -300, 300, 1700, -32, '#7fb0ff', 0.2) +
        bokehDots(16, [160, 1700, 200, 960], ['#cfe4ff', '#8fb8ff', '#ffffff', '#6d9cff'], 551, 12, 60, '', 0.25) + `<i class="pk-vignette" style="background:radial-gradient(ellipse at 26% 6%,transparent 10%,rgba(0,0,0,.75) 88%)"></i>`;
    case 6: // Breathing Ember (breathe)
      return fan(960, 640, 1800, g, 0.32, 'mp-ray', 52) + soft(960, 740, 1700, '#ff9a3c', 0.55, 'mp-a', 8) + soft(960, 680, 900, '#ffd58a', 0.46, 'mp-glow', 6) + soft(1280, 900, 640, '#ff6b2a', 0.4, 'mp-b', 11, -3) +
        bokehDots(16, [200, 1720, 220, 920], warm, 561, 20, 130, 'mp-c', 0.35) + `<i class="pk-vignette" style="background:radial-gradient(ellipse at 50% 68%,transparent 24%,rgba(0,0,0,.72) 100%)"></i>`;
    case 7: // Golden Dust (rise)
      let dust = '';
      for (let i = 0; i < 26; i++) dust += dot(120 + rnd(i, 571) * 1680, 220 + rnd(i, 572) * 800, 18 + rnd(i, 573) * 84, warm[i % 4], 0.25 + rnd(i, 574) * 0.4, i % 3 ? 'mp-a' : 'mp-b', 9 + rnd(i, 575) * 8, -rnd(i, 576) * 10, i % 4 === 0);
      return soft(960, 620, 1100, '#ffb35a', 0.3, 'mp-glow', 9) + dust;
    case 8: // Radiant Beams (spin)
      return fan(960, 360, 1700, '#ffe3a8', 0.34, 'mp-ray', 54) + soft(960, 260, 900, '#ffe9bd', 0.45, 'mp-glow', 7) + beam(640, -300, 300, 1700, -18, '#ffe8bc', 0.28, 'mp-a', 9) + beam(1040, -300, 240, 1700, 20, g, 0.24, 'mp-b', 11, -3) +
        bokehDots(14, [160, 1760, 180, 940], warm, 581, 14, 86, 'mp-c', 0.4) + `<i class="pk-vignette" style="background:radial-gradient(ellipse at 50% 26%,transparent 22%,rgba(0,0,0,.75) 92%)"></i>`;
    case 9: // Pentecost Spark (rise)
      let tongues = ''; for (let i = 0; i < 9; i++) { const x = 360 + i * 150, h = 150 + rnd(i, 591) * 190; tongues += `<path class="${i % 2 ? 'mp-b' : 'mp-a'}" d="M${x - 36} 1080 C${x - 20} ${1080 - h * 0.45} ${x - 6} ${1080 - h * 0.65} ${x} ${1080 - h} C${x + 10} ${1080 - h * 0.6} ${x + 32} ${1080 - h * 0.4} ${x + 38} 1080Z" fill="${A(i % 2 ? '#ffd36a' : '#ff7a2a', 0.5)}" style="--d:${6 + (i % 4)}s;--dl:-${(i * 0.6).toFixed(1)}s"/>`; }
      let sparks = ''; for (let i = 0; i < 18; i++) sparks += dot(300 + rnd(i, 595) * 1320, 240 + rnd(i, 596) * 680, 10 + rnd(i, 597) * 34, i % 2 ? '#ffd36a' : '#ff8a3c', 0.4 + rnd(i, 598) * 0.4, 'mp-c', 6 + rnd(i, 599) * 6, -rnd(i, 600) * 8);
      return soft(960, 900, 1500, '#ff6b2a', 0.5, 'mp-glow', 7) + soft(960, 620, 900, '#ffb347', 0.28, 'mp-a', 9) + S(tongues) + sparks;
    case 10: // Candle Dance (flicker)
      const xs2 = [560, 760, 960, 1160, 1360];
      return xs2.map((x, i) => soft(x, 730 - (i % 2) * 16, 460, i % 2 ? '#ffb35a' : g, 0.3, 'mp-glow', 4 + i % 3, -i * 0.4)).join('') + soft(960, 860, 1500, '#ff9a3c', 0.24, 'mp-glow', 6) +
        S(xs2.map((x, i) => candle(x, 1014, 64 + (i % 3) * 8, 210 + (i % 3) * 52 + (i === 2 ? 56 : 0), i % 2 ? '#f0dcc0' : '#e6c8a4', 'mp-a', 2.2 + (i % 3) * 0.5)).join('')) +
        dot(420, 520, 10, '#ffe0a4', 0.7, 'mp-c', 6, -1) + dot(1500, 460, 12, '#ffd48a', 0.65, 'mp-c', 7, -4) + dot(960, 360, 8, '#fff0c8', 0.6, 'mp-c', 5, -2);
    case 11: // Blue Hour Fall (sweep)
      return soft(520, 80, 1000, '#7fb0ff', 0.34) + soft(1280, 860, 900, '#3c62c8', 0.36, 'mp-b', 11) + beam(340, -300, 420, 1700, -24, '#cfe4ff', 0.32, 'mp-a', 10) + beam(1040, -300, 260, 1700, -30, '#9fc2ff', 0.24, 'mp-b', 13, -4) + beam(1480, -300, 180, 1700, -18, '#eaf3ff', 0.2, 'mp-a', 11, -2) +
        bokehDots(20, [180, 1740, 180, 960], ['#dfeaff', '#9fc2ff', '#ffffff', '#7f9cff'], 611, 12, 70, 'mp-c', 0.3) + `<i class="pk-vignette" style="background:radial-gradient(ellipse at 32% 10%,transparent 14%,rgba(0,0,0,.72) 88%)"></i>`;
    default: return '';
  }
}

// ================================================================== 7. Gothic
function angel(x, y, s, flip, col, aCls = '', bCls = '', op = 0.85) {
  const wing = (d) => `<path d="${d}" fill="${col}" opacity="${op}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">` +
    `<g class="${aCls}" style="transform-origin:42% 48%">${wing('M-16 -22 C-70 -122 -176 -180 -300 -146 C-238 -126 -204 -96 -184 -56 C-226 -88 -272 -92 -312 -72 C-252 -64 -194 -26 -140 18 C-152 -12 -164 -30 -180 -54 C-126 -48 -76 -34 -26 -8Z')}<path d="M-28 -10 C-110 -70 -190 -86 -254 -64 M-32 2 C-106 -34 -170 -38 -224 -22" fill="none" stroke="${col}" stroke-width="3" opacity=".55"/></g>` +
    `<g class="${bCls}" style="transform-origin:58% 48%">${wing('M16 -22 C70 -118 170 -172 290 -140 C230 -120 198 -92 180 -54 C220 -84 264 -88 302 -68 C246 -60 190 -24 138 18 C150 -12 162 -30 176 -52 C124 -46 76 -32 26 -8Z')}<path d="M28 -10 C106 -66 184 -82 244 -60 M32 2 C102 -32 164 -36 214 -20" fill="none" stroke="${col}" stroke-width="3" opacity=".55"/></g>` +
    `<path d="M0 -18 C20 -4 30 40 52 130 L-52 130 C-30 40 -20 -4 0 -18Z" fill="${col}" opacity="${op}"/><path d="M0 -18 L-14 50 M0 -10 L18 62" stroke="${A(col, 0.4)}" stroke-width="3"/><circle cx="0" cy="-44" r="24" fill="${col}" opacity="${op}"/><circle cx="0" cy="-44" r="38" fill="none" stroke="${col}" stroke-width="3" opacity=".7"/><path d="M-24 18 C-74 44 -102 86 -116 122 L-68 122 C-58 84 -42 52 -10 34 M24 18 C74 44 102 86 116 122 L68 122 C58 84 42 52 10 34" fill="${col}" opacity="${op * 0.9}"/><path d="M-6 -26 Q0 -34 6 -26" fill="none" stroke="${col}" stroke-width="2.5"/></g>`;
}
function scrollBanner(cx, cy, w, col, cls = '', text = '') {
  const h = w * 0.2;
  return `<g class="${cls}" transform="translate(${cx} ${cy})"><path d="M${-w / 2} 0 C${-w / 2 + w * 0.06} ${-h * 0.7} ${-w * 0.34} ${-h * 0.55} ${-w * 0.28} ${-h * 0.42} L${w * 0.28} ${-h * 0.42} C${w * 0.34} ${-h * 0.55} ${w / 2 - w * 0.06} ${-h * 0.7} ${w / 2} 0 L${w * 0.44} ${h * 0.55} C${w * 0.34} ${h * 0.34} ${w * 0.2} ${h * 0.34} ${w * 0.14} ${h * 0.34} L${-w * 0.14} ${h * 0.34} C${-w * 0.2} ${h * 0.34} ${-w * 0.34} ${h * 0.34} ${-w * 0.44} ${h * 0.55}Z" fill="${A(col, 0.16)}" stroke="${col}" stroke-width="4" opacity=".9"/>${text ? `<text x="0" y="${h * 0.12}" text-anchor="middle" font-family="Cinzel,serif" font-size="${h * 0.42}" letter-spacing="4" fill="${col}">${text}</text>` : ''}</g>`;
}
function compassRose(cx, cy, r, col, aCls = '', bCls = '') {
  let tick = ''; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; tick += `<line x1="${n(cx + Math.cos(a) * r * 0.86)}" y1="${n(cy + Math.sin(a) * r * 0.86)}" x2="${n(cx + Math.cos(a) * (i % 4 ? r * 0.92 : r))}" y2="${n(cy + Math.sin(a) * (i % 4 ? r * 0.92 : r))}"/>`; }
  let pts = ''; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.42 : r * 0.78; pts += `${i ? 'L' : 'M'}${n(Math.cos(a) * rr)} ${n(Math.sin(a) * rr)} `; }
  const o = `style="transform-box:view-box;transform-origin:${cx}px ${cy}px"`;
  return `<g transform="translate(${cx} ${cy})" stroke="${col}" fill="none" opacity=".85"><g class="${bCls} pk-vo" ${o} stroke-width="4"><circle r="${r}" stroke-width="6"/><circle r="${r * 0.86}" stroke-width="2"/>${tick}</g><g class="${aCls} pk-vo" ${o}><path d="${pts}Z" fill="${A(col, 0.2)}" stroke-width="3"/><path d="M0 ${-r * 0.62} L${r * 0.13} 0 L0 ${r * 0.62} L${-r * 0.13} 0Z" fill="${col}"/></g><circle r="${r * 0.08}" fill="${col}"/><text x="0" y="${-r - 15}" text-anchor="middle" font-family="Cinzel,serif" font-size="${r * 0.26}" fill="${col}" stroke="none">N</text></g>`;
}
function openBook(cx, cy, w, col, clsA = '', clsB = '') {
  const h = w * 0.42;
  return `<g transform="translate(${cx} ${cy})" fill="${A(col, 0.12)}" stroke="${col}" stroke-width="5" stroke-linejoin="round"><g class="${clsA}" style="transform-origin:0 50%"><path d="M0 ${-h * 0.5} C${-w * 0.16} ${-h * 0.72} ${-w * 0.34} ${-h * 0.68} ${-w / 2} ${-h * 0.5} L${-w / 2} ${h * 0.55} C${-w * 0.34} ${h * 0.38} ${-w * 0.16} ${h * 0.4} 0 ${h * 0.62}Z"/><path d="M${-w * 0.42} ${-h * 0.3} H${-w * 0.08} M${-w * 0.42} ${-h * 0.1} H${-w * 0.08} M${-w * 0.42} ${h * 0.1} H${-w * 0.2}" fill="none" stroke-width="3" opacity=".55"/></g><g class="${clsB}" style="transform-origin:100% 50%"><path d="M0 ${-h * 0.5} C${w * 0.16} ${-h * 0.72} ${w * 0.34} ${-h * 0.68} ${w / 2} ${-h * 0.5} L${w / 2} ${h * 0.55} C${w * 0.34} ${h * 0.38} ${w * 0.16} ${h * 0.4} 0 ${h * 0.62}Z"/><path d="M${w * 0.42} ${-h * 0.3} H${w * 0.08} M${w * 0.42} ${-h * 0.1} H${w * 0.08} M${w * 0.42} ${h * 0.1} H${w * 0.2}" fill="none" stroke-width="3" opacity=".55"/></g><path d="M0 ${-h * 0.5} V${h * 0.62}" stroke-width="4"/></g>`;
}
function celticCross(cx, cy, s, col, ringCls = '', glowCls = '') {
  const o = `style="transform-box:view-box;transform-origin:${cx}px ${cy}px"`;
  return `<g transform="translate(${cx} ${cy}) scale(${s})" opacity=".9"><circle cx="0" cy="0" r="170" fill="none" stroke="${col}" stroke-width="30" opacity=".5"/><g class="${ringCls} pk-vo" ${o}><circle r="170" fill="none" stroke="${col}" stroke-width="12" stroke-dasharray="34 18"/><circle r="212" fill="none" stroke="${col}" stroke-width="3" opacity=".6"/></g><g class="${glowCls}"><rect x="-34" y="-280" width="68" height="560" rx="12" fill="${col}" opacity=".9"/><rect x="-210" y="-34" width="420" height="68" rx="12" fill="${col}" opacity=".9"/><circle r="44" fill="${H(col, '#000')}" opacity=".7"/><circle r="26" fill="${col}"/></g></g>`;
}
function doveSvg(cx, cy, s, col, wingCls = '', flip = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${s * flip} ${s})" fill="${col}" opacity=".9"><g class="${wingCls}" style="transform-origin:50% 80%"><path d="M-10 -8 C-60 -96 -150 -142 -225 -112 C-170 -88 -134 -56 -118 -16 C-150 -42 -182 -44 -210 -28 C-162 -20 -118 8 -84 42Z"/><path d="M10 -14 C50 -112 132 -160 206 -140 C158 -112 128 -76 116 -34 C146 -58 178 -58 204 -40 C158 -28 114 -2 82 32Z"/></g><path d="M-72 42 C-36 10 30 2 76 -20 C106 -34 124 -30 132 -10 C138 8 118 24 92 26 L144 34 L92 48 C64 74 14 84 -26 72 C-48 66 -64 56 -72 42Z"/><circle cx="126" cy="-10" r="25"/><path d="M148 -14 L176 -4 L148 6Z"/><circle cx="136" cy="-16" r="4" fill="#000"/><path d="M92 62 C120 86 146 94 176 92 M120 82 C134 96 148 106 166 112" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/><ellipse cx="154" cy="88" rx="14" ry="6" transform="rotate(-24 154 88)"/><ellipse cx="172" cy="102" rx="13" ry="6" transform="rotate(18 172 102)"/></g>`;
}
function gothic(v, p) {
  const g = p.accent, c = p.c3 || p.c2, gold = A(g, 0.14);
  const S = (inner) => svg(inner);
  switch (v) {
    case 0: // Illumined Name
      return soft(960, 520, 840, g, 0.14) + S(border(54, g, 0.55) + fourCorners(76, g, 0.65) +
        angel(1430, 300, 0.82, 1, g, '', '', 0.82) + angel(500, 760, 0.74, -1, g, '', '', 0.78) +
        `<path d="M480 210 H1440" stroke="${g}" stroke-width="2" opacity=".4"/><path d="M620 890 H1300" stroke="${g}" stroke-width="2" opacity=".4"/>` +
        scrollBanner(960, 160, 360, g, '', '') + star8(960, 150, 20, g, '', 0.85));
    case 1: // Royal Decree
      return soft(960, 520, 780, g, 0.14) + S(border(52, g, 0.55) + fourCorners(70, g, 0.55) + crown(960, 180, 0.95, g) +
        `<path d="M730 340 L960 280 L1190 340 V620 C1190 740 1080 810 960 850 C840 810 730 740 730 620Z" fill="${gold}" stroke="${g}" stroke-width="6"/><path d="M772 362 L960 312 L1148 362 V612 C1148 710 1056 766 960 800 C864 766 772 710 772 612Z" fill="none" stroke="${g}" stroke-width="2" opacity=".65"/>` +
        scrollBanner(960, 880, 520, g, '', '') + star8(350, 380, 16, g, '', 0.55) + star8(1570, 380, 16, g, '', 0.55) + star8(350, 760, 10, g, '', 0.45) + star8(1570, 760, 10, g, '', 0.45));
    case 2: // Ancient Path
      return S(border(56, c, 0.45) + `<path d="M120 960 H1800 M120 120 H1800" stroke="${g}" stroke-width="2" opacity=".4"/>` +
        compassRose(960, 280, 128, g, '', '') + `<g stroke="${g}" stroke-width="2" opacity=".3">${Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<line x1="${n(960 + Math.cos(a) * 190)}" y1="${n(280 + Math.sin(a) * 190)}" x2="${n(960 + Math.cos(a) * (i % 2 ? 330 : 470))}" y2="${n(280 + Math.sin(a) * (i % 2 ? 250 : 330))}"/>`; }).join('')}</g>` + fourCorners(78, c, 0.55) +
        `<path d="M830 910 H1090" stroke="${g}" stroke-width="4" opacity=".5"/><path d="M760 900 Q960 920 1160 900" fill="none" stroke="${c}" stroke-width="2" opacity=".45"/>`);
    case 3: // Gospel Book
      return soft(960, 640, 760, '#ffcf7a', 0.2) + S(border(52, g, 0.55) + fourCorners(72, g, 0.55) +
        `<g opacity=".65"><path d="M960 140 V360 M880 230 H1040" stroke="${g}" stroke-width="11" stroke-linecap="round"/><circle cx="960" cy="230" r="110" fill="none" stroke="${g}" stroke-width="2"/></g>` +
        openBook(960, 730, 720, g) + `<path d="M600 960 H1320" stroke="${g}" stroke-width="3" opacity=".5"/>` + star8(380, 300, 18, g, '', 0.55) + star8(1540, 300, 18, g, '', 0.55));
    case 4: // Heraldic Cross
      return soft(960, 540, 820, g, 0.14) + S(`<g opacity=".3">` + celticCross(960, 540, 1.28, g) + `</g>` + border(56, g, 0.5) +
        [[220, 180], [1700, 180], [220, 900], [1700, 900]].map(([x, y]) => `<g transform="translate(${x} ${y})" stroke="${g}" fill="none" stroke-width="4" opacity=".65"><path d="M0 -60 L60 0 L0 60 L-60 0Z"/><path d="M0 -30 L30 0 L0 30 L-30 0Z" fill="${gold}"/></g>`).join(''));
    case 5: // Dove & Olive
      return soft(960, 280, 760, '#dfe9ff', 0.24) + S(border(54, g, 0.5) + fourCorners(76, g, 0.6) +
        `<path d="M760 500 V390 C760 240 860 130 960 100 C1060 130 1160 240 1160 390 V500" fill="${A('#dfe9ff', 0.07)}" stroke="${g}" stroke-width="5"/><path d="M800 500 V395 C800 270 884 172 960 146 C1036 172 1120 270 1120 395 V500" fill="none" stroke="${g}" stroke-width="2" opacity=".7"/><circle cx="1120" cy="240" r="26" fill="none" stroke="${g}" stroke-width="3" opacity=".8"/><circle cx="800" cy="240" r="26" fill="none" stroke="${g}" stroke-width="3" opacity=".8"/>` +
        doveSvg(940, 330, 0.72, g) + `<path d="M560 600 C680 560 780 600 840 660 M1360 600 C1240 560 1140 600 1080 660" fill="none" stroke="${g}" stroke-width="3" opacity=".5"/>` + starsDots(14, g, 651, '', 30, 5));
    case 6: // Winged Gold (flutter)
      return soft(960, 520, 880, g, 0.18, 'mp-glow', 8) + S(border(54, g, 0.6) + fourCorners(74, g, 0.7) +
        angel(360, 350, 0.92, 1, g, 'mp-a', 'mp-b', 0.88) + angel(1560, 350, 0.92, -1, g, 'mp-a', 'mp-b', 0.88) +
        angel(520, 790, 0.56, -1, g, 'mp-a', 'mp-b', 0.7) + angel(1400, 790, 0.56, 1, g, 'mp-a', 'mp-b', 0.7) +
        star8(960, 180, 26, g, 'mp-glow', 0.9) + scrollBanner(960, 930, 420, g, '', '')) +
        dot(760, 300, 8, '#ffe6a8', 0.7, 'mp-c', 6, -1) + dot(1180, 420, 7, '#ffe6a8', 0.65, 'mp-c', 7, -4) + dot(880, 720, 9, '#fff0c8', 0.6, 'mp-c', 8, -2);
    case 7: // Crown Eternal (orbit)
      const orb = [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return `<g transform="translate(960 240)"><g class="mp-a pk-vo" style="transform-box:view-box;transform-origin:0 0;animation-duration:${16 + i}s"><circle cx="${n(Math.cos(a) * 340)}" cy="${n(Math.sin(a) * 210)}" r="${12 - i}" fill="${g}"/></g></g>`; }).join('');
      return soft(960, 300, 900, g, 0.26, 'mp-glow', 7) + S(border(52, g, 0.55) + fourCorners(72, g, 0.6) +
        `<ellipse cx="960" cy="240" rx="360" ry="230" fill="none" stroke="${g}" stroke-width="2" opacity=".45"/><ellipse cx="960" cy="240" rx="430" ry="280" fill="none" stroke="${g}" stroke-width="1.5" opacity=".28"/>` + crown(960, 250, 1.22, g, 'mp-glow', 0.95) +
        scrollBanner(960, 880, 480, g, '', '') + star8(340, 760, 18, g, 'mp-c', 0.65) + star8(1580, 760, 18, g, 'mp-c', 0.65)) + orb;
    case 8: // Compass of Ages (sway)
      return S(border(56, c, 0.45) + compassRose(960, 300, 150, g, 'mp-a', 'mp-b') + fourCorners(78, c, 0.55) +
        `<g stroke="${g}" stroke-width="2" opacity=".3">${Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return `<line x1="${n(960 + Math.cos(a) * 220)}" y1="${n(300 + Math.sin(a) * 220)}" x2="${n(960 + Math.cos(a) * (i % 2 ? 380 : 560))}" y2="${n(300 + Math.sin(a) * (i % 2 ? 320 : 420))}"/>`; }).join('')}</g>` +
        `<path d="M760 900 Q960 930 1160 900" fill="none" stroke="${c}" stroke-width="2.5" opacity=".5"/><path d="M840 920 H1080" stroke="${g}" stroke-width="4" opacity=".55"/>` + star8(960, 180, 16, g, 'mp-glow', 0.8));
    case 9: // Living Pages (rise)
      return soft(960, 640, 860, '#ffcf7a', 0.34, 'mp-glow', 7) + soft(960, 760, 600, '#ff8a3c', 0.26, 'mp-a', 9) + S(border(52, g, 0.55) + fourCorners(72, g, 0.55) +
        `<path d="M960 640 V340 M880 430 H1040" stroke="${g}" stroke-width="9" stroke-linecap="round" opacity=".45"/>` + openBook(960, 760, 740, g, 'mp-a', 'mp-b')) +
        dot(520, 560, 8, '#ffe2a8', 0.75, 'mp-c', 6, -1) + dot(1440, 520, 9, '#ffd48a', 0.7, 'mp-c', 7, -4) + dot(720, 360, 7, '#fff0c8', 0.65, 'mp-c', 8, -2) + dot(1220, 330, 8, '#ffe2a8', 0.6, 'mp-c', 6, -5) + dot(980, 250, 10, '#fff2cf', 0.6, 'mp-c', 7, -3);
    case 10: // Celtic Light (spin)
      return soft(960, 540, 900, '#6fe0b0', 0.22, 'mp-glow', 7) + S(border(52, g, 0.5) + fourCorners(74, g, 0.6) +
        celticCross(960, 540, 1.16, g, 'mp-a', 'mp-glow') +
        `<path d="M140 360 Q240 540 140 720 M1780 360 Q1680 540 1780 720" fill="none" stroke="${g}" stroke-width="16" opacity=".22"/><path d="M160 360 Q260 540 160 720 M1760 360 Q1660 540 1760 720" fill="none" stroke="${g}" stroke-width="4" stroke-dasharray="26 14" opacity=".55"/>`) + dot(480, 300, 8, '#d7ffe9', 0.7, 'mp-c', 7, -1) + dot(1440, 760, 9, '#d7ffe9', 0.65, 'mp-c', 8, -4);
    case 11: // Dove Descending (drift)
      return soft(960, 400, 1000, '#d6f5ff', 0.3, 'mp-glow', 9) + S(border(54, g, 0.45) +
        `<g stroke="${g}" stroke-width="2" opacity=".35">${Array.from({ length: 9 }, (_, i) => `<line x1="960" y1="420" x2="${n(960 + Math.cos((20 + i * 17.5) * Math.PI / 180) * 760)}" y2="${n(420 + Math.sin((20 + i * 17.5) * Math.PI / 180) * 560)}"/>`).join('')}</g>` +
        `<g class="mp-a">${doveSvg(960, 360, 1.18, g, 'mp-b')}</g>` +
        `<path d="M560 860 C720 790 960 890 1200 820 C1400 760 1600 800 1800 840" fill="none" stroke="${g}" stroke-width="3" opacity=".3"/><path d="M200 900 C480 830 760 910 1040 860" fill="none" stroke="${g}" stroke-width="2" opacity=".25"/>` + fourCorners(74, g, 0.5)) +
        starsDots(18, '#d6f5ff', 681, 'mp-c', 72, 5, 7);
    default: return '';
  }
}

// ================================================================== 8. Sky
const cloud = (x, y, w, h, color, op, cls = '', d = 14, dl = 0) =>
  `<i class="pk-cloud${cls ? ' ' + cls : ''}" style="left:${n((x / 1920) * 100)}%;top:${n((y / 1080) * 100)}%;width:${Math.round(w)}px;height:${Math.round(h)}px;background:radial-gradient(ellipse at 50% 50%,${A(color, op)} 0%,${A(color, op * 0.55)} 42%,transparent 72%);--d:${d}s;--dl:${dl}s"></i>`;
function ridge(baseY, amp, col, op, seed, jag = false, cls = '') {
  let d = `M0 1080 L0 ${n(baseY + amp * 0.4)} `;
  if (jag) {
    for (let i = 1; i <= 10; i++) { const x = i * 192, y = baseY - amp * (0.15 + rnd(i, seed) * 0.85); d += `L${x} ${n(y)} `; }
  } else {
    for (let i = 0; i < 10; i++) { const x1 = i * 192, x2 = x1 + 192, y1 = baseY - amp * (0.15 + rnd(i, seed) * 0.55), y2 = baseY - amp * (0.15 + rnd(i + 1, seed) * 0.55); d += `Q${x1 + 96} ${n(Math.min(y1, y2) - amp * 0.45)} ${x2} ${n(y2)} `; }
  }
  return `<path class="${cls}" d="${d}L1920 1080Z" fill="${col}" opacity="${op}"/>`;
}
const sunDisc = (x, y, r, col, op = 0.95, cls = '') => `<g class="${cls}"><circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="${A(col, 0.07)}"/><circle cx="${x}" cy="${y}" r="${r * 1.45}" fill="${A(col, 0.14)}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity="${op}"/></g>`;
const birds = (x, y, n, col, op = 0.6) => `<g fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" opacity="${op}">${Array.from({ length: n }, (_, i) => { const bx = x + i * 74 + rnd(i, 71) * 30, by = y - i * 26 + rnd(i, 72) * 34, s = 16 + rnd(i, 73) * 12; return `<path d="M${bx - s} ${by} Q${bx - s * 0.4} ${by - s * 0.7} ${bx} ${by} Q${bx + s * 0.4} ${by - s * 0.7} ${bx + s} ${by}"/>`; }).join('')}</g>`;
function skyArt(v, p) {
  const g = p.accent, hi = p.ink;
  const S = (inner) => svg(inner);
  switch (v) {
    case 0: // Evening Sky
      return `<i class="pk-wash" style="background:linear-gradient(180deg,${A('#0a2a6e', 0.35)} 0%,transparent 32%,${A('#6a8ae0', 0.2)} 56%,transparent 72%)"></i>` + soft(960, 890, 1200, '#ffd08a', 0.42) + starsDots(12, '#ffffff', 701, '', 32, 3) +
        S(`<rect y="790" width="1920" height="3" fill="${A('#ffe0b0', 0.25)}"/><rect y="820" width="1920" height="1.5" fill="${A('#ffe0b0', 0.14)}"/>`);
    case 1: // Golden Horizon
      return soft(1400, 590, 1000, '#ffd27a', 0.5) + S(sunDisc(1400, 590, 104, '#fff0c4', 0.96) +
        cloud(560, 420, 620, 110, '#ffe8c2', 0.3) + cloud(1380, 500, 720, 120, '#ffd9a8', 0.28) + cloud(980, 330, 520, 80, '#fff3d8', 0.2) +
        `<rect y="716" width="1920" height="364" fill="${A('#3a1a08', 0.34)}"/><rect y="716" width="1920" height="3" fill="${A('#fff0c4', 0.6)}"/>` + `<g fill="${A('#0a2a2e', 0.5)}">${ridge(770, 70, '#4a2a12', 0.55, 3)}${ridge(830, 50, '#1f1a12', 0.65, 5)}</g>` + birds(620, 350, 5, '#3a2410', 0.55));
    case 2: // Dawn Hills
      return soft(1380, 540, 900, '#ffd6a0', 0.42) + starsDots(10, '#fff2df', 721, '', 30, 3) + S(sunDisc(1380, 540, 86, '#fff0d0', 0.95) +
        ridge(700, 140, '#5a3a7a', 0.5, 2, true) + ridge(780, 120, '#3a2a5e', 0.65, 4, true) + ridge(880, 110, '#231a3e', 0.82, 6, false) + ridge(960, 80, '#15102a', 0.92, 8, false) + birds(760, 340, 4, '#4a2a5a', 0.5));
    case 3: // Starry Dusk
      return soft(960, 620, 1300, '#ffb36b', 0.24) + `<i class="pk-wash" style="background:linear-gradient(118deg,transparent 28%,${A('#c9d8ff', 0.14)} 42%,${A('#ffffff', 0.1)} 48%,transparent 62%)"></i>` + starsDots(52, '#ffffff', 731, '', 76, 4.6) + S(
        `<path d="M0 980 L160 900 L320 930 L520 850 L700 890 L900 820 L1120 870 L1320 790 L1540 850 L1760 780 L1920 820 V1080 H0Z" fill="#120c24" opacity=".92"/>` + star8(1500, 220, 18, '#ffffff', '', 0.8) + star8(420, 180, 12, '#ffffff', '', 0.6) + star8(980, 320, 11, '#dfe8ff', '', 0.55));
    case 4: // Cloud Sea
      return soft(1570, 190, 1000, '#fff2d8', 0.5) + S(`<circle cx="1570" cy="190" r="100" fill="#fff7e8" opacity=".85"/>` + cloud(330, 760, 760, 290, '#ffffff', 0.75) + cloud(980, 830, 900, 320, '#fff8ec', 0.8) + cloud(1600, 770, 720, 280, '#ffffff', 0.65) + cloud(760, 640, 520, 190, '#ffffff', 0.45) + cloud(1320, 610, 460, 170, '#fff8ec', 0.4) + cloud(340, 380, 440, 130, '#e8f4ff', 0.4) + cloud(1560, 420, 520, 150, '#fff3df', 0.35) + birds(820, 330, 5, '#3a5a7a', 0.5));
    case 5: // Desert Dawn
      return soft(600, 560, 950, '#ffd08a', 0.44) + starsDots(12, '#fff2e2', 741, '', 36, 3) + S(sunDisc(600, 570, 98, '#fff0cc', 0.95) +
        ridge(760, 130, '#7a2a4a', 0.55, 3, false) + ridge(840, 150, '#4a1838', 0.72, 5, false) + ridge(950, 130, '#260c20', 0.9, 7, false) + `<path d="M260 1080 C520 960 760 990 980 1030 C1260 980 1520 990 1920 1040" fill="none" stroke="${A('#ffb36b', 0.26)}" stroke-width="3"/>`);
    case 6: // Living Sunset (drift)
      return `<i class="pk-wash" style="background:linear-gradient(180deg,${A('#0a2a6e', 0.35)} 0%,transparent 32%,${A('#6a8ae0', 0.2)} 56%,transparent 72%)"></i>` + soft(960, 870, 1400, '#ffc078', 0.5, 'mp-glow', 9) + soft(760, 700, 900, '#ff8a9a', 0.26, 'mp-a', 12) + soft(1220, 640, 800, '#ffd08a', 0.22, 'mp-b', 14, -4) +
        cloud(520, 560, 760, 150, '#ffd9b0', 0.3, 'mp-a', 16, -2) + cloud(1400, 470, 820, 160, '#ffc0a0', 0.26, 'mp-b', 19, -6) + cloud(960, 360, 640, 110, '#ffe6c8', 0.2, 'mp-a', 21, -9) +
        starsDots(14, '#ffffff', 761, 'mp-c', 30, 3.4) + S(`<rect y="800" width="1920" height="3" fill="${A('#ffe0b0', 0.28)}"/>`);
    case 7: // Dawn Rising (rise)
      return soft(960, 690, 1300, '#ffb060', 0.48, 'mp-glow', 8) + S(Array.from({ length: 15 }, (_, i) => { const a = (-160 + i * 10) * Math.PI / 180; return `<line class="mp-b" x1="${n(960 + Math.cos(a) * 190)}" y1="${n(720 + Math.sin(a) * 190)}" x2="${n(960 + Math.cos(a) * (i % 2 ? 520 : 780))}" y2="${n(720 + Math.sin(a) * (i % 2 ? 430 : 620))}" stroke="${A('#ffd08a', 0.32)}" stroke-width="${i % 2 ? 3 : 6}" stroke-linecap="round"/>`; }).join('') +
        `<g class="mp-a">${sunDisc(960, 700, 118, '#fff0c8', 0.97)}</g>` + ridge(810, 90, '#3a1a3e', 0.7, 4, false) + ridge(890, 70, '#1a0c24', 0.88, 6, false) + birds(660, 430, 5, '#3a1a2e', 0.6)) +
        cloud(480, 500, 700, 130, '#ffc8b0', 0.26, 'mp-a', 16, -2) + cloud(1420, 580, 760, 140, '#ffb890', 0.24, 'mp-b', 19, -6);
    case 8: // Mountain Mist (drift)
      return soft(960, 680, 1300, '#ffb88a', 0.26, 'mp-glow', 8) + starsDots(34, '#ffffff', 781, 'mp-c', 58, 4.2) + S(
        ridge(600, 190, '#3e3466', 0.55, 2, true) + ridge(700, 210, '#2a2450', 0.68, 4, true) + ridge(800, 170, '#1a1838', 0.82, 6, true) + ridge(920, 130, '#0d0c22', 0.95, 8, false)) +
        cloud(420, 760, 920, 140, '#e8dcff', 0.26, 'mp-a', 14, -2) + cloud(1240, 840, 980, 150, '#ffe0d0', 0.22, 'mp-b', 17, -6) + cloud(960, 680, 760, 110, '#ffffff', 0.16, 'mp-a', 20, -9) + cloud(1500, 720, 560, 110, '#e8dcff', 0.18, 'mp-b', 16, -4) + star8(420, 220, 20, '#ffffff', '', 0.75) + star8(1560, 180, 14, '#ffffff', '', 0.65);
    case 9: // Galaxy Flow (flow)
      return `<i class="pk-wash" style="background:linear-gradient(124deg,transparent 16%,${A('#4a3a9a', 0.3)} 36%,${A('#8a6ad0', 0.26)} 50%,${A('#ff9a8a', 0.16)} 62%,transparent 80%)"></i>` + starsDots(64, '#ffffff', 791, 'mp-c', 88, 4.8, 7) + S(
        `<g class="mp-a" style="transform-origin:960px 540px"><path d="M180 880 C560 700 860 520 1180 380 C1420 270 1620 220 1800 200 C1600 300 1400 380 1180 500 C840 680 560 800 180 880Z" fill="${A('#b9a8ff', 0.13)}"/><path d="M300 940 C700 760 1000 580 1320 420 C1520 330 1700 280 1820 270 C1620 390 1400 490 1180 610 C840 790 600 880 300 940Z" fill="${A('#7f9cff', 0.11)}"/></g>` +
        `<g class="mp-b" style="transform-origin:960px 540px"><path d="M520 820 C820 640 1100 500 1420 360" fill="none" stroke="${A('#ffffff', 0.16)}" stroke-width="46" stroke-linecap="round"/><path d="M660 880 C940 740 1240 590 1600 480" fill="none" stroke="${A('#ffb0d0', 0.1)}" stroke-width="26" stroke-linecap="round"/></g>` +
        `<path d="M0 1010 L220 920 L420 960 L660 880 L880 940 L1120 870 L1380 930 L1620 860 L1920 900 V1080 H0Z" fill="#08071c" opacity=".95"/>` + star8(1480, 200, 18, '#ffffff', '', 0.8) + star8(360, 280, 14, '#d6e0ff', '', 0.65));
    case 10: // Cloud Drift (sweep)
      return soft(1600, 190, 1100, '#fff0cc', 0.5, 'mp-glow', 8) + S(`<circle cx="1600" cy="190" r="88" fill="#fff7e4" opacity=".8"/>` + birds(540, 360, 5, '#1f3a5a', 0.5)) +
        cloud(360, 480, 860, 240, '#ffffff', 0.55, 'mp-a', 22) + cloud(1380, 620, 960, 260, '#fff8ec', 0.6, 'mp-b', 26, -7) + cloud(880, 760, 980, 240, '#ffffff', 0.5, 'mp-a', 24, -4) + cloud(1660, 350, 560, 160, '#fff3df', 0.4, 'mp-b', 20, -9) + cloud(560, 760, 620, 170, '#eaf5ff', 0.4, 'mp-b', 21, -2) + cloud(960, 880, 1200, 200, '#ffffff', 0.55, 'mp-a', 28, -10);
    case 11: // Aurora Dusk (flow)
      const ribbon = (d, col, cls, w = 78, dly = 0) => `<path class="${cls}" d="${d}" fill="none" stroke="${A(col, 0.42)}" stroke-width="${w}" stroke-linecap="round" style="filter:blur(16px);--d:${16 + dly}s;--dl:-${dly * 2}s"/>`;
      return soft(960, 280, 1300, '#5fe0b0', 0.2, 'mp-glow', 10) + starsDots(48, '#ffffff', 811, 'mp-c', 72, 4.4, 7) + S(
        `<g class="mp-a pk-vo" style="transform-box:view-box;transform-origin:960px 400px">${ribbon('M120 520 C420 240 700 620 1040 300 C1340 40 1620 360 1840 160', '#4fe0b0', '', 86, 0)}${ribbon('M60 360 C420 120 680 480 1060 180 C1380 -40 1640 200 1860 40', '#5fb8ff', '', 52, 4)}${ribbon('M240 600 C520 360 800 700 1120 420 C1420 180 1660 480 1880 300', '#b07bff', '', 48, 8)}</g>` +
        ridge(840, 110, '#101a36', 0.85, 3, true) + ridge(930, 90, '#dee8f7', 0.92, 5, false) + ridge(1010, 50, '#9fb4d0', 0.55, 7, false)) +
        dot(760, 240, 8, '#b6ffe0', 0.65, 'mp-c', 7, -2) + dot(1240, 320, 7, '#c6e4ff', 0.6, 'mp-c', 8, -5);
    default: return '';
  }
}

// ------------------------------------------------------------------ Atelier (public-domain artworks)
// The files live beside this module in pack-assets/. The URL stays relative to this file, so the
// same path works in Electron (app://), the web server (/shared/) and the Node tests (file://).
const ASSET_BASE = new URL('./pack-assets/', import.meta.url).href;
export const ATELIER_BASE = ASSET_BASE;
export function atelier(v, p) {
  const file = /^[a-z0-9-]+\.jpg$/.test(p.asset || '') ? p.asset : '';
  if (!file) return `<i class="pk-wash" style="background:linear-gradient(160deg,${A(p.c2, 0.6)},${A(p.c1, 0.9)})"></i>`;
  const moving = v >= 8;
  const d = 25 + (v % 4) * 3;
  const side = p.layout === 'left' ? 'left' : p.layout === 'right' ? 'right' : '';
  const { lightText, col } = veilBase(H(p.ink, '#ffffff'), p.c1);
  // A quiet wash on the text side keeps lyrics and verses readable on the busiest paintings (for
  // example the gold folding screen). It uses the look's own base colour, so the art still shows.
  const sideWash = side ? `<i class="pk-art-side" style="background:linear-gradient(${side === 'left' ? 'to right' : 'to left'},${A(col, lightText ? 0.5 : 0.72)} 0%,${A(col, lightText ? 0.3 : 0.5)} 28%,${A(col, lightText ? 0.1 : 0.2)} 48%,transparent 64%)"></i>` : '';
  return `<div class="pk-art-frame${moving ? ' mp-a' : ''}" style="--d:${d}s"><img class="pk-art-img" src="${ASSET_BASE}${file}" alt="" draggable="false"></div>` +
    `<i class="pk-art-glow${moving ? ' mp-glow' : ''}" style="--d:${14 + (v % 3) * 2}s"></i>` +
    `<i class="pk-art-wash" style="background:radial-gradient(125% 95% at 50% 46%,transparent 48%,${A(p.c1, 0.44)} 100%)"></i>` + sideWash;
}

/** A soft veil behind the words of a Slide pack title, shaped by the title layout. Keeps small lines
 *  readable where the drawing is bright or busy, and leaves the rest of the artwork clear. */
export function packTitleVeil(theme) {
  const pk = theme?.pack;
  if (!pk) return '';
  const layout = ['center', 'lower', 'upper', 'left', 'right', 'frame', 'banner', 'split'].includes(pk.layout) ? pk.layout : 'center';
  const { lightText, col } = veilBase(H(theme.color, '#ffffff'), theme.bg?.color);
  const c = (a) => A(col, a);
  const sideDeep = lightText ? 0.78 : 0.86;
  const veils = {
    center: `radial-gradient(ellipse 72% 64% at 50% 50%,${c(0.52)} 0%,${c(0.34)} 46%,transparent 78%)`,
    lower: `linear-gradient(to top,${c(0.72)} 0%,${c(0.52)} 24%,${c(0.24)} 46%,transparent 64%)`,
    upper: `linear-gradient(to bottom,${c(0.72)} 0%,${c(0.52)} 24%,${c(0.24)} 46%,transparent 64%)`,
    left: `linear-gradient(to right,${c(sideDeep)} 0%,${c(sideDeep * 0.76)} 28%,${c(sideDeep * 0.38)} 48%,transparent 64%)`,
    right: `linear-gradient(to left,${c(sideDeep)} 0%,${c(sideDeep * 0.76)} 28%,${c(sideDeep * 0.38)} 48%,transparent 64%)`,
    frame: `radial-gradient(ellipse 76% 70% at 50% 50%,${c(0.5)} 0%,${c(0.36)} 52%,transparent 80%)`,
    banner: `radial-gradient(ellipse 66% 50% at 50% 50%,${c(0.3)} 0%,transparent 76%),linear-gradient(to bottom,${c(0.68)} 0%,${c(0.32)} 12%,transparent 30%,transparent 70%,${c(0.32)} 88%,${c(0.68)} 100%)`,
    split: `radial-gradient(ellipse 68% 60% at 50% 52%,${c(0.36)} 0%,transparent 74%),linear-gradient(135deg,${c(0.6)} 0%,transparent 28%,transparent 72%,${c(0.6)} 100%)`,
  };
  return `<div class="pk-title-veil" style="background:${veils[layout]}"></div>`;
}

// ------------------------------------------------------------------ dispatcher
export const PACK_ART = { curtain, emblem, halo, floral, brush, glow: glowArt, gothic, sky: skyArt, atelier };
const MOTION_OF = {
  curtain: { 6: 'fold', 7: 'sweep', 8: 'drift', 9: 'tide', 10: 'shimmer', 11: 'rise' },
  emblem: { 7: 'shimmer', 8: 'twinkle', 9: 'spin', 10: 'sweep', 11: 'orbit', 12: 'shimmer', 13: 'twinkle' },
  halo: { 6: 'ripple', 7: 'tide', 8: 'shimmer', 9: 'drift', 10: 'breathe', 11: 'spin' },
  floral: { 7: 'sway', 8: 'drift', 9: 'shimmer', 10: 'breathe', 11: 'sway', 12: 'sway', 13: 'rise' },
  brush: { 6: 'flow', 7: 'tide', 8: 'drift', 9: 'shimmer', 10: 'drift', 11: 'breathe' },
  glow: { 6: 'breathe', 7: 'rise', 8: 'spin', 9: 'rise', 10: 'flicker', 11: 'sweep' },
  gothic: { 6: 'flutter', 7: 'orbit', 8: 'sway', 9: 'rise', 10: 'spin', 11: 'drift' },
  sky: { 6: 'drift', 7: 'rise', 8: 'drift', 9: 'flow', 10: 'sweep', 11: 'flow' },
  atelier: { 8: 'drift', 9: 'tide', 10: 'sweep', 11: 'breathe', 12: 'flow', 13: 'tide', 14: 'breathe', 15: 'sway' },
};
export const packMotion = (art, v) => MOTION_OF[art]?.[v] || '';

/** The pack art layer for a background with bg.pack = { art, v }. Returns '' for other backgrounds. */
export function packArtHtml(bg, theme, still = false) {
  const pk = bg?.pack;
  const fn = pk && PACK_ART[pk.art];
  if (!fn) return '';
  const p = {
    c1: H(bg.color, '#0b1020'), c2: H(bg.color2, '#1d2b55'), c3: H(bg.color3, ''), accent: H(bg.motionColor, H(theme?.accent, '#ffcf6b')), ink: H(theme?.color, '#ffffff'), hi: H(theme?.color, '#ffffff'),
    asset: typeof pk.asset === 'string' ? pk.asset : '', layout: typeof pk.layout === 'string' ? pk.layout : '',
  };
  const made = fn(Math.max(0, Math.min(20, pk.v | 0)), p);
  const inner = typeof made === 'string' ? made : made.html;
  const motion = packMotion(pk.art, pk.v | 0);
  if (!motion) return `<div class="bg-pack pk-${pk.art}" data-art="${pk.art}">${inner}<i class="pk-grain"></i></div>`;
  const sp = (1 / Math.max(0.3, Math.min(3, +(bg.motionSpeed || 1)))).toFixed(2);
  const mi = Math.max(0.15, Math.min(1, +(bg.motionIntensity ?? 0.8)));
  return `<div class="bg-pack pk-${pk.art} pk-m" data-art="${pk.art}" data-m="${motion}" style="--pk-sp:${sp};--pk-mi:${mi}">${inner}<i class="pk-grain"></i></div>`;
}

/** Styles for the drawn slide pack. Added to FRAME_CSS so every output (projector, OBS, preview) has them. */
export const PACK_CSS = `
.bg-pack{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.bg-pack .pk-svg{position:absolute;inset:0;width:100%;height:100%}
.bg-pack svg *{transform-box:fill-box;transform-origin:center}
.bg-pack .pk-vo{transform-box:view-box!important}
.bg-pack .pk-sb{transform-origin:50% 100%!important}
.bg-pack .pk-st{transform-origin:50% 0%!important}
.pk-grain{position:absolute;inset:0;opacity:.15;mix-blend-mode:overlay;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E");background-size:160px 160px}
.bg-pack.pk-atelier .pk-grain{opacity:.19;mix-blend-mode:soft-light}
.bg-pack.pk-atelier .pk-art-frame{position:absolute;inset:-5%;overflow:hidden}
.bg-pack.pk-atelier .pk-art-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;filter:saturate(.96) contrast(.985)}
.bg-pack.pk-atelier .pk-art-glow{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 58% 58% at 72% 26%,rgba(255,246,224,.2),transparent 68%);mix-blend-mode:screen}
.bg-pack.pk-atelier .pk-art-wash,.bg-pack.pk-atelier .pk-art-side{position:absolute;inset:0;pointer-events:none}
.bg-pack.pk-atelier.pk-m .pk-art-frame{animation-duration:calc(var(--d,30s) * var(--pk-sp,1));animation-delay:var(--dl,0s);animation-iteration-count:infinite;animation-timing-function:ease-in-out;animation-direction:alternate;animation-fill-mode:both;will-change:transform}
.bg-pack.pk-atelier.pk-m[data-m=drift] .pk-art-frame{animation-name:pk-artPan}
.bg-pack.pk-atelier.pk-m[data-m=tide] .pk-art-frame{animation-name:pk-artTide}
.bg-pack.pk-atelier.pk-m[data-m=sweep] .pk-art-frame{animation-name:pk-artSweep}
.bg-pack.pk-atelier.pk-m[data-m=breathe] .pk-art-frame{animation-name:pk-artBreathe}
.bg-pack.pk-atelier.pk-m[data-m=flow] .pk-art-frame{animation-name:pk-artFlow}
.bg-pack.pk-atelier.pk-m[data-m=sway] .pk-art-frame{animation-name:pk-artSway}
@keyframes pk-artPan{0%{transform:scale(1.1) translate3d(-1.8%,-.8%,0)}100%{transform:scale(1.1) translate3d(1.8%,.8%,0)}}
@keyframes pk-artTide{0%{transform:scale(1.1) translate3d(1.6%,.6%,0)}100%{transform:scale(1.1) translate3d(-1.6%,-.6%,0)}}
@keyframes pk-artSweep{0%{transform:scale(1.11) translate3d(-2.2%,0,0)}100%{transform:scale(1.11) translate3d(2.2%,0,0)}}
@keyframes pk-artBreathe{0%{transform:scale(1.05)}100%{transform:scale(1.11)}}
@keyframes pk-artFlow{0%{transform:scale(1.08) translate3d(-1.8%,1.1%,0)}100%{transform:scale(1.12) translate3d(1.8%,-1.1%,0)}}
@keyframes pk-artSway{0%{transform:scale(1.1) rotate(-.45deg)}100%{transform:scale(1.1) rotate(.45deg)}}
.pk-soft,.pk-dot,.pk-cloud{position:absolute;border-radius:50%;pointer-events:none;translate:-50% -50%}
.pk-dot{background:radial-gradient(circle,var(--dc,#fff) 0%,transparent 72%)}
.pk-beam{position:absolute;pointer-events:none;rotate:var(--rot,0deg)}
.pk-band{position:absolute;border-radius:999px;pointer-events:none}
.pk-fan{position:absolute;pointer-events:none;border-radius:50%;translate:-50% -50%;background:repeating-conic-gradient(from 0deg at 50% 50%,transparent 0deg 7deg,var(--fc,rgba(255,255,255,.2)) 7deg 8.2deg,transparent 8.2deg 18deg);-webkit-mask-image:radial-gradient(circle,#000 0%,transparent 68%);mask-image:radial-gradient(circle,#000 0%,transparent 68%)}
.pk-wash,.pk-vignette{position:absolute;inset:0;pointer-events:none}
.bg-pack.pk-m .mp-a,.bg-pack.pk-m .mp-b,.bg-pack.pk-m .mp-c,.bg-pack.pk-m .mp-glow,.bg-pack.pk-m .mp-ray{animation-duration:calc(var(--d,8s) * var(--pk-sp,1));animation-delay:var(--dl,0s);animation-iteration-count:infinite;animation-timing-function:ease-in-out;animation-direction:alternate;animation-fill-mode:both;will-change:transform,opacity}
.bg-pack.pk-m[data-m=spin] .mp-a,.bg-pack.pk-m[data-m=spin] .mp-b,.bg-pack.pk-m[data-m=spin] .mp-ray,.bg-pack.pk-m[data-m=orbit] .mp-a,.bg-pack.pk-m[data-m=orbit] .mp-b,.bg-pack.pk-m[data-m=orbit] .mp-ray{animation-direction:normal;animation-timing-function:linear}
.bg-pack.pk-m .mp-a{animation-name:pk-flow}.bg-pack.pk-m .mp-b{animation-name:pk-driftX}.bg-pack.pk-m .mp-c{animation-name:pk-twinkle}.bg-pack.pk-m .mp-glow{animation-name:pk-glow}.bg-pack.pk-m .mp-ray{animation-name:pk-spin}
.bg-pack.pk-m[data-m=fold] .mp-a{animation-name:pk-fold}.bg-pack.pk-m[data-m=fold] .mp-b{animation-name:pk-breathe}.bg-pack.pk-m[data-m=fold] .mp-glow{animation-name:pk-glow}.bg-pack.pk-m[data-m=fold] .mp-ray{animation-name:pk-glow}
.bg-pack.pk-m[data-m=sweep] .mp-a{animation-name:pk-sweep}.bg-pack.pk-m[data-m=sweep] .mp-b{animation-name:pk-driftX}.bg-pack.pk-m[data-m=sweep] .mp-ray{animation-name:pk-spin}
.bg-pack.pk-m[data-m=drift] .mp-a{animation-name:pk-driftX}.bg-pack.pk-m[data-m=drift] .mp-b{animation-name:pk-driftY}.bg-pack.pk-m[data-m=drift] .mp-ray{animation-name:pk-spin}
.bg-pack.pk-m[data-m=tide] .mp-a{animation-name:pk-tide}.bg-pack.pk-m[data-m=tide] .mp-b{animation-name:pk-driftX}.bg-pack.pk-m[data-m=tide] .mp-glow{animation-name:pk-glow}.bg-pack.pk-m[data-m=tide] .mp-ray{animation-name:pk-glow}
.bg-pack.pk-m[data-m=shimmer] .mp-a{animation-name:pk-shimmer}.bg-pack.pk-m[data-m=shimmer] .mp-b{animation-name:pk-glow}.bg-pack.pk-m[data-m=shimmer] .mp-ray{animation-name:pk-spin}
.bg-pack.pk-m[data-m=rise] .mp-a{animation-name:pk-rise}.bg-pack.pk-m[data-m=rise] .mp-b{animation-name:pk-rise}.bg-pack.pk-m[data-m=rise] .mp-glow{animation-name:pk-glow}.bg-pack.pk-m[data-m=rise] .mp-ray{animation-name:pk-glow}
.bg-pack.pk-m[data-m=ripple] .mp-a{animation-name:pk-ripple}.bg-pack.pk-m[data-m=ripple] .mp-b{animation-name:pk-ripple}.bg-pack.pk-m[data-m=ripple] .mp-glow{animation-name:pk-glow}.bg-pack.pk-m[data-m=ripple] .mp-ray{animation-name:pk-glow}
.bg-pack.pk-m[data-m=spin] .mp-a{animation-name:pk-spin}.bg-pack.pk-m[data-m=spin] .mp-b{animation-name:pk-spinBack}.bg-pack.pk-m[data-m=spin] .mp-glow{animation-name:pk-glow}
.bg-pack.pk-m[data-m=orbit] .mp-a{animation-name:pk-orbit}.bg-pack.pk-m[data-m=orbit] .mp-b{animation-name:pk-spinBack}.bg-pack.pk-m[data-m=orbit] .mp-glow{animation-name:pk-glow}
.bg-pack.pk-m[data-m=breathe] .mp-a{animation-name:pk-breathe}.bg-pack.pk-m[data-m=breathe] .mp-b{animation-name:pk-breathe}.bg-pack.pk-m[data-m=breathe] .mp-ray{animation-name:pk-spin}
.bg-pack.pk-m[data-m=twinkle] .mp-a{animation-name:pk-twinkle}.bg-pack.pk-m[data-m=twinkle] .mp-b{animation-name:pk-glow}.bg-pack.pk-m[data-m=twinkle] .mp-c{animation-name:pk-shimmer}.bg-pack.pk-m[data-m=twinkle] .mp-ray{animation-name:pk-spin}
.bg-pack.pk-m[data-m=flutter] .mp-a,.bg-pack.pk-m[data-m=sway] .mp-a{animation-name:pk-sway}.bg-pack.pk-m[data-m=flutter] .mp-b,.bg-pack.pk-m[data-m=sway] .mp-b{animation-name:pk-swaySlow}.bg-pack.pk-m[data-m=flutter] .mp-glow,.bg-pack.pk-m[data-m=sway] .mp-glow{animation-name:pk-glow}.bg-pack.pk-m[data-m=flutter] .mp-ray,.bg-pack.pk-m[data-m=sway] .mp-ray{animation-name:pk-glow}
.bg-pack.pk-m[data-m=flicker] .mp-a{animation-name:pk-flicker}.bg-pack.pk-m[data-m=flicker] .mp-b{animation-name:pk-driftY}.bg-pack.pk-m[data-m=flicker] .mp-ray{animation-name:pk-glow}
.bg-pack.pk-m[data-m=flow] .mp-a{animation-name:pk-flow}.bg-pack.pk-m[data-m=flow] .mp-b{animation-name:pk-driftX}.bg-pack.pk-m[data-m=flow] .mp-ray{animation-name:pk-spin}
@keyframes pk-fold{0%{transform:translateX(-26px) skewX(-1.5deg)}100%{transform:translateX(26px) skewX(1.5deg)}}
@keyframes pk-sweep{0%{transform:translateX(-170px)}100%{transform:translateX(170px)}}
@keyframes pk-driftX{0%{transform:translateX(-32px)}100%{transform:translateX(32px)}}
@keyframes pk-driftY{0%{transform:translateY(-24px)}100%{transform:translateY(24px)}}
@keyframes pk-tide{0%{transform:translate(-36px,6px) scaleX(.97)}100%{transform:translate(36px,-6px) scaleX(1.03)}}
@keyframes pk-shimmer{0%{opacity:.45;transform:translateX(-10px)}100%{opacity:1;transform:translateX(10px)}}
@keyframes pk-glow{0%{opacity:.45;transform:scale(.94)}100%{opacity:1;transform:scale(1.08)}}
@keyframes pk-breathe{0%{transform:scale(.9)}100%{transform:scale(1.1)}}
@keyframes pk-twinkle{0%{opacity:.3;transform:scale(.75)}100%{opacity:1;transform:scale(1.15)}}
@keyframes pk-rise{0%{transform:translateY(44px);opacity:.35}100%{transform:translateY(-52px);opacity:1}}
@keyframes pk-ripple{0%{transform:scale(.78);opacity:.25}100%{transform:scale(1.16);opacity:.9}}
@keyframes pk-spin{to{transform:rotate(360deg)}}
@keyframes pk-spinBack{to{transform:rotate(-360deg)}}
@keyframes pk-orbit{to{transform:rotate(360deg)}}
@keyframes pk-flow{0%{transform:translate3d(-26px,-12px,0) scale(1.03) rotate(-1.5deg)}100%{transform:translate3d(26px,12px,0) scale(1.08) rotate(1.5deg)}}
@keyframes pk-sway{0%{transform:rotate(-3deg)}100%{transform:rotate(3deg)}}
@keyframes pk-swaySlow{0%{transform:rotate(-1.6deg)}100%{transform:rotate(1.6deg)}}
@keyframes pk-flicker{0%{opacity:.6;transform:scale(.94) rotate(-2deg)}50%{opacity:1;transform:scale(1.08) rotate(2deg)}100%{opacity:.72;transform:scale(.98)}}
@media (prefers-reduced-motion:reduce){.bg-pack.pk-m .mp-a,.bg-pack.pk-m .mp-b,.bg-pack.pk-m .mp-c,.bg-pack.pk-m .mp-glow,.bg-pack.pk-m .mp-ray{animation:none!important}}
`;
