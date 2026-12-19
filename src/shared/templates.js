// Ready-made church templates: looks (backgrounds + text styles), overlays and slide sets.
// Everything is drawn with CSS, so no image files are needed and every template works offline.
import { DEFAULT_THEME, DEFAULT_BG } from './render.js';

const L = (name, cat, t) => ({ ...DEFAULT_THEME, ...t, name, category: cat, bg: { ...DEFAULT_BG, ...(t.bg || {}) }, box: { ...DEFAULT_THEME.box, ...(t.box || {}) }, panel: { ...DEFAULT_THEME.panel, ...(t.panel || {}) } });
const lower = { x: 4, y: 60, w: 92, h: 38 }; // words in the lower part of the screen (for a livestream or a busy background)

export const LOOK_CATEGORIES = ['Motion', 'Worship', 'Scripture', 'Seasons', 'Occasions', 'Kerala', 'Streaming', 'Minimal'];

export const LOOK_TEMPLATES = [
  // ---- Motion graphics: moving light effects made for a big screen (strong text, dark grounds, soft movement)
  L('Aurora Worship', 'Motion', { fontFamily: 'Montserrat', fontWeight: 600, accent: '#9ad0ff', maxFontSize: 96, bg: { type: 'gradient', angle: 135, color: '#050716', color2: '#12245c', color3: '#3a1157', motion: true, motionStyle: 'aurora', motionColor: '#5aa9ff', motionIntensity: 0.6, vignette: 0.35 } }),
  L('Golden Rays', 'Motion', { fontFamily: 'Merriweather', mlFontFamily: 'Noto Serif Malayalam', fontWeight: 600, accent: '#ffd27a', refStyle: 'pill', bg: { type: 'radial', color: '#1a0d04', color2: '#5a2c08', motion: true, motionStyle: 'rays', motionColor: '#ffd27a', motionIntensity: 0.6, vignette: 0.45 } }),
  L('Bokeh Praise', 'Motion', { fontFamily: 'Poppins', fontWeight: 600, accent: '#ffd6f2', bg: { type: 'gradient', angle: 125, color: '#120a24', color2: '#2a1248', color3: '#5c1030', motion: true, motionStyle: 'bokeh', motionColor: '#ffd6f2', motionIntensity: 0.55, vignette: 0.3 } }),
  L('Starlight Dust', 'Motion', { fontFamily: 'Montserrat', fontWeight: 600, accent: '#cfe0ff', bg: { type: 'radial', color: '#02030a', color2: '#101a3c', pattern: 'stars', patternOpacity: 0.14, motion: true, motionStyle: 'particles', motionColor: '#cfe0ff', motionIntensity: 0.65, vignette: 0.4 } }),
  L('Ocean Waves Live', 'Motion', { fontFamily: 'Poppins', fontWeight: 600, accent: '#8ee3ff', bg: { type: 'gradient', angle: 180, color: '#021622', color2: '#06395a', color3: '#0b6e8e', motion: true, motionStyle: 'waves', motionColor: '#8ee3ff', motionIntensity: 0.6, vignette: 0.35 } }),
  L('Light Sweep', 'Motion', { fontFamily: 'Montserrat', fontWeight: 600, accent: '#ffe6a8', bg: { type: 'gradient', angle: 160, color: '#0b0f1c', color2: '#1c2a4a', motion: true, motionStyle: 'sweep', motionColor: '#ffffff', motionIntensity: 0.55, vignette: 0.4 } }),
  L('Sunrise Glory', 'Motion', { fontFamily: 'Playfair Display', mlFontFamily: 'Noto Serif Malayalam', fontWeight: 700, accent: '#fff2c4', refStyle: 'bar', bg: { type: 'gradient', angle: 170, color: '#3a1c32', color2: '#8a3a2a', color3: '#d98a3a', motion: true, motionStyle: 'aurora', motionColor: '#ffb86b', motionIntensity: 0.5 } }),
  L('Pentecost Flames', 'Motion', { fontFamily: 'Oswald', fontWeight: 600, accent: '#ffe08a', refStyle: 'pill', bg: { type: 'radial', color: '#1a0400', color2: '#9a1e00', motion: true, motionStyle: 'rays', motionColor: '#ffcf5a', motionSpeed: 1.5, motionIntensity: 0.6, vignette: 0.45 } }),
  // ---- Worship
  L('Midnight Worship', 'Worship', { fontWeight: 600, accent: '#ffd27a', bg: { type: 'radial', color: '#05060f', color2: '#1b2350', pattern: 'glow', patternOpacity: 0.12, patternColor: '#7c8cff', vignette: 0.5 } }),
  L('Golden Hour', 'Worship', { fontFamily: 'Montserrat', fontWeight: 600, accent: '#fff2c4', bg: { type: 'gradient', angle: 160, color: '#2a1206', color2: '#8a3a12', color3: '#e09a3a', pattern: 'rays', patternOpacity: 0.07, motion: true } }),
  L('Deep Ocean', 'Worship', { fontFamily: 'Poppins', fontWeight: 600, accent: '#8ee3ff', bg: { type: 'gradient', angle: 180, color: '#021622', color2: '#06395a', color3: '#0b6e8e', pattern: 'waves', patternOpacity: 0.12, motion: true } }),
  L('Purple Praise', 'Worship', { fontFamily: 'Montserrat', fontWeight: 700, uppercase: true, letterSpacing: 4, accent: '#ffc7f2', bg: { type: 'gradient', angle: 125, color: '#1a0633', color2: '#4d1a7a', color3: '#b0386e', pattern: 'bokeh', patternOpacity: 0.1, motion: true } }),
  L('Forest Morning', 'Worship', { fontFamily: 'Lora', mlFontFamily: 'Noto Serif Malayalam', fontWeight: 600, accent: '#e8f5c8', bg: { type: 'gradient', angle: 165, color: '#07170f', color2: '#1d4a2e', color3: '#5f8a3a', pattern: 'rays', patternOpacity: 0.06 } }),
  L('Starry Night', 'Worship', { fontWeight: 600, accent: '#cfe0ff', bg: { type: 'radial', color: '#02030a', color2: '#141a3a', pattern: 'stars', patternOpacity: 0.18, vignette: 0.4 } }),
  L('Frosted Glass', 'Worship', { fontFamily: 'Poppins', fontWeight: 600, accent: '#ffffff', panel: { on: true, color: '#ffffff', opacity: 0.12, radius: 36, blur: 24 }, box: { x: 8, y: 8, w: 84, h: 84 }, padding: 40, bg: { type: 'gradient', angle: 135, color: '#0f2a4a', color2: '#5a2b7a', color3: '#c0526e', pattern: 'bokeh', patternOpacity: 0.16, motion: true } }),
  L('Warm Candle', 'Worship', { fontFamily: 'Merriweather', mlFontFamily: 'Noto Serif Malayalam', accent: '#ffcf8a', bg: { type: 'radial', color: '#0a0503', color2: '#4a2208', pattern: 'glow', patternOpacity: 0.16, patternColor: '#ffb35c', vignette: 0.6 } }),
  // ---- Scripture
  L('Proclaimer', 'Scripture', { fontFamily: 'Montserrat', fontWeight: 700, maxFontSize: 96, accent: '#ffd166', refStyle: 'pill', refSize: 44, bg: { type: 'gradient', angle: 180, color: '#060a18', color2: '#12224a', pattern: 'glow', patternOpacity: 0.1, patternColor: '#6aa6ff', vignette: 0.45 } }),
  L('Bold Word', 'Scripture', { fontFamily: 'Inter', fontWeight: 700, maxFontSize: 98, accent: '#9ad0ff', refStyle: 'pill', refSize: 42, panel: { on: true, color: '#02040a', opacity: 0.55, radius: 26, blur: 10 }, box: { x: 8, y: 8, w: 84, h: 84 }, padding: 44, bg: { type: 'gradient', angle: 140, color: '#04060f', color2: '#0e1b38', color3: '#22304f', motion: true, motionStyle: 'drift' } }),
  L('Open Pulpit', 'Scripture', { fontFamily: 'Merriweather', mlFontFamily: 'Noto Serif Malayalam', fontWeight: 600, maxFontSize: 90, accent: '#f4d58d', refStyle: 'underline', refSize: 46, bg: { type: 'radial', color: '#0a0705', color2: '#2e1c0c', pattern: 'rays', patternOpacity: 0.06, patternColor: '#f4d58d', motion: true, motionStyle: 'drift' } }),
  L('Scripture Classic', 'Scripture', { fontFamily: 'Merriweather', mlFontFamily: 'Noto Serif Malayalam', lineHeight: 1.4, accent: '#e9c46a', refSize: 50, bg: { type: 'gradient', angle: 180, color: '#0d1117', color2: '#1f2a3a', pattern: 'cross', patternOpacity: 0.05 } }),
  L('Open Bible', 'Scripture', { fontFamily: 'Lora', mlFontFamily: 'Noto Serif Malayalam', color: '#2b2118', accent: '#8a3b12', shadow: false, lineHeight: 1.45, refPosition: 'top', bg: { type: 'radial', color: '#d9c7a3', color2: '#f7efe0', vignette: 0.35 } }),
  L('Parchment', 'Scripture', { fontFamily: 'Playfair Display', mlFontFamily: 'Noto Serif Malayalam', italic: false, color: '#3a2a14', accent: '#7a1f1f', shadow: false, bg: { type: 'radial', color: '#c9b080', color2: '#efe2c2', pattern: 'lines', patternOpacity: 0.05, patternColor: '#6b4a1a', vignette: 0.45 } }),
  L('Word in the Dark', 'Scripture', { fontFamily: 'Lora', mlFontFamily: 'Noto Serif Malayalam', align: 'left', accent: '#f4d58d', refSize: 42, box: { x: 6, y: 0, w: 70, h: 100 }, bg: { type: 'gradient', angle: 90, color: '#000000', color2: '#0b0f1c', color3: '#26324f', pattern: 'rays', patternOpacity: 0.05 } }),
  L('Verse Card', 'Scripture', { fontFamily: 'Merriweather', mlFontFamily: 'Noto Serif Malayalam', accent: '#ffd98a', panel: { on: true, color: '#0b1020', opacity: 0.55, radius: 30, blur: 16 }, box: { x: 10, y: 10, w: 80, h: 80 }, padding: 30, bg: { type: 'gradient', angle: 145, color: '#1b3a5a', color2: '#3d6a8a', color3: '#c9a46a', pattern: 'glow', patternOpacity: 0.18 } }),
  // ---- Seasons of the church year
  L('Advent Candles', 'Seasons', { fontFamily: 'Cinzel', mlFontFamily: 'Noto Serif Malayalam', fontWeight: 700, accent: '#f3c5ff', bg: { type: 'radial', color: '#0c0414', color2: '#3d1659', pattern: 'glow', patternOpacity: 0.2, patternColor: '#ffb86b', vignette: 0.5 } }),
  L('Christmas Night', 'Seasons', { fontFamily: 'Playfair Display', mlFontFamily: 'Noto Serif Malayalam', fontWeight: 700, accent: '#ffd76a', bg: { type: 'gradient', angle: 180, color: '#020814', color2: '#0b2240', color3: '#123a5e', pattern: 'stars', patternOpacity: 0.22, vignette: 0.3 } }),
  L('Christmas Red', 'Seasons', { fontFamily: 'Cinzel', mlFontFamily: 'Noto Serif Malayalam', fontWeight: 700, accent: '#ffe7a3', bg: { type: 'radial', color: '#3a0408', color2: '#9e1b22', pattern: 'bokeh', patternOpacity: 0.14, patternColor: '#ffe7a3', vignette: 0.45 } }),
  L('Lent', 'Seasons', { fontFamily: 'Lora', mlFontFamily: 'Noto Serif Malayalam', accent: '#d7c1ff', bg: { type: 'gradient', angle: 180, color: '#120a1c', color2: '#2e1d45', pattern: 'cross', patternOpacity: 0.06, vignette: 0.4 } }),
  L('Good Friday', 'Seasons', { fontFamily: 'Cinzel', mlFontFamily: 'Noto Serif Malayalam', color: '#e8e2da', accent: '#c9a3a3', bg: { type: 'radial', color: '#000000', color2: '#2a1414', pattern: 'cross', patternOpacity: 0.1, patternColor: '#c9a3a3', vignette: 0.7 } }),
  L('Easter Sunrise', 'Seasons', { fontFamily: 'Playfair Display', mlFontFamily: 'Noto Serif Malayalam', fontWeight: 700, color: '#ffffff', accent: '#fff3c0', bg: { type: 'gradient', angle: 180, color: '#3b2a6b', color2: '#e0708a', color3: '#ffd27a', pattern: 'rays', patternOpacity: 0.12, motion: true } }),
  L('He Is Risen', 'Seasons', { fontFamily: 'Montserrat', fontWeight: 700, uppercase: true, letterSpacing: 6, color: '#2d2410', accent: '#9a6a10', shadow: false, bg: { type: 'radial', color: '#f1d9a0', color2: '#fffaf0', pattern: 'rays', patternOpacity: 0.12, patternColor: '#e0b050' } }),
  L('Pentecost Fire', 'Seasons', { fontFamily: 'Oswald', fontWeight: 600, uppercase: true, letterSpacing: 3, accent: '#ffe08a', bg: { type: 'gradient', angle: 0, color: '#2a0400', color2: '#9a1e00', color3: '#ff7a1a', pattern: 'glow', patternOpacity: 0.16, patternColor: '#ffcf5a', motion: true } }),
  L('New Year Blessing', 'Seasons', { fontFamily: 'Montserrat', fontWeight: 700, accent: '#ffd66b', bg: { type: 'gradient', angle: 135, color: '#04060f', color2: '#1d1a3d', color3: '#5a3d0a', pattern: 'bokeh', patternOpacity: 0.16, patternColor: '#ffd66b' } }),
  L('Harvest Thanksgiving', 'Seasons', { fontFamily: 'Merriweather', mlFontFamily: 'Noto Serif Malayalam', accent: '#ffe2a8', bg: { type: 'gradient', angle: 160, color: '#2a1404', color2: '#7a3a0a', color3: '#c98a1a', pattern: 'lines', patternOpacity: 0.05 } }),
  // ---- Occasions
  L('Holy Communion', 'Occasions', { fontFamily: 'Cinzel', mlFontFamily: 'Noto Serif Malayalam', accent: '#e8c8a0', bg: { type: 'radial', color: '#14040a', color2: '#4a0f20', pattern: 'glow', patternOpacity: 0.12, patternColor: '#ffcf9a', vignette: 0.55 } }),
  L('Baptism Waters', 'Occasions', { fontFamily: 'Poppins', fontWeight: 600, accent: '#d6f6ff', bg: { type: 'gradient', angle: 180, color: '#e7f7ff', color2: '#5ec3e8', color3: '#0a6a9a', pattern: 'waves', patternOpacity: 0.2 } }),
  L('Wedding', 'Occasions', { fontFamily: 'Great Vibes', mlFontFamily: 'Manjari', maxFontSize: 110, color: '#5a3a2a', accent: '#b07a4a', shadow: false, bg: { type: 'radial', color: '#f1e1d4', color2: '#fffaf5', pattern: 'bokeh', patternOpacity: 0.25, patternColor: '#e8b9a0' } }),
  L('Memorial', 'Occasions', { fontFamily: 'Lora', mlFontFamily: 'Noto Serif Malayalam', color: '#ecebe8', accent: '#c8c2b5', bg: { type: 'gradient', angle: 180, color: '#0b0b0c', color2: '#2a2a2e', pattern: 'cross', patternOpacity: 0.05, vignette: 0.5 } }),
  L('Youth Night', 'Occasions', { fontFamily: 'Oswald', fontWeight: 600, uppercase: true, letterSpacing: 2, accent: '#7cf9c8', bg: { type: 'gradient', angle: 120, color: '#0a0320', color2: '#4b0f8a', color3: '#0fb5a8', pattern: 'grid', patternOpacity: 0.1, motion: true } }),
  L('Sunday School', 'Occasions', { fontFamily: 'Poppins', mlFontFamily: 'Baloo Chettan 2', fontWeight: 700, color: '#2b2b2b', accent: '#e8590c', shadow: false, bg: { type: 'gradient', angle: 135, color: '#fff3bf', color2: '#d3f9d8', color3: '#d0ebff', pattern: 'dots', patternOpacity: 0.12, patternColor: '#e8590c' } }),
  L('Prayer Meeting', 'Occasions', { fontFamily: 'Lora', mlFontFamily: 'Noto Serif Malayalam', accent: '#bcd4ff', bg: { type: 'radial', color: '#03050c', color2: '#16233f', pattern: 'glow', patternOpacity: 0.1, vignette: 0.45 } }),
  // ---- Kerala church styles
  L('Kerala Lamp (Nilavilakku)', 'Kerala', { mlFontFamily: 'Noto Serif Malayalam', fontFamily: 'Merriweather', accent: '#ffd36b', bg: { type: 'radial', color: '#0a0402', color2: '#5a2a06', pattern: 'glow', patternOpacity: 0.22, patternColor: '#ffb340', vignette: 0.55 } }),
  L('Kasavu Gold', 'Kerala', { mlFontFamily: 'Noto Serif Malayalam', fontFamily: 'Playfair Display', color: '#3a2a10', accent: '#a07818', shadow: false, bg: { type: 'gradient', angle: 180, color: '#f7f0dc', color2: '#fbf7ea', pattern: 'lines', patternOpacity: 0.06, patternColor: '#c9a23a' }, panel: { on: false } }),
  L('Backwaters', 'Kerala', { mlFontFamily: 'Gayathri', fontFamily: 'Poppins', fontWeight: 700, accent: '#d8ffcf', bg: { type: 'gradient', angle: 180, color: '#04140e', color2: '#0c3d2c', color3: '#1f7a58', pattern: 'waves', patternOpacity: 0.1, motion: true } }),
  L('Convention Night', 'Kerala', { mlFontFamily: 'Anek Malayalam', fontFamily: 'Montserrat', fontWeight: 700, accent: '#ffe066', bg: { type: 'radial', color: '#040306', color2: '#1a1440', pattern: 'rays', patternOpacity: 0.08, patternColor: '#ffe9a0', vignette: 0.5 } }),
  L('Malayalam Bold', 'Kerala', { mlFontFamily: 'Baloo Chettan 2', fontFamily: 'Poppins', fontWeight: 700, accent: '#ffd43b', bg: { type: 'gradient', angle: 140, color: '#101828', color2: '#1e3a5f', pattern: 'dots', patternOpacity: 0.06 } }),
  // ---- Streaming
  L('Livestream Lower Words', 'Streaming', { fontFamily: 'Poppins', fontWeight: 600, box: lower, padding: 30, maxFontSize: 64, valign: 'bottom', panel: { on: true, color: '#000000', opacity: 0.55, radius: 22, blur: 12 }, bg: { type: 'color', color: '#00b140' } }),
  L('Camera Overlay (transparent words)', 'Streaming', { fontFamily: 'Poppins', fontWeight: 700, box: lower, padding: 30, maxFontSize: 62, valign: 'bottom', outline: 3, outlineColor: '#000000', shadowStrength: 1.4, bg: { type: 'color', color: '#00b140' } }),
  L('Green Screen', 'Streaming', { bg: { type: 'color', color: '#00b140' } }),
  // ---- Minimal
  L('Pure Black', 'Minimal', { accent: '#9ad0ff', bg: { type: 'color', color: '#000000' } }),
  L('Clean White', 'Minimal', { fontFamily: 'Inter', fontWeight: 600, color: '#111111', accent: '#3b5bdb', shadow: false, bg: { type: 'color', color: '#ffffff' } }),
  L('Charcoal', 'Minimal', { fontFamily: 'Montserrat', fontWeight: 600, accent: '#ffc078', bg: { type: 'gradient', angle: 180, color: '#141414', color2: '#232323' } }),
  L('Navy Serif', 'Minimal', { fontFamily: 'Playfair Display', mlFontFamily: 'Noto Serif Malayalam', accent: '#e9c46a', bg: { type: 'color', color: '#0c1b33' } }),
];

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------
const O = (label, cat, o) => ({ label, category: cat, ...o });
export const OVERLAY_CATEGORIES = ['Names', 'Announcements', 'Giving', 'Livestream', 'Logos & clocks'];
export const OVERLAY_TEMPLATES = [
  O('Preacher (bar)', 'Names', { type: 'text', name: 'Preacher', text: 'Pastor Name', sub: 'Sunday message', position: 'lower', style: 'bar', anim: 'rise' }),
  O('Preacher (frosted)', 'Names', { type: 'text', name: 'Preacher – frosted', text: 'Pastor Name', sub: 'Sunday message', position: 'bl', style: 'glass', bg: 'rgba(255,255,255,0.14)', radius: 22, anim: 'rise' }),
  O('Worship leader', 'Names', { type: 'text', name: 'Worship leader', text: 'Leader Name', sub: 'Worship', position: 'bl', style: 'split', accent: '#ffcf6b', color: '#ffffff', bg: 'rgba(10,10,20,0.85)', anim: 'rise' }),
  O('Sermon title', 'Names', { type: 'text', name: 'Sermon title', text: 'Sermon title', sub: 'Scripture reading', position: 'upper', style: 'underline', size: 48, anim: 'fade' }),
  O('Malayalam speaker', 'Names', { type: 'text', name: 'പ്രസംഗകൻ', text: 'പാസ്റ്റർ പേര്', sub: 'ദൈവവചന ശുശ്രൂഷ', position: 'lower', style: 'bar', anim: 'rise' }),
  O('Special song', 'Names', { type: 'text', name: 'Special song', text: 'Special song', sub: 'Choir', position: 'br', style: 'pill', size: 40, anim: 'fade' }),
  O('Welcome ticker', 'Announcements', { type: 'ticker', name: 'Welcome ticker', text: 'Welcome to our church! Please silence your phones. Tea and fellowship after the service.', position: 'bottom' }),
  O('Malayalam ticker', 'Announcements', { type: 'ticker', name: 'അറിയിപ്പുകൾ', text: 'എല്ലാവർക്കും സ്വാഗതം · ബുധനാഴ്ച വൈകുന്നേരം 7 മണിക്ക് പ്രാർത്ഥനാ യോഗം · ഞായറാഴ്ച സൺഡേ സ്കൂൾ 9 മണിക്ക്', position: 'bottom' }),
  O('Prayer request', 'Announcements', { type: 'text', name: 'Prayer request', text: 'Prayer requests', sub: 'Send yours to the prayer team', position: 'tl', style: 'glass', bg: 'rgba(20,30,60,0.55)', size: 40 }),
  O('Service starts soon', 'Announcements', { type: 'timer', name: 'Service starts in', text: 'Service starts in', position: 'center', size: 150, bg: 'transparent' }),
  O('Offering QR (UPI / link)', 'Giving', { type: 'qr', name: 'Offering QR', qrText: 'upi://pay?pa=church@bank&pn=Our%20Church', text: 'Scan to give', position: 'br', size: 220, bg: 'rgba(255,255,255,0.12)', style: 'glass', radius: 22 }),
  O('Bank details', 'Giving', { type: 'text', name: 'Bank details', text: 'Our Church · A/C 000000000', sub: 'IFSC XXXX0000000 · UPI church@bank', position: 'lower', style: 'glass', bg: 'rgba(0,0,0,0.45)', size: 40 }),
  O('സ്തോത്രകാഴ്ച', 'Giving', { type: 'text', name: 'സ്തോത്രകാഴ്ച', text: 'സ്തോത്രകാഴ്ച', sub: 'UPI: church@bank', position: 'tr', style: 'split', accent: '#ffcf6b', color: '#ffffff', size: 44 }),
  O('LIVE bug', 'Livestream', { type: 'text', name: 'LIVE', text: '● LIVE', position: 'tl', style: 'pill', bg: '#e03131', color: '#ffffff', size: 30 }),
  O('Follow us', 'Livestream', { type: 'text', name: 'Follow us', text: '@ourchurch', sub: 'YouTube · Facebook · Instagram', position: 'br', style: 'glass', bg: 'rgba(0,0,0,0.4)', size: 34 }),
  O('Website QR', 'Livestream', { type: 'qr', name: 'Website QR', qrText: 'https://example.org', text: 'Visit us', position: 'tr', size: 160, bg: 'rgba(0,0,0,0.45)', radius: 18 }),
  O('Logo in corner', 'Logos & clocks', { type: 'image', name: 'Logo', position: 'tr', size: 120, opacity: 0.9 }),
  O('Clock', 'Logos & clocks', { type: 'clock', name: 'Clock', position: 'tr', size: 48, bg: 'rgba(0,0,0,0.45)', radius: 14 }),
  O('Clock (12 h)', 'Logos & clocks', { type: 'clock', name: 'Clock 12 h', position: 'br', size: 44, hour12: true, bg: 'rgba(0,0,0,0.45)', radius: 14 }),
  O('Countdown', 'Logos & clocks', { type: 'timer', name: 'Countdown', text: 'Service starts in', position: 'center', size: 150, bg: 'transparent' }),
];

