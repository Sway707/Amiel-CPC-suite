import { frameParts, fitText, tickClocks, FRAME_CSS } from '/shared/render.js';

const params = new URLSearchParams(location.search);
const path = location.pathname.replace(/\/$/, '');
const mode = path.endsWith('/stage') ? 'stage' : path.endsWith('/lower') ? 'lower' : (params.get('mode') || 'main');
document.getElementById('frame-css').textContent = FRAME_CSS;
if (mode === 'lower' || params.get('bg') === 'transparent') document.body.classList.add('transparent');

const stage = document.getElementById('stage');
const bgLayers = [document.getElementById('bg1'), document.getElementById('bg2')];
const layers = [document.getElementById('a'), document.getElementById('b')];
const ovLayer = document.getElementById('ov');
let front = 0, bgFront = 0;
let lastContent = null, lastBg = null, lastOv = null;

function scale() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', scale);
scale();

function setTransition(tr) {
  const type = mode === 'stage' ? 'none' : (tr?.type || 'fade');
  const ms = type === 'none' ? 0 : Math.max(0, Math.min(3000, tr?.ms ?? 400));
  stage.dataset.tr = type;
  stage.style.setProperty('--tr-ms', `${ms}ms`);
  return ms;
}

function swap(pair, frontIdx, html, ms, after) {
  const back = 1 - frontIdx;
  pair[back].innerHTML = html;
  after?.(pair[back]);
  pair[back].classList.remove('hidden');
  pair[frontIdx].classList.add('hidden');
  const old = pair[frontIdx];
  setTimeout(() => { if (old.classList.contains('hidden')) old.innerHTML = ''; }, ms + 60);
  return back;
}

function render(state) {
  const ms = setTransition(state?.transition);
  const p = frameParts(state, mode, { mediaBase: '/media/' });
  // Background only changes when the operator picks a different one, so a video keeps playing under every slide.
  if (p.bgKey !== lastBg) { lastBg = p.bgKey; bgFront = swap(bgLayers, bgFront, p.bg, ms); }
  if (p.content !== lastContent) {
    lastContent = p.content;
    front = swap(layers, front, p.content, ms, (el) => { fitText(el); tickClocks(el); });
  }
  if (p.overlays !== lastOv) { lastOv = p.overlays; ovLayer.innerHTML = p.overlays; tickClocks(ovLayer); }
}

setInterval(() => { tickClocks(layers[front]); tickClocks(ovLayer); }, 500);

let ws, retry = 0;
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => { retry = 0; document.getElementById('status').classList.remove('show'); ws.send(JSON.stringify({ type: 'hello', role: mode === 'stage' ? 'stage' : 'output' })); };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === 'state') render(m.state); };
  ws.onclose = () => { document.getElementById('status').classList.add('show'); setTimeout(connect, Math.min(5000, 500 * ++retry)); };
}
connect();
document.fonts?.ready.then(() => { lastContent = null; fetch('/api/state').then((r) => r.json()).then(render).catch(() => {}); });
