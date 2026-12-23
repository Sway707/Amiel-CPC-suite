// Deepam Slide Pack: 116 ready slide looks for titles, lyrics and Bible verses — 58 still and 58 moving.
// Most looks are drawn by packart.js. The 16 Atelier looks use public-domain paintings and works on paper
// from The Met Open Access (see pack-assets/CREDITS.md). Every look can be changed (words, font, size,
// colour, motion speed, title layout) and Plain for lyrics in Design → Slide pack.
import { DEFAULT_THEME, DEFAULT_BG, fullTheme } from './render.js';
import { packMotion } from './packart.js';

export const PACK_FONTS = ['Cinzel', 'Playfair Display', 'Great Vibes', 'Lora', 'Montserrat', 'Poppins', 'Oswald', 'Inter'];
const SERIF = ['Playfair Display', 'Great Vibes', 'Lora', 'Cinzel', 'Georgia', 'Merriweather'];
const mlFont = (f) => (SERIF.includes(f) ? 'Noto Serif Malayalam' : 'Noto Sans Malayalam');

const ZONES = {
  center: { box: { x: 11, y: 14, w: 78, h: 72 }, align: 'center', valign: 'center', layout: 'center' },
  wide: { box: { x: 6, y: 10, w: 88, h: 80 }, align: 'center', valign: 'center', layout: 'center' },
  lower: { box: { x: 8, y: 42, w: 84, h: 48 }, align: 'center', valign: 'bottom', layout: 'lower' },
  upper: { box: { x: 8, y: 10, w: 84, h: 46 }, align: 'center', valign: 'top', layout: 'upper' },
  left: { box: { x: 6, y: 12, w: 56, h: 76 }, align: 'left', valign: 'center', layout: 'left' },
  right: { box: { x: 38, y: 12, w: 56, h: 76 }, align: 'right', valign: 'center', layout: 'right' },
  narrow: { box: { x: 20, y: 15, w: 60, h: 70 }, align: 'center', valign: 'center', layout: 'frame' },
};

/** Title layouts offered by the Slide pack studio, in menu order. */
export const PACK_LAYOUT_OPTIONS = [
  { id: 'center', label: 'Centre' },
  { id: 'lower', label: 'Lower third' },
  { id: 'upper', label: 'Upper third' },
  { id: 'left', label: 'Left side' },
  { id: 'right', label: 'Right side' },
  { id: 'frame', label: 'Inside the frame' },
  { id: 'banner', label: 'Top and bottom' },
  { id: 'split', label: 'Split corners' },
];
export const PACK_LAYOUTS = PACK_LAYOUT_OPTIONS.map((l) => l.id);
const LAYOUT_ZONE = { center: 'center', lower: 'lower', upper: 'upper', left: 'left', right: 'right', frame: 'narrow', banner: 'wide', split: 'center' };

export const PACK_TEXT_DEFAULT = {
  eyebrow: 'Your Church Name',
  title: 'Series Title',
  subtitle: 'Sub title',
  footer: 'Vision statement',
};