// ---------------------------------------------------------------------------
// Slide sets (become a presentation in Slides)
// ---------------------------------------------------------------------------
const look = (n) => LOOK_TEMPLATES.find((x) => x.name === n);
const S = (title, cat, lookName, slides) => ({ title, category: cat, theme: look(lookName) || null, slides });
export const SLIDE_CATEGORIES = ['Sunday', 'Sacraments', 'Seasons', 'Occasions', 'Malayalam'];
export const SLIDE_TEMPLATES = [
  S('Welcome', 'Sunday', 'Golden Hour', [{ type: 'title', title: 'Welcome', subtitle: 'We are glad you are here' }, { type: 'bullets', title: 'Before we begin', items: ['Please silence your phones', 'Children’s church is downstairs', 'Tea & fellowship after the service'] }]),
  S('Announcements', 'Sunday', 'Frosted Glass', [{ type: 'title', title: 'Announcements', subtitle: 'This week at church' }, { type: 'bullets', title: 'This week', items: ['Wednesday 7 pm – Prayer meeting', 'Friday 6 pm – Youth night', 'Sunday 9 am – Sunday school'] }]),
  S('Offering', 'Sunday', 'Warm Candle', [{ type: 'quote', body: 'Each of you should give what you have decided in your heart to give, not reluctantly or under compulsion, for God loves a cheerful giver.', attribution: '2 Corinthians 9:7' }, { type: 'title', title: 'Tithes & Offering', subtitle: 'UPI: church@bank · A/C 000000000' }]),
  S('Sermon', 'Sunday', 'Scripture Classic', [{ type: 'title', title: 'Sermon title', subtitle: 'Speaker name' }, { type: 'bullets', title: 'Main points', items: ['First point', 'Second point', 'Third point'] }, { type: 'quote', body: 'Memory verse goes here.', attribution: 'Reference' }]),
  S('Prayer requests', 'Sunday', 'Prayer Meeting', [{ type: 'bullets', title: 'Let us pray for', items: ['The sick', 'Families', 'Our nation', 'Missionaries'] }]),
  S('Benediction', 'Sunday', 'Midnight Worship', [{ type: 'quote', body: 'The Lord bless you and keep you; the Lord make his face shine on you and be gracious to you; the Lord turn his face toward you and give you peace.', attribution: 'Numbers 6:24–26' }, { type: 'title', title: 'Go in peace', subtitle: 'See you next Sunday' }]),
  S('Holy Communion', 'Sacraments', 'Holy Communion', [{ type: 'title', title: 'The Lord’s Supper', subtitle: 'Do this in remembrance of me' }, { type: 'quote', body: 'For whenever you eat this bread and drink this cup, you proclaim the Lord’s death until he comes.', attribution: '1 Corinthians 11:26' }]),
  S('Baptism', 'Sacraments', 'Baptism Waters', [{ type: 'title', title: 'Baptism Sunday', subtitle: 'Celebrating new life in Christ' }, { type: 'quote', body: 'Therefore, if anyone is in Christ, the new creation has come: the old has gone, the new is here!', attribution: '2 Corinthians 5:17' }]),
  S('Christmas', 'Seasons', 'Christmas Night', [{ type: 'title', title: 'Merry Christmas', subtitle: 'Joy to the world, the Lord is come' }, { type: 'quote', body: 'For unto you is born this day in the city of David a Saviour, which is Christ the Lord.', attribution: 'Luke 2:11' }]),
  S('Good Friday', 'Seasons', 'Good Friday', [{ type: 'title', title: 'Good Friday', subtitle: 'It is finished' }, { type: 'quote', body: 'But he was wounded for our transgressions, he was bruised for our iniquities.', attribution: 'Isaiah 53:5' }]),
  S('Easter', 'Seasons', 'Easter Sunrise', [{ type: 'title', title: 'He is risen!', subtitle: 'He is risen indeed' }, { type: 'quote', body: 'He is not here: for he is risen, as he said.', attribution: 'Matthew 28:6' }]),
  S('New Year', 'Seasons', 'New Year Blessing', [{ type: 'title', title: 'Happy New Year', subtitle: 'A year of His faithfulness' }, { type: 'quote', body: 'For I know the thoughts that I think toward you, saith the Lord, thoughts of peace, and not of evil, to give you an expected end.', attribution: 'Jeremiah 29:11' }]),
  S('Wedding', 'Occasions', 'Wedding', [{ type: 'title', title: 'Bride & Groom', subtitle: 'Together in Christ · Date' }, { type: 'quote', body: 'Love is patient, love is kind.', attribution: '1 Corinthians 13:4' }]),
  S('Memorial service', 'Occasions', 'Memorial', [{ type: 'title', title: 'In loving memory', subtitle: 'Name · Years' }, { type: 'quote', body: 'I am the resurrection, and the life: he that believeth in me, though he were dead, yet shall he live.', attribution: 'John 11:25' }]),
  S('Birthdays & anniversaries', 'Occasions', 'Purple Praise', [{ type: 'bullets', title: 'Happy birthday!', items: ['Name', 'Name', 'Name'] }, { type: 'bullets', title: 'Happy anniversary!', items: ['Couple', 'Couple'] }]),
  S('Youth night', 'Occasions', 'Youth Night', [{ type: 'title', title: 'Youth Night', subtitle: 'Friday · 6 pm' }]),
  S('സ്വാഗതം', 'Malayalam', 'Kerala Lamp (Nilavilakku)', [{ type: 'title', title: 'സ്വാഗതം', subtitle: 'ദൈവനാമത്തിൽ എല്ലാവർക്കും സ്വാഗതം' }, { type: 'bullets', title: 'അറിയിപ്പുകൾ', items: ['ബുധനാഴ്ച – പ്രാർത്ഥനാ യോഗം', 'വെള്ളിയാഴ്ച – യുവജന കൂട്ടായ്മ', 'ഞായറാഴ്ച – സൺഡേ സ്കൂൾ'] }]),
  S('സ്തോത്രകാഴ്ച', 'Malayalam', 'Kasavu Gold', [{ type: 'quote', body: 'ഓരോരുത്തൻ ഹൃദയത്തിൽ നിശ്ചയിച്ചതുപോലെ കൊടുക്കട്ടെ; സന്തോഷത്തോടെ കൊടുക്കുന്നവനെ ദൈവം സ്നേഹിക്കുന്നു.', attribution: '2 കൊരിന്ത്യർ 9:7' }, { type: 'title', title: 'സ്തോത്രകാഴ്ച', subtitle: 'UPI: church@bank' }]),
  S('തിരുവത്താഴ ശുശ്രൂഷ', 'Malayalam', 'Holy Communion', [{ type: 'title', title: 'തിരുവത്താഴ ശുശ്രൂഷ', subtitle: 'എന്റെ ഓർമ്മെക്കായി ഇതു ചെയ്‍വിൻ' }]),
  S('പ്രാർത്ഥനാ വിഷയങ്ങൾ', 'Malayalam', 'Prayer Meeting', [{ type: 'bullets', title: 'പ്രാർത്ഥനാ വിഷയങ്ങൾ', items: ['രോഗികൾ', 'കുടുംബങ്ങൾ', 'നമ്മുടെ രാജ്യം', 'മിഷനറിമാർ'] }]),
  S('ആശീർവാദം', 'Malayalam', 'Convention Night', [{ type: 'quote', body: 'യഹോവ നിന്നെ അനുഗ്രഹിച്ചു കാക്കുമാറാകട്ടെ; യഹോവ തിരുമുഖം നിന്റെമേൽ പ്രകാശിപ്പിച്ചു നിന്നോടു കൃപയുള്ളവനാകട്ടെ.', attribution: 'സംഖ്യാപുസ്തകം 6:24-25' }]),
  S('ക്രിസ്തുമസ് ആശംസകൾ', 'Malayalam', 'Christmas Red', [{ type: 'title', title: 'ക്രിസ്തുമസ് ആശംസകൾ', subtitle: 'ലോകരക്ഷകൻ ജനിച്ചിരിക്കുന്നു' }]),
  S('ഉയിർപ്പ് ഞായർ', 'Malayalam', 'Easter Sunrise', [{ type: 'title', title: 'അവൻ ഉയിർത്തെഴുന്നേറ്റു!', subtitle: 'ഹല്ലേലൂയ്യാ' }]),
];
