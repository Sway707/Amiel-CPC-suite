import { frameHtml, fitText, tickClocks, FRAME_CSS } from '/shared/render.js';

const params = new URLSearchParams(location.search);
const path = location.pathname.replace(/\/$/, '');
const mode = path.endsWith('/stage') ? 'stage' : path.endsWith('/lower') ? 'lower' : (params.get('mode') || 'main');
document.getElementById('frame-css').textContent = FRAME_CSS;
if (mode === 'lower' || params.get('bg') === 'transparent') document.body.classList.add('transparent');

const stage = document.getElementById('stage');
const layers = [document.getElementById('a'), document.getElementById('b')];
let front = 0;
let lastKey = '';

function scale() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', scale);
scale();

function render(state) {
  const html = frameHtml(state, mode, { mediaBase: '/media/' });
  const key = html;
  if (key === lastKey) return;
  lastKey = key;
  const back = 1 - front;
  layers[back].innerHTML = html;
  fitText(layers[back]);
  tickClocks(layers[back]);
  // crossfade (stage display swaps instantly)
  if (mode === 'stage') { layers[front].innerHTML = ''; layers[back].classList.remove('hidden'); layers[front].classList.add('hidden'); }
  else { layers[back].classList.remove('hidden'); layers[front].classList.add('hidden'); setTimeout(() => { if (layers[front].classList.contains('hidden')) layers[front].innerHTML = ''; }, 400); }
  front = back;
}

setInterval(() => tickClocks(layers[front]), 1000);

let ws, retry = 0;
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => { retry = 0; document.getElementById('status').classList.remove('show'); ws.send(JSON.stringify({ type: 'hello', role: mode === 'stage' ? 'stage' : 'output' })); };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === 'state') render(m.state); };
  ws.onclose = () => { document.getElementById('status').classList.add('show'); setTimeout(connect, Math.min(5000, 500 * ++retry)); };
}
connect();
document.fonts?.ready.then(() => { lastKey = ''; fetch('/api/state').then((r) => r.json()).then(render).catch(() => {}); });