// v below the family's firstMotion value is a still look; v from firstMotion up is a moving look.
export const PACK_FAMILY_DEFS = [
  {
    family: 'Curtain', art: 'curtain', firstMotion: 6, items: [
      { name: 'Amber Veil', zone: 'lower', bg: ['#0f0703', '#3a1a06', '#6e3608'], accent: '#f6c36a', text: '#ffe9bd', font: 'Cinzel', upper: true, spacing: 6, size: 132 },
      { name: 'Crimson Drape', zone: 'left', bg: ['#1a0507', '#56101a', '#8e2028'], accent: '#ffb56b', text: '#ffe6c8', font: 'Playfair Display', upper: true, spacing: 3, size: 142 },
      { name: 'Sanctuary Olive', zone: 'lower', bg: ['#0a0c05', '#252410', '#4a4420'], accent: '#e8c878', text: '#f7ecd0', font: 'Cinzel', upper: true, spacing: 8, size: 138 },
      { name: 'Blue Velvet', zone: 'upper', bg: ['#050c1e', '#0e2248', '#1e3f7a'], accent: '#a9c7ff', text: '#eaf1ff', font: 'Montserrat', upper: true, spacing: 8, size: 128 },
      { name: 'Ivory Linen', zone: 'center', bg: ['#e8dbc2', '#f4ead6', '#d9c8ae'], accent: '#a07c42', text: '#3a2a14', font: 'Playfair Display', upper: true, spacing: 3, size: 136, shadow: false, angle: 170, vignette: 0.22 },
      { name: 'Lenten Veil', zone: 'center', bg: ['#150a24', '#2a1646', '#41245e'], accent: '#d6b8ff', text: '#f0e4ff', font: 'Cinzel', upper: true, spacing: 10, size: 130, angle: 180 },
      { name: 'Living Curtain', zone: 'lower', bg: ['#120805', '#421c08', '#7a3c0c'], accent: '#ffd08a', text: '#fff0d2', font: 'Cinzel', upper: true, spacing: 7, size: 132, angle: 180 },
      { name: 'Radiant Drape', zone: 'lower', bg: ['#04120e', '#0a2e24', '#14503e'], accent: '#f6e3a6', text: '#f4fff8', font: 'Playfair Display', upper: true, spacing: 4, size: 142, angle: 180 },
      { name: 'Crimson Flow', zone: 'left', bg: ['#1c0508', '#5a0e18', '#96242c'], accent: '#ffb07a', text: '#fff0e2', font: 'Lora', italic: true, spacing: 0, size: 152, lh: 1.12 },
      { name: 'Ocean Veil', zone: 'upper', bg: ['#03161d', '#083240', '#0e5266'], accent: '#8ee3ff', text: '#e6faff', font: 'Montserrat', upper: true, spacing: 10, size: 130 },
      { name: 'Gilded Fold', zone: 'lower', bg: ['#080604', '#171108', '#2e220c'], accent: '#e8c060', text: '#ffedbe', font: 'Cinzel', upper: true, spacing: 8, size: 136 },
      { name: 'Dawn Curtain', zone: 'center', bg: ['#4a2a3e', '#a05e70', '#d6948c'], accent: '#fff1dc', text: '#fff7ec', font: 'Great Vibes', weight: 400, upper: false, spacing: 0, size: 196, lh: 1.0, vignette: 0.3 },
    ],
  },
  {
    family: 'Emblem', art: 'emblem', firstMotion: 7, items: [
      { name: 'Verdant Arch', zone: 'center', bg: ['#102418', '#1a3524', '#102418'], accent: '#d9b45a', text: '#edda9e', font: 'Cinzel', upper: true, spacing: 5, size: 126, angle: 180, layout: 'center' },
      { name: 'Royal Crest', zone: 'center', bg: ['#070b1c', '#111a38', '#1a254a'], accent: '#e0b84a', text: '#f4e0a2', font: 'Cinzel', upper: true, spacing: 6, size: 130 },
      { name: 'Oriel Window', zone: 'center', bg: ['#1c0608', '#3e0e12', '#2a090c'], accent: '#d9a95a', text: '#f3dfb4', font: 'Cinzel', weight: 400, upper: true, spacing: 8, size: 124, layout: 'frame' },
      { name: 'Rose Window', zone: 'center', bg: ['#060a1e', '#101b40', '#18285a'], accent: '#c9b06a', text: '#eef2ff', font: 'Montserrat', upper: true, spacing: 8, size: 126 },
      { name: 'Cathedral Door', zone: 'center', bg: ['#160d06', '#33200e', '#4a3018'], accent: '#d6a55a', text: '#f6e4c0', font: 'Cinzel', upper: true, spacing: 6, size: 132 },
      { name: 'Episcopal Seal', zone: 'wide', bg: ['#0b1a10', '#16301e', '#0f2214'], accent: '#e2c070', text: '#f2e6c2', font: 'Playfair Display', upper: true, spacing: 3, size: 142, layout: 'banner' },
      { name: 'Sunburst Crest', zone: 'center', bg: ['#110820', '#24103e', '#341a58'], accent: '#f0c860', text: '#fff0c8', font: 'Cinzel', upper: true, spacing: 6, size: 130 },
      { name: 'Moving Arch', zone: 'lower', bg: ['#0a1f19', '#12362a', '#0e2a20'], accent: '#e8c66a', text: '#fff0c4', font: 'Cinzel', upper: true, spacing: 6, size: 136 },
      { name: 'Crown of Light', zone: 'lower', bg: ['#080b1a', '#141b38', '#1e2850'], accent: '#f2cf6a', text: '#fff4d2', font: 'Cinzel', upper: true, spacing: 8, size: 140 },
      { name: 'Gothic Rose Live', zone: 'center', bg: ['#1e060c', '#3e0e1c', '#2a0812'], accent: '#f0b86a', text: '#fbead0', font: 'Cinzel', upper: true, spacing: 6, size: 126 },
      { name: 'Open Gates', zone: 'lower', bg: ['#180d05', '#3a210e', '#573418'], accent: '#f0cd86', text: '#fff3d8', font: 'Cinzel', upper: true, spacing: 5, size: 140, tint: '#000000', tintOp: 0.12 },
      { name: 'Orbit Seal', zone: 'center', bg: ['#061c1c', '#0c3634', '#124e4a'], accent: '#e8cc7a', text: '#f0fbf4', font: 'Playfair Display', upper: true, spacing: 4, size: 132 },
      { name: 'Glory Crest', zone: 'center', bg: ['#08070a', '#1a140e', '#2a2012'], accent: '#e6bc58', text: '#ffefc0', font: 'Cinzel', upper: true, spacing: 7, size: 130 },
      { name: 'Starlit Niche', zone: 'center', bg: ['#060b1e', '#0e1a3e', '#17285a'], accent: '#c6d8ff', text: '#eef3ff', font: 'Cinzel', weight: 400, upper: true, spacing: 9, size: 124, layout: 'frame' },
    ],
  },
  {
    family: 'Halo', art: 'halo', firstMotion: 6, items: [
      { name: 'Still Waters', zone: 'center', bg: ['#1c1c1c', '#0e0e0e', '#050505'], accent: '#e6e6e6', text: '#f7f7f7', font: 'Inter', upper: true, spacing: 10, size: 128, angle: 180 },
      { name: 'Mercy Rings', zone: 'right', bg: ['#170d06', '#3a2210', '#5a3a1c'], accent: '#e8b06a', text: '#fff0d8', font: 'Playfair Display', size: 144, spacing: 1 },
      { name: 'Tunnel of Light', zone: 'center', bg: ['#030914', '#071a38', '#0e3466'], accent: '#8fb6ff', text: '#eaf4ff', font: 'Montserrat', upper: true, spacing: 12, size: 124 },
      { name: 'Sand Ripples', zone: 'left', bg: ['#d8c19b', '#e8d4b0', '#c9a875'], accent: '#6b4a22', text: '#2a1a0c', font: 'Cinzel', upper: true, spacing: 8, size: 130, shadow: false, vignette: 0.25, angle: 135 },
      { name: 'Vinyl Halo', zone: 'center', bg: ['#111111', '#0a0a0a', '#161616'], accent: '#f2b544', text: '#f4f4f4', font: 'Oswald', weight: 700, upper: true, spacing: 10, size: 132 },
      { name: 'Moon Halo', zone: 'center', bg: ['#03050c', '#0a1228', '#142044'], accent: '#dbe7ff', text: '#eef4ff', font: 'Lora', weight: 400, italic: true, size: 142, spacing: 0 },
      { name: 'Ripple Pool', zone: 'center', bg: ['#04101c', '#0a2238', '#103454'], accent: '#a9c7ff', text: '#eef5ff', font: 'Inter', upper: true, spacing: 12, size: 124 },
      { name: 'Living Target', zone: 'right', bg: ['#031414', '#072c2c', '#0c4444'], accent: '#6ff0e0', text: '#eafffb', font: 'Poppins', upper: true, spacing: 8, size: 130 },
      { name: 'Golden Echo', zone: 'left', bg: ['#180e04', '#3e2408', '#6a4212'], accent: '#ffd98a', text: '#fff2cf', font: 'Playfair Display', size: 146, spacing: 1 },
      { name: 'Deep Current', zone: 'center', bg: ['#030714', '#081634', '#102a5c'], accent: '#7ea4ff', text: '#eaf2ff', font: 'Montserrat', upper: true, spacing: 10, size: 126 },
      { name: 'Rose Aperture', zone: 'center', bg: ['#20060d', '#46101e', '#6a1a2e'], accent: '#ff9bac', text: '#ffe3e8', font: 'Great Vibes', weight: 400, spacing: 0, size: 200, lh: 1.0 },
      { name: 'Sun Rings', zone: 'center', bg: ['#160802', '#361206', '#5a2208'], accent: '#ffb347', text: '#fff0cc', font: 'Oswald', weight: 700, upper: true, spacing: 12, size: 130 },
    ],
  },
  {
    family: 'Floral', art: 'floral', firstMotion: 7, items: [
      { name: 'Vineyard', zone: 'center', bg: ['#2a0910', '#4a0e1a', '#5e1422'], accent: '#d9a877', text: '#f5e3c8', font: 'Cinzel', upper: true, spacing: 6, size: 126, vignette: 0.5 },
      { name: 'Olive Branch', zone: 'center', bg: ['#0e140c', '#1c2818', '#2a3822'], accent: '#a9b88a', text: '#eef2e0', font: 'Lora', spacing: 1, size: 140, layout: 'center' },
      { name: 'Lily Border', zone: 'center', bg: ['#080807', '#14130f', '#1c1a14'], accent: '#d8b46a', text: '#f5e9ce', font: 'Playfair Display', upper: true, spacing: 4, size: 132, layout: 'center' },
      { name: 'Rose Garden', zone: 'center', bg: ['#d9a2a2', '#e8bcb4', '#f0cfc4'], accent: '#7a3a4a', text: '#351a22', font: 'Great Vibes', weight: 400, spacing: 0, size: 196, lh: 1.0, shadow: false, angle: 150, vignette: 0.2 },
      { name: 'Palm Sunday', zone: 'center', bg: ['#0a1f1a', '#1c3a28', '#2e5234'], accent: '#f1d27a', text: '#fff6dc', font: 'Montserrat', upper: true, spacing: 8, size: 130 },
      { name: 'Wheat & Harvest', zone: 'center', bg: ['#1e1005', '#3c240a', '#5a3810'], accent: '#f3c84a', text: '#fff1c8', font: 'Cinzel', upper: true, spacing: 5, size: 132 },
      { name: 'Fern Cathedral', zone: 'center', bg: ['#06140d', '#0e2a1c', '#16402a'], accent: '#9fd8a8', text: '#e8f5e4', font: 'Lora', italic: true, spacing: 0, size: 146, layout: 'frame' },
      { name: 'Swaying Vines', zone: 'center', bg: ['#260810', '#48101c', '#34101c'], accent: '#d9a877', text: '#f6e6d0', font: 'Playfair Display', spacing: 2, size: 138 },
      { name: 'Olive Wind', zone: 'center', bg: ['#12180f', '#24301c', '#303e24'], accent: '#b7c48e', text: '#f2f0e2', font: 'Lora', spacing: 1, size: 142, layout: 'center' },
      { name: 'Lily Breeze', zone: 'center', bg: ['#090908', '#17150f', '#201c12'], accent: '#e0c07a', text: '#f7ecd4', font: 'Cinzel', weight: 400, upper: true, spacing: 8, size: 126 },
      { name: 'Blooming Roses', zone: 'center', bg: ['#3a0e1a', '#5e1828', '#7a2434'], accent: '#ffc2c8', text: '#fff0ef', font: 'Great Vibes', weight: 400, spacing: 0, size: 198, lh: 1.0 },
      { name: 'Palm Wave', zone: 'upper', bg: ['#2a1030', '#8a3a2a', '#d9783a'], accent: '#ffb36b', text: '#fff3da', font: 'Oswald', weight: 600, upper: true, spacing: 8, size: 142 },
      { name: 'Wheat Field', zone: 'upper', bg: ['#241505', '#4a2c0a', '#7a4a12'], accent: '#f0c04a', text: '#fff3cc', font: 'Playfair Display', spacing: 1, size: 146 },
      { name: 'Climbing Ivy', zone: 'center', bg: ['#04140d', '#0a2a1c', '#123e2a'], accent: '#8ee6b8', text: '#eafff3', font: 'Montserrat', upper: true, spacing: 7, size: 128 },
    ],
  },
  {
    family: 'Brush', art: 'brush', firstMotion: 6, items: [
      { name: 'Cobalt Sky', zone: 'center', bg: ['#06142e', '#0c2852', '#12386e'], accent: '#bfe2ff', text: '#ffffff', font: 'Montserrat', upper: true, spacing: 10, size: 130, tint: '#041022', tintOp: 0.22, vignette: 0.45 },
      { name: 'Sea Foam', zone: 'center', bg: ['#041816', '#082a28', '#0c3a36'], accent: '#8ff0dc', text: '#f0fffb', font: 'Poppins', upper: true, spacing: 8, size: 132, tint: '#031614', tintOp: 0.24, vignette: 0.45 },
      { name: 'Ember Stroke', zone: 'left', bg: ['#160604', '#2a0a06', '#3a0e08'], accent: '#ffb04a', text: '#fff0d8', font: 'Oswald', weight: 700, upper: true, spacing: 12, size: 138, tint: '#100302', tintOp: 0.22 },
      { name: 'Golden Field', zone: 'center', bg: ['#2a1c04', '#3e2a06', '#523a08'], accent: '#ffe27a', text: '#fff8e6', font: 'Playfair Display', upper: true, spacing: 5, size: 136, tint: '#1a1002', tintOp: 0.22 },
      { name: 'Violet Storm', zone: 'center', bg: ['#130a28', '#1e1040', '#2a1654'], accent: '#d0a6ff', text: '#f4e8ff', font: 'Great Vibes', weight: 400, spacing: 0, size: 200, lh: 1.0, tint: '#0e0720', tintOp: 0.24 },
      { name: 'Rose Water', zone: 'center', bg: ['#3a1824', '#562634', '#6a3444'], accent: '#ffd0d6', text: '#fff4f2', font: 'Playfair Display', spacing: 1, size: 142, tint: '#2a1018', tintOp: 0.2 },
      { name: 'Living Canvas', zone: 'center', bg: ['#071834', '#0d2c5c', '#143e7a'], accent: '#d6ecff', text: '#ffffff', font: 'Montserrat', upper: true, spacing: 10, size: 130, tint: '#041022', tintOp: 0.24, vignette: 0.45 },
      { name: 'Tidal Brush', zone: 'upper', bg: ['#051c1a', '#0a302e', '#0e423e'], accent: '#8ff0dc', text: '#f0fffb', font: 'Poppins', upper: true, spacing: 8, size: 136, tint: '#031614', tintOp: 0.24, vignette: 0.45 },
      { name: 'Fire Sweep', zone: 'left', bg: ['#1a0705', '#32100a', '#48180c'], accent: '#ffb04a', text: '#fff3da', font: 'Oswald', weight: 700, upper: true, spacing: 12, size: 138, tint: '#120402', tintOp: 0.22 },
      { name: 'Gold Harvest', zone: 'center', bg: ['#2a1c04', '#3e2a06', '#523a08'], accent: '#ffe27a', text: '#fff8e0', font: 'Cinzel', upper: true, spacing: 6, size: 132, tint: '#1a1002', tintOp: 0.24 },
      { name: 'Violet Dream', zone: 'center', bg: ['#150b2c', '#221246', '#2e1a5a'], accent: '#c9a6ff', text: '#f2e9ff', font: 'Lora', italic: true, spacing: 0, size: 148, tint: '#0e0720', tintOp: 0.26 },
      { name: 'Petal Wash', zone: 'center', bg: ['#3a1a26', '#5a2c3a', '#723a4a'], accent: '#ffd6da', text: '#fff1f0', font: 'Great Vibes', weight: 400, spacing: 0, size: 200, lh: 1.0, tint: '#2a1018', tintOp: 0.22 },
    ],
  },
  {
    family: 'Glow', art: 'glow', firstMotion: 6, items: [
      { name: 'Ember Bloom', zone: 'center', bg: ['#120704', '#2e1006', '#4a1a08'], accent: '#ffb35a', text: '#fff3da', font: 'Cinzel', upper: true, spacing: 8, size: 130, angle: 180 },
      { name: 'Golden Bokeh', zone: 'center', bg: ['#0e0804', '#1e1208', '#2e1c0c'], accent: '#ffcf7a', text: '#fff0cc', font: 'Playfair Display', spacing: 1, size: 144, layout: 'center' },
      { name: 'Sunflare', zone: 'left', bg: ['#160b05', '#32180a', '#4a2410'], accent: '#ffd89a', text: '#fff7e8', font: 'Montserrat', upper: true, spacing: 10, size: 128 },
      { name: 'Sacred Heart', zone: 'center', bg: ['#1c0508', '#3e0c14', '#5a1420'], accent: '#ffb36b', text: '#ffe6c8', font: 'Lora', italic: true, spacing: 0, size: 150 },
      { name: 'Candle Vigil', zone: 'upper', bg: ['#0a0604', '#160d08', '#22140c'], accent: '#ffb35a', text: '#f6e3c4', font: 'Cinzel', upper: true, spacing: 7, size: 132 },
      { name: 'Lightfall', zone: 'right', bg: ['#030914', '#07162e', '#0c2448'], accent: '#9fc6ff', text: '#eaf3ff', font: 'Oswald', weight: 600, upper: true, spacing: 8, size: 132 },
      { name: 'Breathing Ember', zone: 'center', bg: ['#140805', '#321206', '#501c08'], accent: '#ffb35a', text: '#fff3da', font: 'Cinzel', upper: true, spacing: 8, size: 130 },
      { name: 'Golden Dust', zone: 'center', bg: ['#0e0804', '#1e1208', '#2e1c0c'], accent: '#ffcf7a', text: '#fff2cf', font: 'Playfair Display', spacing: 1, size: 144, layout: 'center' },
      { name: 'Radiant Beams', zone: 'lower', bg: ['#120c08', '#261a10', '#3a2818'], accent: '#ffe3a8', text: '#fff7e6', font: 'Montserrat', upper: true, spacing: 12, size: 140, layout: 'banner' },
      { name: 'Pentecost Spark', zone: 'upper', bg: ['#160504', '#340c08', '#52140a'], accent: '#ffb347', text: '#fff0d0', font: 'Oswald', weight: 700, upper: true, spacing: 10, size: 138 },
      { name: 'Candle Dance', zone: 'upper', bg: ['#0a0604', '#170e08', '#24160c'], accent: '#ffb35a', text: '#f6e3c4', font: 'Cinzel', upper: true, spacing: 7, size: 132 },
      { name: 'Blue Hour Fall', zone: 'left', bg: ['#040b1a', '#0a1c3a', '#122c58'], accent: '#9fc2ff', text: '#eaf3ff', font: 'Poppins', weight: 600, upper: true, spacing: 8, size: 132 },
    ],
  },
  {
    family: 'Gothic', art: 'gothic', firstMotion: 6, items: [
      { name: 'Illumined Name', zone: 'center', bg: ['#1c1206', '#33220c', '#463014'], accent: '#d9a84a', text: '#e8c98a', font: 'Cinzel', upper: true, spacing: 2, size: 150, layout: 'split', vignette: 0.55, angle: 145 },
      { name: 'Royal Decree', zone: 'center', bg: ['#090806', '#17130c', '#251c10'], accent: '#e0b050', text: '#f0d48a', font: 'Cinzel', upper: true, spacing: 6, size: 130 },
      { name: 'Ancient Path', zone: 'lower', bg: ['#c8ad80', '#dcc59a', '#e8d4ac'], accent: '#8a6028', text: '#33200f', font: 'Playfair Display', upper: true, spacing: 2, size: 140, shadow: false, angle: 160, vignette: 0.25, layout: 'center' },
      { name: 'Gospel Book', zone: 'upper', bg: ['#1a0508', '#360c12', '#4e141c'], accent: '#e0b87a', text: '#f3e2c2', font: 'Playfair Display', upper: true, spacing: 3, size: 136 },
      { name: 'Heraldic Cross', zone: 'center', bg: ['#0b0f0d', '#18241e', '#22322a'], accent: '#c9a86a', text: '#f2ead8', font: 'Cinzel', upper: true, spacing: 6, size: 130 },
      { name: 'Dove & Olive', zone: 'lower', bg: ['#0e1a22', '#1a2e3a', '#243e4c'], accent: '#cbd8dc', text: '#eef2f0', font: 'Lora', upper: true, spacing: 2, size: 138 },
      { name: 'Winged Gold', zone: 'center', bg: ['#1e1306', '#37240c', '#4c3214'], accent: '#d9a84a', text: '#f3d99c', font: 'Cinzel', upper: true, spacing: 3, size: 144, layout: 'center', vignette: 0.55 },
      { name: 'Crown Eternal', zone: 'lower', bg: ['#080706', '#16120b', '#241c10'], accent: '#e0b050', text: '#f5de9c', font: 'Cinzel', upper: true, spacing: 8, size: 140 },
      { name: 'Compass of Ages', zone: 'lower', bg: ['#c2a678', '#d8bf92', '#e4cfa6'], accent: '#8a6028', text: '#3a2614', font: 'Lora', upper: true, spacing: 3, size: 136, shadow: false, angle: 160, vignette: 0.24 },
      { name: 'Living Pages', zone: 'upper', bg: ['#1c0609', '#3a0e14', '#52181e'], accent: '#e0b87a', text: '#f6e6c8', font: 'Playfair Display', upper: true, spacing: 2, size: 136 },
      { name: 'Celtic Light', zone: 'center', bg: ['#07100d', '#0f221c', '#16322a'], accent: '#c9a86a', text: '#dff5e6', font: 'Cinzel', upper: true, spacing: 7, size: 128 },
      { name: 'Dove Descending', zone: 'lower', bg: ['#06161a', '#0c2c32', '#123e44'], accent: '#d6e6e0', text: '#f4f1e4', font: 'Lora', upper: true, spacing: 3, size: 138 },
    ],
  },
  {
    family: 'Sky', art: 'sky', firstMotion: 6, items: [
      { name: 'Evening Sky', zone: 'center', bg: ['#0a2a6e', '#c86a92', '#ffb36b'], accent: '#ffe0b0', text: '#fff6e8', font: 'Montserrat', upper: true, spacing: 10, size: 130, angle: 180, vignette: 0.22 },
      { name: 'Golden Horizon', zone: 'lower', bg: ['#0f4d5a', '#e8b070', '#f08a2a'], accent: '#fff0c4', text: '#fff6dc', font: 'Cinzel', upper: true, spacing: 6, size: 142, angle: 180, vignette: 0.3 },
      { name: 'Dawn Hills', zone: 'left', bg: ['#3a2f6a', '#c97a9a', '#ffc58a'], accent: '#ffd6a0', text: '#fff0e2', font: 'Playfair Display', spacing: 1, size: 140, angle: 180, vignette: 0.3 },
      { name: 'Starry Dusk', zone: 'center', bg: ['#070b2a', '#4a2a5e', '#d06a3a'], accent: '#ffcf9a', text: '#f2f5ff', font: 'Cinzel', weight: 400, upper: true, spacing: 10, size: 128, angle: 180, vignette: 0.35 },
      { name: 'Cloud Sea', zone: 'upper', bg: ['#7db8e8', '#cfe6f7', '#ffe8c8'], accent: '#3a6a8a', text: '#1f3550', font: 'Great Vibes', weight: 400, spacing: 0, size: 196, lh: 1.0, shadow: false, angle: 180, vignette: 0.16 },
      { name: 'Desert Dawn', zone: 'upper', bg: ['#3a124a', '#b34a5e', '#f2a25a'], accent: '#fff0cc', text: '#fff0dc', font: 'Cinzel', weight: 400, upper: true, spacing: 8, size: 134, angle: 180, vignette: 0.28 },
      { name: 'Living Sunset', zone: 'center', bg: ['#0c2f78', '#c05a8a', '#ffb060'], accent: '#ffd9a8', text: '#fff6e8', font: 'Montserrat', upper: true, spacing: 10, size: 130, angle: 180, vignette: 0.22 },
      { name: 'Dawn Rising', zone: 'upper', bg: ['#0b1e56', '#7a3a7a', '#ff9a4a'], accent: '#ffe0b0', text: '#fff3e0', font: 'Playfair Display', spacing: 1, size: 142, angle: 180, vignette: 0.28 },
      { name: 'Mountain Mist', zone: 'center', bg: ['#16264a', '#6a5a8a', '#e8a07a'], accent: '#e8a07a', text: '#f4efff', font: 'Lora', italic: true, spacing: 0, size: 146, angle: 180, vignette: 0.3 },
      { name: 'Galaxy Flow', zone: 'center', bg: ['#05061a', '#1a1450', '#5a2a7a'], accent: '#b9a8ff', text: '#f2f0ff', font: 'Montserrat', upper: true, spacing: 12, size: 132, angle: 180, vignette: 0.32, layout: 'banner' },
      { name: 'Cloud Drift', zone: 'upper', bg: ['#2a6ab0', '#9ac8e8', '#ffd9a8'], accent: '#ffd9a8', text: '#fffaf0', font: 'Poppins', upper: true, spacing: 8, size: 132, angle: 180, vignette: 0.24, layout: 'banner' },
      { name: 'Aurora Dusk', zone: 'upper', bg: ['#050a24', '#0e2a4a', '#2a1a4a'], accent: '#7fe8c0', text: '#eaf6ff', font: 'Cinzel', weight: 400, upper: true, spacing: 9, size: 130, angle: 180, vignette: 0.32, layout: 'banner' },
    ],
  },
  {
    // 16 public-domain artworks from The Met Open Access, each graded once at build time so the art keeps
    // its paper, brush marks and quiet light. Every look leaves one side calm for the words.
    family: 'Atelier', art: 'atelier', firstMotion: 8,
    items: [
      { name: 'Matterhorn Dawn', asset: 'matterhorn-dawn.jpg', zone: 'right', bg: ['#2a1620', '#4a2836', '#1a0e14'], accent: '#ffc09a', text: '#fff2e6', font: 'Playfair Display', weight: 500, spacing: 0, size: 144, vignette: 0.34 },
      { name: 'Twilight Sound', asset: 'twilight-sound.jpg', zone: 'right', bg: ['#1a1117', '#2e1c20', '#0e0b10'], accent: '#ffbe88', text: '#fff0df', font: 'Lora', weight: 500, italic: true, spacing: 0, size: 148, vignette: 0.3 },
      { name: 'Amber Tide', asset: 'amber-tide.jpg', zone: 'left', bg: ['#1c1307', '#3a260e', '#0c0803'], accent: '#ffd08a', text: '#fff5de', font: 'Cinzel', weight: 600, upper: true, spacing: 8, size: 134, vignette: 0.32 },
      { name: 'Lilac Shore', asset: 'lilac-shore.jpg', zone: 'left', bg: ['#b6b2c4', '#d6d2dc', '#8a86a2'], accent: '#5e4d7a', text: '#2d2338', font: 'Playfair Display', weight: 500, italic: true, spacing: 0, size: 144, shadow: false, vignette: 0.22 },
      { name: 'Rose Horizon', asset: 'rose-horizon.jpg', zone: 'right', bg: ['#c9ad9c', '#e2c9b3', '#8a6a64'], accent: '#6b3f3d', text: '#3a2024', font: 'Lora', weight: 500, spacing: 0, size: 146, shadow: false, vignette: 0.2 },
      { name: 'Golden Pastorale', asset: 'golden-pastorale.jpg', zone: 'left', bg: ['#17130b', '#2a2416', '#0b0905'], accent: '#f0cc88', text: '#fff2d6', font: 'Cinzel', weight: 600, upper: true, spacing: 5, size: 132, vignette: 0.34 },
      { name: 'Silver Grove', asset: 'silver-grove.jpg', zone: 'right', bg: ['#14161a', '#262a30', '#0a0b0e'], accent: '#cdd6e0', text: '#eef2f5', font: 'Lora', weight: 500, italic: true, spacing: 0, size: 146, vignette: 0.3 },
      { name: 'Botanical Study', asset: 'botanical-study.jpg', zone: 'left', bg: ['#baa388', '#c8b297', '#988064'], accent: '#5b2130', text: '#42202b', font: 'Playfair Display', weight: 500, spacing: 0, size: 144, shadow: false, vignette: 0.16 },
      { name: 'Evening Clouds', asset: 'evening-clouds.jpg', zone: 'left', bg: ['#1a2233', '#343e50', '#0c1018'], accent: '#f2d0ac', text: '#fff4e3', font: 'Lora', weight: 500, spacing: 0, size: 146, vignette: 0.32 },
      { name: 'Clouds in Oil', asset: 'clouds-in-oil.jpg', zone: 'left', bg: ['#332a32', '#57484a', '#161114'], accent: '#f6d4b4', text: '#fff4e6', font: 'Playfair Display', weight: 500, spacing: 0, size: 148, vignette: 0.32 },
      { name: 'Autumn Mist', asset: 'autumn-mist.jpg', zone: 'left', bg: ['#b8ae9a', '#d0c7b4', '#8f8674'], accent: '#3d2e20', text: '#2b2118', font: 'Cinzel', weight: 600, upper: true, spacing: 7, size: 130, shadow: false, vignette: 0.18 },
      { name: 'Clearing Mist', asset: 'clearing-mist.jpg', zone: 'right', bg: ['#b1a58f', '#c7bca6', '#847a6c'], accent: '#3c3024', text: '#2b2017', font: 'Lora', weight: 500, spacing: 0, size: 146, shadow: false, vignette: 0.18 },
      { name: 'Ink Mountain', asset: 'ink-mountain.jpg', zone: 'left', bg: ['#2a1f15', '#4a3928', '#140f0a'], accent: '#f0d6a8', text: '#fff3dc', font: 'Cinzel', weight: 600, upper: true, spacing: 5, size: 134, vignette: 0.34 },
      { name: 'Water Lilies', asset: 'water-lilies.jpg', zone: 'left', bg: ['#0f140f', '#1c281e', '#070a08'], accent: '#f2dfb2', text: '#fff5e4', font: 'Playfair Display', weight: 500, italic: true, spacing: 0, size: 148, vignette: 0.32 },
      { name: 'Clouds in Wash', asset: 'clouds-in-wash.jpg', zone: 'right', bg: ['#c4c5c0', '#deddd3', '#969995'], accent: '#46586b', text: '#24303c', font: 'Lora', weight: 500, italic: true, spacing: 0, size: 146, shadow: false, vignette: 0.18 },
      { name: 'Golden Grasses', asset: 'golden-grasses.jpg', zone: 'left', bg: ['#d8c496', '#e2d0a4', '#a89060'], accent: '#5a451c', text: '#2b2010', font: 'Playfair Display', weight: 500, spacing: 0, size: 142, shadow: false, vignette: 0.2 },
    ],
  },
];

// ------------------------------------------------------------------ build the 116 look themes
export const SLIDE_PACK = [];
let staticNo = 0, motionNo = 0;
for (const fam of PACK_FAMILY_DEFS) {
  fam.items.forEach((it, v) => {
    const motion = packMotion(fam.art, v);
    const kind = motion ? 'motion' : 'static';
    const no = kind === 'static' ? ++staticNo : ++motionNo;
    const id = `${kind === 'static' ? 's' : 'm'}${String(no).padStart(2, '0')}`;
    const z = ZONES[it.zone] || ZONES.center;
    const font = it.font || 'Cinzel';
    const serif = SERIF.includes(font);
    const size = it.size || 132;
    const theme = fullTheme({
      name: it.name, category: 'Slide pack',
      fontFamily: font, mlFontFamily: mlFont(font), fontWeight: it.weight ?? 700,
      maxFontSize: size, minFontSize: Math.max(24, Math.round(size * 0.36)), lineHeight: it.lh ?? 1.14,
      italic: !!it.italic, letterSpacing: it.spacing ?? 0, uppercase: !!it.upper,
      color: it.text, accent: it.accent,
      align: z.align, valign: z.valign, shadow: it.shadow !== false, shadowStrength: 1.05, shadowColor: '#000000',
      outline: 0, padding: 0, box: { ...z.box }, panel: { on: false },
      refSize: serif ? 44 : 42, refStyle: ['Montserrat', 'Poppins', 'Oswald', 'Inter'].includes(font) ? 'bar' : 'underline', refPosition: 'bottom',
      secondaryScale: 74, secondaryOpacity: 0.9, secondaryGap: 0.4, showParallel: true,
      pack: { id, name: it.name, family: fam.family, art: fam.art, v, kind, motion, layout: it.layout || z.layout, asset: it.asset || '', plain: false },
      bg: {
        ...DEFAULT_BG, type: 'gradient', angle: it.angle ?? 180, color: it.bg[0], color2: it.bg[1], color3: it.bg[2] || '',
        vignette: it.vignette ?? 0.42, tint: it.tint || '', tintOpacity: it.tintOp ?? 0, pattern: 'none',
        motion: false, motionStyle: 'none', motionSpeed: 1, motionIntensity: 0.8, motionColor: '', pack: { art: fam.art, v, asset: it.asset || '', layout: it.layout || z.layout },
      },
    });
    SLIDE_PACK.push({ id, no, kind, name: it.name, family: fam.family, art: fam.art, v, motion, layout: theme.pack.layout, asset: it.asset || '', theme });
  });
}
export const STATIC_PACK = SLIDE_PACK.filter((x) => x.kind === 'static');
export const MOTION_PACK = SLIDE_PACK.filter((x) => x.kind === 'motion');
export const PACK_FAMILIES = PACK_FAMILY_DEFS.map((f) => f.family);
export const PACK_DEFAULT_ID = 's01';
export const packById = (id) => SLIDE_PACK.find((x) => x.id === id) || SLIDE_PACK[0];

/** A copy of a pack's look with the operator's changes (font, title size, text colour, motion speed,
 *  title layout, or the plain-for-lyrics style). */
export function applyPackTheme(item, custom = {}) {
  const src = typeof item === 'string' ? packById(item) : item;
  const th = fullTheme(src.theme);
  th.pack = { ...th.pack };
  if (th.bg.pack) th.bg.pack = { ...th.bg.pack };
  if (/^#[0-9a-f]{6}$/i.test(custom.color || '')) th.color = custom.color;
  if (custom.plain) {
    // Plain for lyrics: keep the look's own background picture, drop the title styling, and put
    // clean words in a lower-third band. A shadow is used only when the words are light.
    th.pack.plain = true;
    th.pack.layout = 'lower';
    const hx = /^#[0-9a-f]{6}$/i.test(th.color || '') ? th.color : '#ffffff';
    const lum = (0.2126 * parseInt(hx.slice(1, 3), 16) + 0.7152 * parseInt(hx.slice(3, 5), 16) + 0.0722 * parseInt(hx.slice(5, 7), 16)) / 255;
    const ps = +custom.plainSize;
    const size = Number.isFinite(ps) && ps > 0 ? Math.max(40, Math.min(110, Math.round(ps))) : 64;
    th.fontFamily = 'Inter'; th.mlFontFamily = 'Noto Sans Malayalam'; th.fontWeight = 600;
    th.italic = false; th.uppercase = false; th.letterSpacing = 0; th.lineHeight = 1.28; th.outline = 0;
    th.shadow = lum > 0.6; th.shadowStrength = 1.1; th.shadowColor = '#000000';
    th.maxFontSize = size; th.minFontSize = Math.max(26, Math.round(size * 0.45));
    th.align = 'center'; th.valign = 'bottom'; th.box = { x: 4, y: 60, w: 92, h: 38 }; th.padding = 30;
    th.refSize = 40; th.refStyle = 'pill'; th.refPosition = 'bottom';
    th.secondaryScale = 78; th.secondaryGap = 0.35;
  } else {
    // A title layout from the studio can differ from the look's own layout. The words then move to
    // that layout's safe box and alignment, so they stay clear of the main drawing.
    if (PACK_LAYOUTS.includes(custom.layout) && custom.layout !== th.pack.layout) {
      const lz = ZONES[LAYOUT_ZONE[custom.layout]] || ZONES.center;
      th.pack.layout = custom.layout;
      th.bg.pack.layout = custom.layout;
      th.box = { ...lz.box };
      th.align = lz.align;
      th.valign = lz.valign;
    }
    if (custom.font && PACK_FONTS.includes(custom.font)) { th.fontFamily = custom.font; th.mlFontFamily = mlFont(custom.font); }
    const size = +custom.titleSize;
    if (Number.isFinite(size) && size > 0) th.maxFontSize = Math.max(48, Math.min(240, Math.round(size)));
  }
  const speed = +custom.speed;
  if (Number.isFinite(speed) && speed > 0) th.bg.motionSpeed = Math.max(0.3, Math.min(3, speed));
  return th;
}

/** A title slide that uses a pack look: the words, the small lines, and the title size are saved on the slide. */
export function packTitleSlide(item, text = {}, custom = {}) {
  const src = typeof item === 'string' ? packById(item) : item;
  const th = applyPackTheme(src, custom);
  const clean = (v, d) => (v == null ? d : String(v));
  return {
    type: 'title', items: [],
    title: clean(text.title, PACK_TEXT_DEFAULT.title),
    subtitle: clean(text.subtitle, PACK_TEXT_DEFAULT.subtitle),
    eyebrow: clean(text.eyebrow, PACK_TEXT_DEFAULT.eyebrow),
    footer: clean(text.footer, PACK_TEXT_DEFAULT.footer),
    titleSize: th.maxFontSize,
  };
}

/** State for previews: kind is 'title', 'song', 'scripture' or 'slide'. */
export function packState(item, text = {}, custom = {}, preview = 'title') {
  const th = applyPackTheme(item, custom);
  if (preview === 'song') return { kind: 'song', theme: th, content: { lines: ['Amazing grace, how sweet the sound', 'That saved a wretch like me'] } };
  if (preview === 'scripture') return { kind: 'scripture', theme: th, content: { ref: 'John 3:16', version: 'KJV', verses: [{ v: 16, text: 'For God so loved the world, that he gave his only begotten Son.' }] } };
  const slide = packTitleSlide(item, text, custom);
  return { kind: 'slide', theme: th, content: { ...slide, theme: th } };
}
